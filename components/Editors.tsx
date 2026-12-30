"use client";
import { useState } from "react";
import type { Card, Sprint } from "@/lib/types";
import { Confirm, I, Modal, Svg, useCopy } from "./ui";

const toIso = (br: string) => {
  const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
};
const toBr = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");

export function CardEditor({
  card,
  onSave,
  onDelete,
  onClose,
}: {
  card: Card | null;
  onSave: (c: { key: string; title: string; tags: string[]; url?: string; description: string }) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [key, setKey] = useState(card?.key ?? "");
  const [title, setTitle] = useState(card?.title ?? "");
  const [tags, setTags] = useState(card?.tags.join(", ") ?? "");
  const [url, setUrl] = useState(card?.url ?? "");
  const [description, setDescription] = useState(card?.description ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave({
        key: key.trim(),
        title: title.trim(),
        tags: tags.split(",").map((t) => t.trim().replace(/^\[|\]$/g, "")).filter(Boolean),
        url: url.trim() || undefined,
        description,
      });
      onClose();
    } catch {
      setBusy(false);
    }
  }

  return (
    <Modal title={card ? "Editar card" : "Novo card"} onClose={onClose}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <label className="field" style={{ width: 140 }}>
            <span>Número</span>
            <input className="input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="T07, PLA-3782" maxLength={24} />
          </label>
          <label className="field grow">
            <span>Tags (vírgula)</span>
            <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="BACK, Trilhas" />
          </label>
        </div>
        <label className="field">
          <span>Título</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={300} />
        </label>
        <label className="field">
          <span>Link (Jira, Outline…)</span>
          <input className="input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
        </label>
        <label className="field">
          <span>Descrição (markdown)</span>
          <textarea className="input mono" rows={10} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="row">
          {card && onDelete && (
            <button type="button" className="link-btn" style={{ color: "var(--danger)" }} onClick={() => setConfirmDelete(true)}>
              <Svg d={I.trash} size={14} /> Remover da sessão
            </button>
          )}
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy || !title.trim()}>{card ? "Salvar" : "Adicionar card"}</button>
        </div>
      </form>
      {confirmDelete && onDelete && (
        <Confirm
          title="Remover este card?"
          text="Ele sai da sessão e os votos dele também são apagados."
          confirm="Remover"
          danger
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => onDelete().then(onClose, () => {})}
        />
      )}
    </Modal>
  );
}

export function SprintEditor({
  name,
  sprint,
  hostLink,
  onSave,
  onClose,
}: {
  name: string;
  sprint: Sprint;
  hostLink: string;
  onSave: (v: { name: string; sprint: Sprint }) => Promise<void>;
  onClose: () => void;
}) {
  const { copied, copy } = useCopy();
  const [n, setN] = useState(name);
  const [num, setNum] = useState(sprint.number);
  const [start, setStart] = useState(toIso(sprint.start));
  const [end, setEnd] = useState(toIso(sprint.end));
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave({ name: n, sprint: { number: num, start: toBr(start), end: toBr(end) } });
      onClose();
    } catch {
      setBusy(false);
    }
  }

  return (
    <Modal title="Sala e sprint" onClose={onClose}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <label className="field">
          <span>Nome da sala</span>
          <input className="input" value={n} onChange={(e) => setN(e.target.value)} maxLength={80} required />
        </label>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <label className="field" style={{ width: 110 }}>
            <span>Sprint nº</span>
            <input className="input" value={num} onChange={(e) => setNum(e.target.value)} maxLength={12} />
          </label>
          <label className="field grow">
            <span>Início</span>
            <input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="field grow">
            <span>Fim</span>
            <input className="input" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>
        <div className="integ">
          <strong style={{ fontSize: 14 }}>Abrir como host em outro aparelho</strong>
          <p className="muted small" style={{ margin: 0 }}>Este link dá poderes de host. Não mande pro time: o link normal da sala está no botão “Copiar link da sala”.</p>
          <button type="button" className="btn btn-sm" onClick={() => copy(hostLink)}>{copied ? "Copiado!" : "Copiar link de host"}</button>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>Salvar</button>
        </div>
      </form>
    </Modal>
  );
}
