"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { COLORS, HAND, handColor } from "@/lib/constants";
import { fmt, stats } from "@/lib/format";
import type { Card, Phase, RoomView } from "@/lib/types";
import { getPref, setPref } from "@/lib/client";
import { Avatar, CardBackFace, I, Markdown, Svg } from "./ui";
import { TopBar } from "./TopBar";

type Host = (op: Record<string, unknown>) => Promise<void>;

type Props = {
  view: RoomView;
  pid: string;
  offline: boolean;
  act: (p: Record<string, unknown>) => Promise<RoomView>;
  host: Host;
  notify: (msg: string) => void;
  onEditCard: (c: Card | "new") => void;
  onImport: () => void;
  onExport: () => void;
  onFinish: () => void;
  onSprint: () => void;
  onProfile: () => void;
  onLeave: () => void;
};

const PHASES: [Phase, string][] = [
  ["discuss", "Discutir"],
  ["vote", "Votar"],
  ["reveal", "Revelar"],
];

export function Room(props: Props) {
  const { view, pid, notify, host } = props;
  const isHost = view.isHost;
  const current = view.cards.find((c) => c.id === view.currentCardId) || null;
  const me = view.participants.find((p) => p.id === pid);
  const [sideOpen, setSideOpen] = useState(false);
  const [dismissedEnd, setDismissedEnd] = useState(false);

  useEffect(() => setSideOpen(getPref("side") === "open"), []);
  const toggleSide = () => {
    setPref("side", sideOpen ? "closed" : "open");
    setSideOpen(!sideOpen);
  };

  const allDone = view.cards.length > 0 && view.cards.every((c) => c.final !== null);
  useEffect(() => {
    if (!allDone) setDismissedEnd(false);
  }, [allDone]);

  return (
    <div className="app">
      {props.offline && <div className="banner">Sem conexão com o servidor. Tentando de novo…</div>}
      <TopBar view={view} pid={pid} onSprint={isHost ? props.onSprint : undefined}>
        {isHost ? (
          <>
            <button className="btn btn-sm btn-ghost" onClick={props.onExport} title="Exportar o que foi definido até agora">
              <Svg d={I.download} size={14} /> Exportar
            </button>
            <button className="btn btn-sm btn-ghost" onClick={props.onFinish}>
              <Svg d={I.flagEnd} size={14} /> Finalizar
            </button>
          </>
        ) : (
          <>
            <button className="link-btn" onClick={props.onProfile}>
              <Svg d={I.edit} size={14} /> Perfil
            </button>
            <button className="link-btn" onClick={props.onLeave}>
              <Svg d={I.logout} size={14} /> Sair
            </button>
          </>
        )}
      </TopBar>

      <div className="body">
        <Sidebar
          view={view}
          open={sideOpen}
          toggle={toggleSide}
          isHost={isHost}
          onSelect={(id) => host({ type: "selectCard", cardId: id }).catch(() => {})}
          onMove={(id, dir) => host({ type: "moveCard", cardId: id, dir }).catch(() => {})}
          onAdd={() => props.onEditCard("new")}
          onImport={props.onImport}
        />

        <main className="main">
          {current ? (
            <>
              <Description card={current} isHost={isHost} view={view} onEdit={() => props.onEditCard(current)} host={host} />
              <Table view={view} card={current} pid={pid} />
              {isHost && allDone && !dismissedEnd && view.phase !== "reveal" ? (
                <section className="panel cta">
                  <div className="grow">
                    <h2>Todos os cards estimados!</h2>
                    <p className="muted" style={{ margin: "4px 0 0" }}>Bora fechar a sprint e levar as notas pro Jira ou baixar o .md.</p>
                  </div>
                  <button className="btn" onClick={() => setDismissedEnd(true)}>Voltar</button>
                  <button className="btn btn-primary btn-lg" onClick={props.onFinish}>
                    <Svg d={I.flagEnd} size={18} /> Finalizar planning
                  </button>
                </section>
              ) : (
                view.phase === "reveal" && <Results view={view} card={current} isHost={isHost} host={host} allDone={allDone} onFinish={props.onFinish} />
              )}
              {!isHost && <Hand view={view} me={me} act={props.act} notify={notify} />}
            </>
          ) : (
            <Empty isHost={isHost} onAdd={() => props.onEditCard("new")} onImport={props.onImport} />
          )}
        </main>
      </div>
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
  onAdd,
  onImport,
}: {
  view: RoomView;
  open: boolean;
  toggle: () => void;
  isHost: boolean;
  onSelect: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onAdd: () => void;
  onImport: () => void;
}) {
  const done = view.cards.filter((c) => c.final !== null).length;

  const manage = isHost && (
    <details className="manage">
      <summary>
        <Svg d={I.tools} size={13} /> Gerenciar cards
      </summary>
      <div style={{ display: "flex", flexDirection: open ? "row" : "column", gap: 8 }}>
        <button className="btn btn-sm grow" onClick={onAdd}>
          <Svg d={I.plus} size={14} /> Adicionar
        </button>
        <button className="btn btn-sm grow" onClick={onImport}>
          <Svg d={I.upload} size={14} /> Importar
        </button>
      </div>
    </details>
  );

  if (!open) {
    return (
      <aside className="side closed" aria-label="Cards da sessão">
        <button className="side-toggle" onClick={toggle} aria-expanded="false" title="Ver a lista completa">
          <span className="row" style={{ gap: 6 }}>
            CARDS <Svg d={I.right} size={14} />
          </span>
          <span>{done}/{view.cards.length}</span>
        </button>
        {view.cards.map((c, i) => {
          const b = badgeOf(c, view.currentCardId);
          return (
            <button key={c.id} className={"mini" + (c.id === view.currentCardId ? " now" : "")} onClick={toggle} title={`${c.key} ${c.title}`.trim()}>
              <span className="row" style={{ justifyContent: "space-between", width: "100%", gap: 4 }}>
                <span className="mini-key">{c.key || `#${i + 1}`}</span>
                <span className={"badge " + b.cls} title={b.cls === "now" ? "em votação" : undefined}>{b.cls === "now" ? "●" : b.text}</span>
              </span>
              {c.tags[0] && <span className="chip">{c.tags[0]}</span>}
            </button>
          );
        })}
        {manage}
      </aside>
    );
  }

  return (
    <aside className="side open" aria-label="Cards da sessão">
      <button className="side-toggle" onClick={toggle} aria-expanded="true">
        <span className="row" style={{ gap: 6 }}>
          <Svg d={I.left} size={14} /> RECOLHER
        </span>
        <span>
          {done}/{view.cards.length} estimados
        </span>
      </button>
      {view.cards.length === 0 && <p className="muted small">Nenhum card ainda.</p>}
      {view.cards.map((c, i) => {
        const b = badgeOf(c, view.currentCardId);
        const content = (
          <>
            <span className="grow" style={{ display: "flex", flexDirection: "column", gap: 5 }}>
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
          <div key={c.id} className="item-wrap">
            {isHost ? (
              <button className={"item" + (c.id === view.currentCardId ? " now" : "")} onClick={() => c.id !== view.currentCardId && onSelect(c.id)} title={c.id === view.currentCardId ? "Card em votação" : "Levar este card pra votação"}>
                {content}
              </button>
            ) : (
              <div className={"item" + (c.id === view.currentCardId ? " now" : "")} style={{ cursor: "default" }}>
                {content}
              </div>
            )}
            {isHost && (
              <span className="reorder">
                <button onClick={() => onMove(c.id, -1)} aria-label={`Subir ${c.key || c.title}`} disabled={i === 0}>
                  <Svg d={I.up} size={12} />
                </button>
                <button onClick={() => onMove(c.id, 1)} aria-label={`Descer ${c.key || c.title}`} disabled={i === view.cards.length - 1}>
                  <Svg d={I.down} size={12} />
                </button>
              </span>
            )}
          </div>
        );
      })}
      {manage || (
        <div className="lock-note">
          <Svg d={I.lock} size={12} /> Só a host (PO) muda os cards.
        </div>
      )}
    </aside>
  );
}

