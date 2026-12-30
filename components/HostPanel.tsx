"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { exportMarkdown, parseCardsMarkdown } from "@/lib/markdown";
import type { RoomView } from "@/lib/types";
import { I, Modal, Svg } from "./ui";

export function HostPanel({
  view,
  hostKey,
  host,
  refresh,
  notify,
  onClose,
}: {
  view: RoomView;
  hostKey: string;
  host: (op: Record<string, unknown>) => Promise<unknown>;
  refresh: () => Promise<void>;
  notify: (msg: string, err?: boolean) => void;
  onClose: () => void;
}) {
  /* ---------- importar ---------- */
  const [md, setMd] = useState("");
  const [replace, setReplace] = useState(false);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => parseCardsMarkdown(md), [md]);

  async function readFile(f: File | undefined) {
    if (!f) return;
    if (f.size > 400_000) return notify("Arquivo grande demais (máx. 400 KB)", true);
    setMd(await f.text());
  }

  async function importMd() {
    try {
      await host({ type: "addCards", cards: parsed, replace });
      notify(`${parsed.length} card${parsed.length === 1 ? "" : "s"} importado${parsed.length === 1 ? "" : "s"}`);
      setMd("");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao importar", true);
    }
  }

  /* ---------- exportar ---------- */
  const [includeVotes, setIncludeVotes] = useState(true);
  const [includeUnestimated, setIncludeUnestimated] = useState(false);
  const [includeDescription, setIncludeDescription] = useState(false);
  const text = useMemo(
    () => exportMarkdown(view, view.cards, view.votes, view.participants, { includeVotes, includeUnestimated, includeDescription }),
    [view, includeVotes, includeUnestimated, includeDescription],
  );
  const fileName = `planning${view.sprint.number ? `-sprint-${view.sprint.number}` : ""}.md`;

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  /* ---------- integrações ---------- */
  const [jql, setJql] = useState("");
  const [doc, setDoc] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (view.integrations.jira) api<{ defaultJql: string }>(`/api/rooms/${view.id}/jira`).then((r) => setJql((j) => j || r.defaultJql)).catch(() => {});
  }, [view.id, view.integrations.jira]);

  async function run(label: string, path: string, body: Record<string, unknown>, done: (r: any) => string) {
    setBusy(label);
    try {
      const r = await api(path, { body, hostKey });
      notify(done(r));
      await refresh();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro", true);
    } finally {
      setBusy(null);
    }
  }

  const estimated = view.cards.filter((c) => c.final !== null).length;
  const jiraKeys = view.cards.filter((c) => c.final !== null && /^[A-Z][A-Z0-9]+-\d+$/.test(c.key)).length;

  return (
    <Modal
      title="Cards da sessão: entrar e sair"
      wide
      onClose={onClose}
      badge={
        <span className="chip chip-purple" style={{ height: 24 }}>
          <Svg d={I.lock} size={12} />&nbsp;Só a host (PO)
        </span>
      }
    >
      <p className="muted small" style={{ margin: "-8px 0 0" }}>
        {view.sprint.number ? `Sprint ${view.sprint.number} · ` : ""}
        {view.cards.length} cards · {estimated} estimados
      </p>
      <label className="check" style={{ marginTop: -4 }}>
        <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
        Ao importar, substituir a lista atual (sem marcar, junta; cards com o mesmo número são atualizados)
      </label>
      <div className="cols">
        {/* 1. Importar */}
        <section className="col panel">
          <h3>
            <span className="step" style={{ background: "#2a2456", color: "#c4baff" }}>1</span> Importar .md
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
              readFile(e.dataTransfer.files[0]);
            }}
          >
            <Svg d={I.upload} size={22} />
            <div style={{ fontWeight: 700, marginTop: 6 }}>Solta o arquivo aqui ou clica pra escolher</div>
            <div className="muted small">cada título ## vira um card</div>
            <input ref={fileRef} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={(e) => readFile(e.target.files?.[0])} />
          </div>
          <label className="field">
            <span>…ou cola o texto</span>
            <textarea className="input mono" rows={7} value={md} onChange={(e) => setMd(e.target.value)} placeholder={"## PLA-3782 [Trilhas] Duplicar trilha\nCopiar trilha com aulas e anexos.\n\n## [T07][BACK] Detalhar a oportunidade\n…"} />
          </label>
          {md.trim() && (
            <div className="small" style={{ color: parsed.length ? "var(--green-text)" : "var(--danger)" }}>
              {parsed.length ? `${parsed.length} card(s): ${parsed.slice(0, 4).map((c) => c.key || c.title).join(", ")}${parsed.length > 4 ? "…" : ""}` : "Nenhum título ## encontrado"}
            </div>
          )}
          <button className="btn btn-primary" disabled={!parsed.length} onClick={importMd}>
            Importar {parsed.length || ""} card{parsed.length === 1 ? "" : "s"}
          </button>
          <p className="muted small" style={{ margin: 0 }}>
            Um número no começo do título (T07, PLA-3782) vira o número do card; [TAG] vira tag. A chave do Jira liga o card à issue.
          </p>
        </section>

        {/* 2. Exportar */}
        <section className="col panel">
          <h3>
            <span className="step" style={{ background: "#103a40", color: "#6fe3ef" }}>2</span> Exportar com estimativas
          </h3>
          <pre className="pre">{text}</pre>
          <label className="check">
            <input type="checkbox" checked={includeVotes} onChange={(e) => setIncludeVotes(e.target.checked)} /> Incluir votos de cada pessoa
          </label>
          <label className="check">
            <input type="checkbox" checked={includeUnestimated} onChange={(e) => setIncludeUnestimated(e.target.checked)} /> Incluir cards sem estimativa
          </label>
          <label className="check">
            <input type="checkbox" checked={includeDescription} onChange={(e) => setIncludeDescription(e.target.checked)} /> Incluir a descrição dos cards
          </label>
          <div className="row">
            <button className="btn btn-primary grow" onClick={download}>
              <Svg d={I.download} size={16} /> Baixar {fileName}
            </button>
            <button
              className="btn"
              onClick={() => navigator.clipboard.writeText(text).then(() => notify("Markdown copiado"), () => notify("Não deu pra copiar", true))}
            >
              Copiar
            </button>
          </div>
        </section>

        {/* 3. Integrações */}
        <section className="col panel">
          <h3>
            <span className="step" style={{ background: "#15304f", color: "#8cc2ff" }}>3</span> Integrações
          </h3>
          <div className="integ">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>Jira</strong>
              <span className={"chip " + (view.integrations.jira ? "chip-green" : "chip-muted")}>{view.integrations.jira ? "conectado" : "não configurado"}</span>
            </div>
            {view.integrations.jira ? (
              <>
                <label className="field">
                  <span>Puxar issues (filtro JQL)</span>
                  <input className="input mono" value={jql} onChange={(e) => setJql(e.target.value)} />
                </label>
                <div className="row">
                  <button
                    className="btn btn-outline-blue grow"
                    disabled={!!busy || !jql.trim()}
                    onClick={() => run("pull", `/api/rooms/${view.id}/jira`, { op: "pull", jql, replace }, (r) => `${r.imported} issue(s) do Jira`)}
                  >
                    {busy === "pull" ? "Puxando…" : "Puxar cards"}
                  </button>
                  <button
                    className="btn btn-blue grow"
                    disabled={!!busy || !jiraKeys}
                    title={jiraKeys ? `${jiraKeys} card(s) com nota e chave do Jira` : "Nenhum card com nota e chave do Jira"}
                    onClick={() =>
                      run("push", `/api/rooms/${view.id}/jira`, { op: "push" }, (r) => {
                        const bad = r.results.filter((x: any) => !x.ok);
                        return bad.length ? `Gravados ${r.results.length - bad.length}; falharam: ${bad.map((x: any) => x.key).join(", ")}` : `Story points gravados em ${r.results.length} issue(s)`;
                      })
                    }
                  >
                    {busy === "push" ? "Gravando…" : "Gravar story points"}
                  </button>
                </div>
              </>
            ) : (
              <p className="muted small" style={{ margin: 0 }}>
                Defina JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN e JIRA_STORY_POINTS_FIELD nas variáveis de ambiente do projeto na Vercel.
              </p>
            )}
          </div>
          <div className="integ">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>Outline</strong>
              <span className={"chip " + (view.integrations.outline ? "chip-green" : "chip-muted")}>{view.integrations.outline ? "conectado" : "não configurado"}</span>
            </div>
            {view.integrations.outline ? (
              <>
                <label className="field">
                  <span>Importar de um documento</span>
                  <input className="input" value={doc} onChange={(e) => setDoc(e.target.value)} placeholder="Link do documento no Outline" />
                </label>
                <button
                  className="btn btn-outline-blue"
                  disabled={!!busy || !doc.trim()}
                  onClick={() => run("oimport", `/api/rooms/${view.id}/outline`, { op: "import", doc, replace }, (r) => `${r.imported} card(s) de “${r.title}”`)}
                >
                  {busy === "oimport" ? "Importando…" : "Importar cards"}
                </button>
                <p className="muted small" style={{ margin: 0 }}>Publica o mesmo .md do export (com as opções ao lado) na coleção do time; se o doc da sprint já existir, atualiza.</p>
                <button
                  className="btn btn-primary"
                  disabled={!!busy || !estimated}
                  onClick={() =>
                    run("publish", `/api/rooms/${view.id}/outline`, { op: "publish", options: { includeVotes, includeUnestimated, includeDescription } }, (r) => {
                      if (r.url) window.open(r.url, "_blank", "noopener");
                      return r.updated ? "Documento atualizado no Outline" : "Documento criado no Outline";
                    })
                  }
                >
                  {busy === "publish" ? "Publicando…" : "Publicar resumo"}
                </button>
              </>
            ) : (
              <p className="muted small" style={{ margin: 0 }}>Defina OUTLINE_API_TOKEN e OUTLINE_COLLECTION_ID (e OUTLINE_BASE_URL, se não for o app.getoutline.com).</p>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}
