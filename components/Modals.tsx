"use client";
import { useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { exportMarkdown, parseCardsMarkdown, type ParsedCard } from "@/lib/markdown";
import type { RoomView } from "@/lib/types";
import { I, Modal, Svg, useCopy } from "./ui";

type Host = (op: Record<string, unknown>) => Promise<unknown>;

/* ---------------- importar ---------------- */

export function ImportModal({ view, hostKey, host, refresh, notify, onClose }: { view: RoomView; hostKey: string; host: Host; refresh: () => Promise<void>; notify: (m: string) => void; onClose: () => void }) {
  const [files, setFiles] = useState<{ name: string; cards: ParsedCard[] }[]>([]);
  const [over, setOver] = useState(false);
  const [doc, setDoc] = useState("");
  const [busy, setBusy] = useState<"md" | "outline" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const total = files.reduce((n, f) => n + f.cards.length, 0);

  async function read(list: FileList | null) {
    if (!list?.length) return;
    const read = await Promise.all(
      Array.from(list)
        .filter((f) => f.size <= 400_000)
        .map(async (f) => ({ name: f.name, cards: parseCardsMarkdown(await f.text()) })),
    );
    setFiles((prev) => [...prev.filter((p) => !read.some((r) => r.name === p.name)), ...read]);
  }

  async function importMd() {
    setBusy("md");
    try {
      await host({ type: "addCards", cards: files.flatMap((f) => f.cards) });
      onClose();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao importar");
      setBusy(null);
    }
  }

  async function importOutline() {
    setBusy("outline");
    try {
      await api(`/api/rooms/${view.id}/outline`, { body: { op: "import", doc }, hostKey });
      await refresh();
      onClose();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao importar do Outline");
      setBusy(null);
    }
  }

  return (
    <Modal title="Importar cards" wide onClose={onClose}>
      <div className="two">
        <section className="box">
          <h3>
            <Svg d={I.doc} size={20} /> Arquivos .md
          </h3>
          <div
            className={"drop" + (over ? " over" : "")}
            role="button"
            tabIndex={0}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              read(e.dataTransfer.files);
            }}
          >
            <Svg d={I.upload} size={26} />
            <strong>Solte os arquivos aqui ou clique pra escolher</strong>
            <span className="muted small">Pode escolher vários. Cada título ## vira um card.</span>
            <input ref={fileRef} type="file" multiple accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={(e) => read(e.target.files)} />
          </div>
          {files.length > 0 && (
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
              {files.map((f) => (
                <li key={f.name} className="row small" style={{ justifyContent: "space-between" }}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
                  <span className="row" style={{ gap: 6 }}>
                    <span style={{ color: f.cards.length ? "var(--green-text)" : "var(--danger)", fontWeight: 700 }}>{f.cards.length ? `${f.cards.length} card${f.cards.length > 1 ? "s" : ""}` : "nenhum ##"}</span>
                    <button className="link-btn" aria-label={`Tirar ${f.name}`} onClick={() => setFiles(files.filter((x) => x !== f))}>
                      <Svg d={I.x} size={14} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button className="btn btn-primary" disabled={!total || !!busy} onClick={importMd}>
            {busy === "md" ? "Importando…" : total ? `Importar ${total} card${total > 1 ? "s" : ""}` : "Importar"}
          </button>
        </section>

        <section className="box">
          <h3>
            <Svg d={I.doc} size={20} /> Do Outline
            {!view.integrations.outline && <span className="chip chip-muted">não configurado</span>}
          </h3>
          <label className="field">
            <span>Link do documento</span>
            <input className="input" value={doc} onChange={(e) => setDoc(e.target.value)} placeholder="https://…/doc/…" disabled={!view.integrations.outline} />
          </label>
          <p className="muted small" style={{ margin: 0, flex: 1 }}>
            {view.integrations.outline ? "Cada título ## do documento vira um card." : "Falta colocar o token do Outline nas variáveis de ambiente da Vercel."}
          </p>
          <button className="btn btn-primary" disabled={!view.integrations.outline || !doc.trim() || !!busy} onClick={importOutline}>
            {busy === "outline" ? "Importando…" : "Importar do Outline"}
          </button>
        </section>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Cards com o mesmo número de um que já está na sessão são atualizados, não duplicados.</p>
    </Modal>
  );
}

/* ---------------- exportar ---------------- */

export function useExport(view: RoomView) {
  const [includeVotes, setIncludeVotes] = useState(true);
  const [includeUnestimated, setIncludeUnestimated] = useState(false);
  const [includeDescription, setIncludeDescription] = useState(false);
  const opts = { includeVotes, includeUnestimated, includeDescription };
  const text = useMemo(() => exportMarkdown(view, view.cards, view.votes, view.participants, opts), [view, includeVotes, includeUnestimated, includeDescription]); // eslint-disable-line react-hooks/exhaustive-deps
  const fileName = `planning${view.sprint.number ? `-sprint-${view.sprint.number}` : ""}.md`;
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };
  const options = (
    <>
      <label className="check">
        <input type="checkbox" checked={includeVotes} onChange={(e) => setIncludeVotes(e.target.checked)} /> Votos de cada pessoa
      </label>
      <label className="check">
        <input type="checkbox" checked={includeUnestimated} onChange={(e) => setIncludeUnestimated(e.target.checked)} /> Cards ainda sem estimativa
      </label>
      <label className="check">
        <input type="checkbox" checked={includeDescription} onChange={(e) => setIncludeDescription(e.target.checked)} /> Descrição dos cards
      </label>
    </>
  );
  return { text, fileName, download, options, opts };
}

export function ExportModal({ view, onClose }: { view: RoomView; onClose: () => void }) {
  const ex = useExport(view);
  const { copied, copy } = useCopy();
  return (
    <Modal title="Exportar cards e estimativas" onClose={onClose}>
      <p className="muted small" style={{ margin: "-8px 0 0" }}>O que foi definido até agora.</p>
      <pre className="pre">{ex.text}</pre>
      {ex.options}
      <div className="row">
        <button className="btn btn-primary grow" onClick={ex.download}>
          <Svg d={I.download} size={16} /> Baixar {ex.fileName}
        </button>
        <button className="btn" onClick={() => copy(ex.text)}>
          {copied ? "Copiado!" : "Copiar"}
        </button>
      </div>
    </Modal>
  );
}

/* ---------------- finalizar ---------------- */

export function FinishModal({ view, hostKey, host, notify, onClose }: { view: RoomView; hostKey: string; host: Host; notify: (m: string) => void; onClose: () => void }) {
  const ex = useExport(view);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const { jira, outline } = view.integrations;
  const pending = view.cards.filter((c) => c.final === null).length;

  async function sendAll() {
    setBusy(true);
    const lines: string[] = [];
    try {
      if (jira) {
        const r = await api<{ results: { key: string; ok: boolean }[] }>(`/api/rooms/${view.id}/jira`, { body: { op: "push" }, hostKey });
        const bad = r.results.filter((x) => !x.ok);
        lines.push(bad.length ? `Jira: ${r.results.length - bad.length} gravados, falharam ${bad.map((x) => x.key).join(", ")}` : `Jira: ${r.results.length} story points gravados`);
      }
      if (outline) {
        const r = await api<{ url: string; updated: boolean }>(`/api/rooms/${view.id}/outline`, { body: { op: "publish", options: ex.opts }, hostKey });
        lines.push(r.updated ? "Outline: documento atualizado" : "Outline: documento criado");
        window.open(r.url, "_blank", "noopener");
      }
      setLog(lines);
      await host({ type: "finish" });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao enviar");
      setBusy(false);
    }
  }

  async function downloadAndFinish() {
    ex.download();
    await host({ type: "finish" }).catch((e) => notify(e instanceof Error ? e.message : "Erro"));
  }

  const integrations = [jira && "Jira", outline && "Outline"].filter(Boolean).join(" e ");

  return (
    <Modal title="Finalizar planning" onClose={onClose}>
      {pending > 0 && (
        <div className="notes small">
          {pending} card{pending > 1 ? "s ainda estão" : " ainda está"} sem nota. Dá pra finalizar assim mesmo.
        </div>
      )}
      <button className="option" disabled={busy || (!jira && !outline)} onClick={sendAll}>
        <span className="option-icon" style={{ background: "#1a7cf0" }}>
          <Svg d={I.jira} size={22} />
        </span>
        <span>
          <strong>{jira && outline ? "Mandar pro Jira e atualizar o Outline" : jira ? "Mandar as estimativas pro Jira" : outline ? "Publicar o resumo no Outline" : "Mandar pro Jira e atualizar o Outline"}</strong>
          <span className="muted small">
            {jira || outline ? `Grava as notas em ${integrations}.` : "Ainda não configurado: falta colocar os tokens na Vercel."}
          </span>
        </span>
      </button>
      <button className="option" disabled={busy} onClick={downloadAndFinish}>
        <span className="option-icon" style={{ background: "#6c5ce7" }}>
          <Svg d={I.download} size={22} />
        </span>
        <span>
          <strong>Baixar arquivo .md</strong>
          <span className="muted small">Tarefas com as estimativas, pronto pra colar onde quiser.</span>
        </span>
      </button>
      <details>
        <summary className="link-btn">O que vai no resumo</summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>{ex.options}</div>
      </details>
      {log.map((l) => (
        <div key={l} className="small" style={{ color: "var(--green-text)" }}>{l}</div>
      ))}
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="link-btn" onClick={() => host({ type: "finish" }).catch(() => {})} disabled={busy}>
          Só encerrar, sem exportar
        </button>
        <button className="btn" onClick={onClose} disabled={busy}>
          <Svg d={I.left} size={14} /> Voltar pra planning
        </button>
      </div>
    </Modal>
  );
}