/* ---------------- descrição ---------------- */

function Description({ card, isHost, view, onEdit, host }: { card: Card; isHost: boolean; view: RoomView; onEdit: () => void; host: Host }) {
  const [expanded, setExpanded] = useState(false);
  const [tall, setTall] = useState(false);
  const [note, setNote] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const phase = view.phase;

  useEffect(() => setExpanded(false), [card.id]);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const check = () => setTall(el.scrollHeight > 254);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el.firstElementChild || el);
    return () => ro.disconnect();
  }, [card.description]);

  // a caixa de anotação cresce com as linhas
  useLayoutEffect(() => {
    const t = noteRef.current;
    if (!t) return;
    t.style.height = "40px";
    t.style.height = Math.min(160, t.scrollHeight + 4) + "px";
  }, [note]);

  const voters = view.participants.filter((p) => p.active && !p.observer);
  const voted = Object.keys(view.votes[card.id] || {}).length;
  const hint =
    phase === "discuss"
      ? "Leiam o card e tirem as dúvidas"
      : phase === "vote"
        ? `${voted} de ${voters.length} votaram${voted >= voters.length && voters.length ? " · pode revelar" : ""}`
        : card.final !== null
          ? `Nota final ${fmt(card.final)}`
          : "Cartas na mesa · fecha a nota";

  async function addNote() {
    if (!note.trim()) return;
    await host({ type: "addNote", cardId: card.id, text: note }).catch(() => {});
    setNote("");
  }

  return (
    <section className="panel desc" aria-labelledby="card-title">
      <div className="desc-head">
        <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            {card.url ? (
              <a href={card.url} target="_blank" rel="noreferrer" className="card-key">
                {card.key || "Abrir"} ↗
              </a>
            ) : (
              card.key && <span className="card-key">{card.key}</span>
            )}
            {card.tags.map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
            {isHost && (
              <button className="link-btn" onClick={onEdit} style={{ marginLeft: 4 }}>
                <Svg d={I.edit} size={13} /> Editar
              </button>
            )}
          </div>
          <h1 id="card-title">{card.title}</h1>
        </div>
        <div className="phase-box">
          <div className="phase" role="group" aria-label="Fase da rodada">
            {PHASES.map(([p, label]) => (
              <button key={p} aria-pressed={phase === p} disabled={!isHost} onClick={() => isHost && phase !== p && host({ type: "setPhase", phase: p, cardId: card.id }).catch(() => {})}>
                {label}
              </button>
            ))}
          </div>
          <span className="phase-hint" aria-live="polite">{hint}</span>
        </div>
      </div>

      {card.description.trim() ? (
        <>
          <div ref={body} className={"desc-body" + (!expanded && tall ? " closed" : "")}>
            <Markdown text={card.description} />
            {!expanded && tall && <div className="fade" />}
          </div>
          {tall && (
            <button className="btn btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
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
                    <button className="link-btn" style={{ color: "inherit", marginLeft: 6, verticalAlign: "middle" }} aria-label="Remover anotação" onClick={() => host({ type: "removeNote", cardId: card.id, noteId: n.id }).catch(() => {})}>
                      <Svg d={I.x} size={12} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {isHost && (
            <div className="row" style={{ alignItems: "flex-end" }}>
              <textarea
                ref={noteRef}
                className="input grow"
                rows={1}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    addNote();
                  }
                }}
                placeholder="O que precisa mudar na descrição? (Shift+Enter quebra a linha)"
                maxLength={500}
                aria-label="Nova anotação"
              />
              <button className="btn btn-sm" disabled={!note.trim()} onClick={addNote} style={{ height: 40 }}>
                Anotar
              </button>
            </div>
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
  if (!seats.length)
    return (
      <section className="table" style={{ alignItems: "center" }}>
        <p className="muted">
          Ninguém na mesa ainda<span className="dots" />
        </p>
      </section>
    );
  return (
    <section className="table" aria-label="Cartas da mesa">
      {seats.map((p) => {
        const has = p.id in votes;
        const v = votes[p.id];
        const color = COLORS[p.color % COLORS.length][1];
        let face: React.ReactNode;
        if (revealed && has && v !== null) face = <div className="vcard flip" style={{ background: color }}>{fmt(v)}</div>;
        else if (has) face = <CardBackFace back={p.back} width={66} height={90} style={{ boxShadow: "4px 4px 0 var(--shadow)", borderRadius: 10 }} />;
        else face = <div className="vcard empty" aria-label="ainda não votou" />;
        return (
          <div key={p.id} className="seat">
            <span className={has && !revealed ? "vcard-wrap lift" : undefined} style={{ display: "inline-flex" }} aria-label={has && !revealed ? "já votou" : undefined}>
              {face}
            </span>
            <span className="seat-name" title={p.nick}>
              <Avatar icon={p.icon} color={p.color} size={20} radius={5} />
              <span style={{ color: p.id === pid ? "var(--cyan)" : "var(--text-2)" }}>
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

function Results({ view, card, isHost, host, allDone, onFinish }: { view: RoomView; card: Card; isHost: boolean; host: Host; allDone: boolean; onFinish: () => void }) {
  const values = Object.values(view.votes[card.id] || {}).filter((v): v is number => typeof v === "number");
  const st = stats(values);
  const suggested = st ? String(Math.round(st.avg * 2) / 2).replace(".", ",") : "";
  const [val, setVal] = useState(card.final !== null ? fmt(card.final) : suggested);
  useEffect(() => setVal(card.final !== null ? fmt(card.final) : suggested), [card.id, card.final, suggested]);
  const maxCount = st ? Math.max(...st.counts.map(([, n]) => n)) : 1;
  const hasNext = view.cards.some((c) => c.final === null && c.id !== card.id);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(val.trim().replace(",", "."));
    if (!val.trim() || !Number.isFinite(n) || n < 0) return;
    await host({ type: "setFinal", cardId: card.id, value: n }).catch(() => {});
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
              <i className={n === maxCount ? "top" : ""} style={{ height: Math.max(8, Math.round((42 * n) / maxCount)) }} />
              {fmt(v)}
            </span>
          ))}
        </div>
      </div>
      <div style={{ minWidth: 250 }}>
        <span className="eyebrow">Nota final</span>
        {isHost ? (
          <>
            <form className="row" style={{ marginTop: 6 }} onSubmit={save}>
              <input className="input" style={{ width: 90, height: 42, fontWeight: 800, fontSize: 18 }} value={val} onChange={(e) => setVal(e.target.value)} inputMode="decimal" aria-label="Nota final" />
              <button className="btn btn-primary" disabled={!val.trim()}>{card.final !== null ? "Atualizar" : "Fechar nota"}</button>
            </form>
            <div className="row" style={{ marginTop: 10, gap: 8 }}>
              <button className="btn btn-sm" onClick={() => host({ type: "resetVotes", cardId: card.id }).catch(() => {})}>Votar de novo</button>
              {card.final !== null && hasNext && (
                <button className="btn btn-sm btn-blue" onClick={() => host({ type: "nextCard" }).catch(() => {})}>
                  Próximo card <Svg d={I.right} size={14} />
                </button>
              )}
              {card.final !== null && allDone && (
                <button className="btn btn-sm btn-primary" onClick={onFinish}>
                  Finalizar planning
                </button>
              )}
            </div>
          </>
        ) : (
          <div style={{ marginTop: 4 }}>
            <b style={{ fontFamily: "var(--font-head)", fontSize: 28 }}>{card.final !== null ? fmt(card.final) : "…"}</b>
            <div className="small muted">{card.final !== null ? "Fechada pela PO" : "Esperando a PO fechar a nota"}</div>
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
      await act({ action: "vote", value: v, cardId: view.currentCardId });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao votar");
    }
  }

  function submitCustom(e?: React.FormEvent) {
    e?.preventDefault();
    if (!custom.trim()) return;
    const n = Number(custom.replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 999 || Math.round(n * 2) !== n * 2) return notify("Use um número de 0 a 999 (aceita ,5)");
    vote(n);
  }

  const hint = view.phase === "discuss" ? "As cartas liberam quando a PO abrir a votação." : view.phase === "reveal" ? "Cartas na mesa." : null;

  return (
    <section aria-label="Sua mão">
      <p className="muted small" style={{ textAlign: "center", margin: "0 0 4px", minHeight: 20 }}>{hint}</p>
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

/* ---------------- sala sem cards ---------------- */

function Empty({ isHost, onAdd, onImport }: { isHost: boolean; onAdd: () => void; onImport: () => void }) {
  return (
    <section className="panel desc" style={{ alignItems: "center", textAlign: "center", padding: "64px 28px" }}>
      <h1 style={{ fontSize: 26 }}>{isHost ? "Bora montar a sessão" : "Esperando os cards"}</h1>
      <p className="muted" style={{ maxWidth: 460 }}>
        {isHost ? "Importe arquivos .md, puxe um documento do Outline ou adicione os cards na mão." : "A PO ainda está colocando os cards. Assim que ela escolher o primeiro, ele aparece aqui."}
      </p>
      {isHost && (
        <div className="row">
          <button className="btn btn-primary" onClick={onImport}>
            <Svg d={I.upload} size={16} /> Importar
          </button>
          <button className="btn" onClick={onAdd}>
            <Svg d={I.plus} size={16} /> Adicionar card
          </button>
        </div>
      )}
    </section>
  );
}
