"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { COLORS, HAND, handColor } from "@/lib/constants";
import { fmt, stats } from "@/lib/format";
import type { Card, Phase, RoomView } from "@/lib/types";
import { getPref, setPref } from "@/lib/client";
import { Avatar, I, Logo, Markdown, Svg } from "./ui";
import { CardEditor, SprintEditor } from "./Editors";
import { HostPanel } from "./HostPanel";

type Props = {
  view: RoomView;
  pid: string;
  hostKey: string | null;
  offline: boolean;
  act: (p: Record<string, unknown>) => Promise<RoomView>;
  host: (op: Record<string, unknown>) => Promise<RoomView>;
  refresh: () => Promise<void>;
  notify: (msg: string, err?: boolean) => void;
  onProfile: () => void;
  onLeave: () => void;
};

const PHASES: [Phase, string][] = [
  ["discuss", "Discutir"],
  ["vote", "Votar"],
  ["reveal", "Revelar"],
];

export function Room(props: Props) {
  const { view, pid, notify } = props;
  const isHost = view.isHost;
  const current = view.cards.find((c) => c.id === view.currentCardId) || null;
  const me = view.participants.find((p) => p.id === pid);
  const [sideOpen, setSideOpen] = useState(false);
  const [panel, setPanel] = useState(false);
  const [editing, setEditing] = useState<Card | "new" | null>(null);
  const [sprintEdit, setSprintEdit] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => setSideOpen(getPref("side") === "open"), []);
  const toggleSide = () => {
    setPref("side", sideOpen ? "closed" : "open");
    setSideOpen(!sideOpen);
  };

  /** ações da host com aviso de erro */
  const h = async (op: Record<string, unknown>, ok?: string) => {
    try {
      await props.host(op);
      if (ok) notify(ok);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro", true);
      throw e;
    }
  };

  const copy = (text: string, msg: string) => navigator.clipboard.writeText(text).then(() => notify(msg), () => notify("Não deu pra copiar", true));
  const roomLink = typeof window !== "undefined" ? `${location.origin}/r/${view.id}` : "";

  const estimated = view.cards.filter((c) => c.final !== null).length;
  const s = view.sprint;

  return (
    <div className="app">
      {props.offline && <div className="banner">Sem conexão com o servidor. Tentando de novo…</div>}
      {isHost && view.storage === "memory" && (
        <div className="banner">Modo local: a sala está guardada só na memória deste servidor. Em produção, ligue um banco Upstash Redis (veja o README).</div>
      )}
      <header className="topbar">
        <a href="/" aria-label="Página inicial" style={{ textDecoration: "none" }}>
          <Logo />
        </a>
        {(() => {
          const inner = (
            <>
              <span className="sprint-num">
                <small>SPRINT</small>
                <b>{s.number || "–"}</b>
              </span>
              <span>
                <span className="sprint-dates">
                  <Svg d={I.cal} size={14} />
                  {s.start || "início"} → {s.end || "fim"}
                </span>
                <span className="sprint-sub">
                  {view.name} · {estimated} de {view.cards.length} cards estimados
                </span>
              </span>
            </>
          );
          return isHost ? (
            <button className="sprint" onClick={() => setSprintEdit(true)} title="Editar sala e sprint">
              {inner}
            </button>
          ) : (
            <div className="sprint">{inner}</div>
          );
        })()}
        <span className="grow" />
        <button className="btn btn-sm btn-outline-blue" style={{ borderRadius: 999 }} onClick={() => copy(roomLink, "Link da sala copiado")}>
          <Svg d={I.link} size={14} /> Copiar link da sala
        </button>
        <div style={{ position: "relative" }}>
          <button className="row" style={{ background: "none", border: 0, cursor: "pointer", gap: 8 }} onClick={() => setMenu(!menu)} aria-expanded={menu} aria-haspopup="menu">
            {me && <Avatar icon={me.icon} color={me.color} size={32} />}
            <strong style={{ fontSize: 14 }}>{me?.nick}</strong>
            {isHost && <span className="chip chip-purple">PO</span>}
          </button>
          {menu && (
            <div className="panel" role="menu" style={{ position: "absolute", right: 0, top: 44, padding: 6, display: "flex", flexDirection: "column", minWidth: 190, zIndex: 30 }} onMouseLeave={() => setMenu(false)}>
              <button role="menuitem" className="btn btn-ghost btn-sm" style={{ justifyContent: "flex-start", border: 0 }} onClick={props.onProfile}>
                Mudar nick, ícone ou modo
              </button>
              <button role="menuitem" className="btn btn-ghost btn-sm btn-danger" style={{ justifyContent: "flex-start", border: 0 }} onClick={props.onLeave}>
                <Svg d={I.logout} size={14} /> Sair da sala
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="body">
        <Sidebar
          view={view}
          open={sideOpen}
          toggle={toggleSide}
          isHost={isHost}
          onSelect={(id) => h({ type: "selectCard", cardId: id })}
          onMove={(id, dir) => h({ type: "moveCard", cardId: id, dir })}
          onRemove={(c) => {
            if (confirm(`Remover ${c.key || c.title} da sessão? Os votos dele somem junto.`)) h({ type: "removeCard", cardId: c.id }, "Card removido");
          }}
          onAdd={() => setEditing("new")}
          onTools={() => setPanel(true)}
        />

        <main className="main">
          {current ? (
            <>
              <Description card={current} isHost={isHost} phase={view.phase} view={view} onPhase={(p) => h({ type: "setPhase", phase: p })} onEdit={() => setEditing(current)} host={h} />
              <Table view={view} card={current} pid={pid} />
              {view.phase === "reveal" && <Results view={view} card={current} isHost={isHost} host={h} />}
              <Hand view={view} me={me} act={props.act} notify={notify} />
            </>
          ) : (
            <Empty isHost={isHost} onAdd={() => setEditing("new")} onTools={() => setPanel(true)} />
          )}
        </main>
      </div>

      {panel && isHost && props.hostKey && <HostPanel view={view} hostKey={props.hostKey} host={props.host} refresh={props.refresh} notify={notify} onClose={() => setPanel(false)} />}
      {editing && (
        <CardEditor
          card={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSave={async (c) => {
            if (editing === "new") await h({ type: "addCards", cards: [c] }, "Card adicionado");
            else await h({ type: "updateCard", cardId: editing.id, patch: { ...c, url: c.url ?? "" } }, "Card salvo");
          }}
        />
      )}
      {sprintEdit && (
        <SprintEditor
          name={view.name}
          sprint={view.sprint}
          hostLink={`${roomLink}#host=${props.hostKey}`}
          onCopy={copy}
          onClose={() => setSprintEdit(false)}
          onSave={(v) => h({ type: "updateRoom", ...v }, "Sala atualizada")}
        />
      )}
    </div>
  );
}

/* ---------------- lista de cards ---------------- */

function badgeOf(c: Card, currentId: string | null) {
  if (c.final !== null) return { text: fmt(c.final), cls: "done" };
  if (c.id === currentId) return { text: "agora", cls: "now" };
  return { text: "–", cls: "" };
}

function Sidebar({
  view,
  open,
  toggle,
  isHost,
  onSelect,
  onMove,
  onRemove,
  onAdd,
  onTools,
}: {
  view: RoomView;
  open: boolean;
  toggle: () => void;
  isHost: boolean;
  onSelect: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onRemove: (c: Card) => void;
  onAdd: () => void;
  onTools: () => void;
}) {
  const done = view.cards.filter((c) => c.final !== null).length;
  const count = (
    <span className="small muted" style={{ fontWeight: 700 }}>
      {done}/{view.cards.length}
    </span>
  );

  if (!open) {
    return (
      <aside className="side closed" aria-label="Cards da sessão">
        <div className="side-head">
          <button className="btn icon-btn" style={{ width: 44, height: 44 }} onClick={toggle} aria-label="Abrir lista de cards" aria-expanded="false">
            <Svg d={I.right} />
          </button>
          {count}
        </div>
        {view.cards.map((c, i) => {
          const b = badgeOf(c, view.currentCardId);
          return (
            <button key={c.id} className={"mini" + (c.id === view.currentCardId ? " now" : "")} onClick={toggle} title={`${c.key} ${c.title}`.trim()}>
              <span className="row" style={{ justifyContent: "space-between", width: "100%", gap: 4 }}>
                <span className="mini-key">{c.key || `#${i + 1}`}</span>
                <span className={"badge " + b.cls}>{b.text}</span>
              </span>
              {c.tags[0] && <span className="chip">{c.tags[0]}</span>}
            </button>
          );
        })}
        {isHost && (
          <button className="btn btn-sm" onClick={onAdd} aria-label="Adicionar card" title="Adicionar card">
            <Svg d={I.plus} size={16} />
          </button>
        )}
      </aside>
    );
  }

  return (
    <aside className="side open" aria-label="Cards da sessão">
      <div className="side-head">
        <div className="row">
          <button className="btn icon-btn" onClick={toggle} aria-label="Minimizar lista de cards" aria-expanded="true">
            <Svg d={I.left} />
          </button>
          <strong>Cards da sessão</strong>
        </div>
        {count}
      </div>
      {view.cards.length === 0 && <p className="muted small">Nenhum card ainda.</p>}
      {view.cards.map((c, i) => {
        const b = badgeOf(c, view.currentCardId);
        const content = (
          <>
            <span className="grow" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                <span className="mini-key" style={{ maxWidth: "none" }}>{c.key || `#${i + 1}`}</span>
                {c.tags.map((t) => (
                  <span key={t} className="chip">{t}</span>
                ))}
                {c.notes.length > 0 && (
                  <span title="Tem ajustes anotados" style={{ color: "var(--amber-text)", display: "inline-flex" }}>
                    <Svg d={I.flag} size={13} />
                  </span>
                )}
              </span>
              <span className="item-title">{c.title}</span>
            </span>
            <span className={"badge " + b.cls}>{b.text}</span>
          </>
        );
        return (
          <div key={c.id} className="row" style={{ gap: 4, alignItems: "stretch" }}>
            {isHost ? (
              <button className={"item" + (c.id === view.currentCardId ? " now" : "")} onClick={() => onSelect(c.id)} title="Levar este card pra votação">
                {content}
              </button>
            ) : (
              <div className={"item" + (c.id === view.currentCardId ? " now" : "")} style={{ cursor: "default" }}>
                {content}
              </div>
            )}
            {isHost && (
              <span className="item-tools">
                <button className="btn" onClick={() => onMove(c.id, -1)} aria-label={`Subir ${c.key || c.title}`} disabled={i === 0}>
                  <Svg d={I.up} size={14} />
                </button>
                <button className="btn" onClick={() => onRemove(c)} aria-label={`Remover ${c.key || c.title}`}>
                  <Svg d={I.trash} size={14} />
                </button>
                <button className="btn" onClick={() => onMove(c.id, 1)} aria-label={`Descer ${c.key || c.title}`} disabled={i === view.cards.length - 1}>
                  <Svg d={I.down} size={14} />
                </button>
              </span>
            )}
          </div>
        );
      })}
      {isHost ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          <button className="btn" onClick={onAdd}>
            <Svg d={I.plus} size={16} /> Adicionar card
          </button>
          <button className="btn" onClick={onTools}>
            <Svg d={I.tools} size={16} /> Importar, exportar, Jira e Outline
          </button>
        </div>
      ) : (
        <div className="lock-note">
          <Svg d={I.lock} size={12} /> Só a host (PO) adiciona, remove, importa e exporta cards.
        </div>
      )}
    </aside>
  );
}

/* ---------------- descrição ---------------- */

function Description({
  card,
  isHost,
  phase,
  view,
  onPhase,
  onEdit,
  host,
}: {
  card: Card;
  isHost: boolean;
  phase: Phase;
  view: RoomView;
  onPhase: (p: Phase) => void;
  onEdit: () => void;
  host: (op: Record<string, unknown>, ok?: string) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [tall, setTall] = useState(false);
  const [note, setNote] = useState("");
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => setExpanded(false), [card.id]);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const check = () => setTall(el.scrollHeight > 250);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el.firstElementChild || el);
    return () => ro.disconnect();
  }, [card.description]);

  const voters = view.participants.filter((p) => p.active && !p.observer);
  const voted = Object.keys(view.votes[card.id] || {}).length;
  const hint =
    phase === "discuss"
      ? "Leiam o card e tirem as dúvidas antes de votar"
      : phase === "vote"
        ? `${voted} de ${voters.length} votaram${voted >= voters.length && voters.length ? " · pode revelar" : ""}`
        : card.final !== null
          ? `Nota final ${fmt(card.final)}`
          : "Cartas reveladas · confere a média e fecha a nota";

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    await host({ type: "addNote", cardId: card.id, text: note }).catch(() => {});
    setNote("");
  }

  return (
    <section className="panel desc" aria-labelledby="card-title">
      <div className="row" style={{ alignItems: "flex-start", gap: 16 }}>
        <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            {card.url ? (
              <a href={card.url} target="_blank" rel="noreferrer" className="small" style={{ fontWeight: 700, textDecoration: "none" }}>
                {card.key || "Abrir"} {/jira|atlassian/.test(card.url) ? "no Jira" : ""} ↗
              </a>
            ) : (
              card.key && <span className="small" style={{ fontWeight: 700, color: "var(--link)" }}>{card.key}</span>
            )}
            {card.tags.map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
            {isHost && (
              <button className="btn btn-sm btn-ghost" style={{ border: 0, height: 24, padding: "0 6px" }} onClick={onEdit}>
                <Svg d={I.edit} size={14} /> Editar
              </button>
            )}
          </div>
          <h1 id="card-title">{card.title}</h1>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
          <div className="phase" role="group" aria-label="Fase da rodada">
            {PHASES.map(([p, label]) => (
              <button key={p} aria-pressed={phase === p} disabled={!isHost} onClick={() => isHost && phase !== p && onPhase(p)}>
                {label}
              </button>
            ))}
          </div>
          <span className="small muted" style={{ textAlign: "right" }} aria-live="polite">{hint}</span>
        </div>
      </div>

      {card.description.trim() ? (
        <>
          <div ref={body} className={"desc-body" + (!expanded && tall ? " closed" : "")}>
            <Markdown text={card.description} />
            {!expanded && tall && <div className="fade" />}
          </div>
          {tall && (
            <button className="btn btn-sm" style={{ alignSelf: "flex-start", borderRadius: 999 }} onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
              {expanded ? "Ver menos" : "Ver mais"} <Svg d={expanded ? I.up : I.down} size={14} />
            </button>
          )}
        </>
      ) : (
        <p className="muted" style={{ margin: 0 }}>Sem descrição.</p>
      )}

      {(card.notes.length > 0 || isHost) && (
        <div className="notes">
          <strong className="row small" style={{ gap: 6 }}>
            <Svg d={I.flag} size={14} /> Ajustes pra descrição {card.notes.length ? `(${card.notes.length})` : ""}
          </strong>
          {card.notes.length > 0 && (
            <ul>
              {card.notes.map((n) => (
                <li key={n.id} className="small">
                  {n.text}
                  {isHost && (
                    <button className="btn btn-ghost" style={{ border: 0, height: 20, padding: "0 6px", color: "inherit" }} aria-label="Remover anotação" onClick={() => host({ type: "removeNote", cardId: card.id, noteId: n.id }).catch(() => {})}>
                      <Svg d={I.x} size={12} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {isHost && (
            <form className="row" onSubmit={addNote}>
              <input className="input grow" style={{ height: 36, background: "#030408" }} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anotar o que precisa mudar na descrição" maxLength={500} aria-label="Nova anotação" />
              <button className="btn btn-sm" disabled={!note.trim()}>Anotar</button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}

/* ---------------- mesa (cartas de cada pessoa) ---------------- */

function Table({ view, card, pid }: { view: RoomView; card: Card; pid: string }) {
  const votes = view.votes[card.id] || {};
  const revealed = view.phase === "reveal";
  const seats = view.participants.filter((p) => (p.active && !p.observer) || (revealed && p.id in votes));
  if (!seats.length) return null;
  return (
    <section className="table" aria-label="Cartas da mesa">
      {seats.map((p) => {
        const has = p.id in votes;
        const v = votes[p.id];
        const color = COLORS[p.color % COLORS.length][1];
        let face: React.ReactNode;
        if (revealed && has && v !== null) face = <div className="vcard flip" style={{ background: color }}>{fmt(v)}</div>;
        else if (has) face = <div className="vcard back" aria-label="já votou" />;
        else face = <div className="vcard empty" aria-label="ainda não votou" />;
        return (
          <div key={p.id} className="seat">
            {face}
            <span className="seat-name" title={p.nick}>
              <Avatar icon={p.icon} color={p.color} size={18} />
              <span style={{ color: p.id === pid ? "var(--text)" : "var(--text-2)" }}>
                {p.nick}
                {!has && view.phase === "vote" ? " (pensando…)" : ""}
              </span>
            </span>
          </div>
        );
      })}
    </section>
  );
}

/* ---------------- resultado ---------------- */

function Results({ view, card, isHost, host }: { view: RoomView; card: Card; isHost: boolean; host: (op: Record<string, unknown>, ok?: string) => Promise<void> }) {
  const values = Object.values(view.votes[card.id] || {}).filter((v): v is number => typeof v === "number");
  const st = stats(values);
  const suggested = st ? String(Math.round(st.avg * 2) / 2).replace(".", ",") : "";
  const [val, setVal] = useState(card.final !== null ? fmt(card.final) : suggested);
  useEffect(() => setVal(card.final !== null ? fmt(card.final) : suggested), [card.id, card.final, suggested]);
  const maxCount = st ? Math.max(...st.counts.map(([, n]) => n)) : 1;
  const hasNext = view.cards.some((c) => c.final === null && c.id !== card.id);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(val.replace(",", "."));
    if (!Number.isFinite(n)) return;
    await host({ type: "setFinal", cardId: card.id, value: n }, `Nota ${fmt(n)} salva`).catch(() => {});
  }

  return (
    <section className="panel results" aria-label="Resultado">
      <div className="row" style={{ gap: 28 }}>
        <div className="stat">
          <span className="eyebrow">Média</span>
          <b style={{ color: "var(--purple-text)" }}>{st ? fmt(st.avg) : "–"}</b>
        </div>
        <div className="stat">
          <span className="eyebrow">Mediana</span>
          <b>{st ? fmt(st.median) : "–"}</b>
        </div>
        <div className="stat">
          <span className="eyebrow">Faixa</span>
          <b>{st ? (st.min === st.max ? fmt(st.min) : `${fmt(st.min)}–${fmt(st.max)}`) : "–"}</b>
        </div>
      </div>
      <div>
        <span className="eyebrow">Votos por carta</span>
        <div className="bars" style={{ marginTop: 6 }} role="img" aria-label={st ? st.counts.map(([v, n]) => `${fmt(v)}: ${n} voto${n > 1 ? "s" : ""}`).join(", ") : "sem votos"}>
          {st?.counts.map(([v, n]) => (
            <span key={v} className="bar">
              <i className={n === maxCount ? "top" : ""} style={{ height: Math.max(6, Math.round((42 * n) / maxCount)) }} />
              {fmt(v)}
            </span>
          ))}
        </div>
      </div>
      <div style={{ minWidth: 240 }}>
        <span className="eyebrow">Nota final</span>
        {isHost ? (
          <>
            <form className="row" style={{ marginTop: 6 }} onSubmit={save}>
              <input className="input" style={{ width: 90, height: 40, fontWeight: 700, fontSize: 18 }} value={val} onChange={(e) => setVal(e.target.value)} inputMode="decimal" aria-label="Nota final" />
              <button className="btn btn-primary">{card.final !== null ? "Atualizar" : "Fechar nota"}</button>
            </form>
            <div className="row" style={{ marginTop: 8, gap: 6 }}>
              <button className="btn btn-sm" onClick={() => host({ type: "resetVotes", cardId: card.id }, "Votação reaberta").catch(() => {})}>Votar de novo</button>
              {card.final !== null && hasNext && (
                <button className="btn btn-sm btn-blue" onClick={() => host({ type: "nextCard" }).catch(() => {})}>
                  Próximo card <Svg d={I.right} size={14} />
                </button>
              )}
            </div>
          </>
        ) : (
          <div style={{ marginTop: 4 }}>
            <b style={{ fontFamily: "var(--font-head)", fontSize: 26 }}>{card.final !== null ? fmt(card.final) : "…"}</b>
            <div className="small muted">{card.final !== null ? "Fechada pela host" : "Aguardando a host fechar a nota."}</div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- mão ---------------- */

function Hand({ view, me, act, notify }: { view: RoomView; me: RoomView["participants"][number] | undefined; act: Props["act"]; notify: Props["notify"] }) {
  const [custom, setCustom] = useState("");
  const mine = view.myVote;
  const canVote = view.phase === "vote" && !!me && !me.observer;
  const isCustom = mine !== null && !HAND.includes(mine);

  useEffect(() => {
    if (mine === null) setCustom("");
  }, [mine]);

  async function vote(v: number | null) {
    try {
      await act({ action: "vote", value: v });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao votar", true);
    }
  }

  function submitCustom(e?: React.FormEvent) {
    e?.preventDefault();
    if (!custom.trim()) return;
    const n = Number(custom.replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 999 || Math.round(n * 2) !== n * 2) return notify("Use um número de 0 a 999 (aceita ,5)", true);
    vote(n);
  }

  if (me?.observer) return <p className="muted small" style={{ textAlign: "center" }}>Você está só observando. Pra votar, mude o modo no menu do seu nick.</p>;

  const hint = view.phase === "discuss" ? "As cartas liberam quando a host abrir a votação." : view.phase === "reveal" ? "Cartas reveladas." : null;

  return (
    <section aria-label="Sua mão">
      {hint && <p className="muted small" style={{ textAlign: "center", margin: "0 0 4px" }}>{hint}</p>}
      <div className="hand">
        <div className="cards" role="group" aria-label="Cartas de 4 a 30">
          {HAND.map((v) => (
            <button key={v} className="hcard" style={{ background: handColor(v) }} aria-pressed={mine === v} disabled={!canVote} onClick={() => vote(mine === v ? null : v)}>
              {v}
            </button>
          ))}
        </div>
        <form className={"custom" + (isCustom ? " active" : "")} onSubmit={submitCustom}>
          <label className="eyebrow" htmlFor="custom-vote" style={{ color: "var(--text-2)" }}>Digitar valor</label>
          <input
            id="custom-vote"
            value={isCustom && !custom ? fmt(mine) : custom}
            onChange={(e) => setCustom(e.target.value)}
            onBlur={() => custom.trim() && submitCustom()}
            placeholder="ex: 11"
            inputMode="decimal"
            disabled={!canVote}
          />
        </form>
      </div>
    </section>
  );
}

/* ---------------- sala vazia ---------------- */

function Empty({ isHost, onAdd, onTools }: { isHost: boolean; onAdd: () => void; onTools: () => void }) {
  return (
    <section className="panel desc" style={{ alignItems: "center", textAlign: "center", padding: "64px 28px" }}>
      <h1 style={{ fontSize: 26 }}>{isHost ? "Bora montar a sessão" : "Esperando os cards"}</h1>
      <p className="muted" style={{ maxWidth: 460 }}>
        {isHost ? "Adicione os cards um a um, cole um .md (cada título ## vira um card) ou puxe do Jira ou do Outline." : "A host (PO) ainda está adicionando os cards. Assim que ela escolher o primeiro, ele aparece aqui."}
      </p>
      {isHost && (
        <div className="row">
          <button className="btn btn-primary" onClick={onAdd}>
            <Svg d={I.plus} size={16} /> Adicionar card
          </button>
          <button className="btn" onClick={onTools}>
            <Svg d={I.upload} size={16} /> Importar
          </button>
        </div>
      )}
    </section>
  );
}
