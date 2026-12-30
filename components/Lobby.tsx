"use client";
import type { RoomView } from "@/lib/types";
import { fmt } from "@/lib/format";
import { Avatar, CardBackFace, I, Svg, useCopy } from "./ui";
import { TopBar } from "./TopBar";
import { Parade } from "./Parade";

function People({ view, pid }: { view: RoomView; pid?: string }) {
  const people = view.participants.filter((p) => p.active);
  if (!people.length)
    return (
      <p className="muted" style={{ margin: 0 }}>
        Ninguém chegou ainda<span className="dots" />
      </p>
    );
  return (
    <div className="people">
      {people.map((p) => (
        <div key={p.id} className="person">
          <Avatar icon={p.icon} color={p.color} size={60} radius={14} />
          <span style={{ color: p.id === pid ? "var(--cyan)" : undefined }}>{p.nick}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------------- lobby da host ---------------- */

export function HostLobby({
  view,
  onStart,
  onImport,
  onAdd,
  onSprint,
}: {
  view: RoomView;
  onStart: () => void;
  onImport: () => void;
  onAdd: () => void;
  onSprint: () => void;
}) {
  const { copied, copy } = useCopy();
  const link = typeof window !== "undefined" ? `${location.origin}/r/${view.id}` : "";
  const count = view.participants.filter((p) => p.active).length;
  return (
    <div className="app">
      <TopBar view={view} onSprint={onSprint} />
      <main className="center-page" style={{ minHeight: "auto", alignItems: "flex-start" }}>
        <div className="lobby">
          <section className="panel" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 16, borderColor: "var(--cyan)", boxShadow: "7px 7px 0 #0c5560" }}>
            <div>
              <div className="kicker" style={{ color: "var(--cyan)" }}>Passo 1</div>
              <h1 style={{ fontSize: 28 }}>Chame o time</h1>
              <p className="muted" style={{ margin: "4px 0 0" }}>Mande este link no chat.</p>
            </div>
            <div className="share">
              <code>{link}</code>
              <button className="btn btn-blue btn-lg" onClick={() => copy(link)}>
                <Svg d={copied ? I.check : I.link} size={18} /> {copied ? "Copiado!" : "Copiar link"}
              </button>
            </div>
          </section>

          <div className="two">
            <section className="panel" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
              <h2 style={{ fontSize: 20 }} className="row">
                <Svg d={I.users} size={20} /> Quem já chegou {count > 0 && <span className="chip">{count}</span>}
              </h2>
              <People view={view} />
            </section>
            <section className="panel" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
              <h2 style={{ fontSize: 20 }} className="row">
                <Svg d={I.doc} size={20} /> Cards da sessão {view.cards.length > 0 && <span className="chip">{view.cards.length}</span>}
              </h2>
              {view.cards.length ? (
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6, maxHeight: 200, overflow: "auto" }}>
                  {view.cards.map((c, i) => (
                    <li key={c.id} className="row small" style={{ gap: 8 }}>
                      <span className="mini-key" style={{ maxWidth: 90 }}>{c.key || `#${i + 1}`}</span>
                      {c.tags[0] && <span className="chip">{c.tags[0]}</span>}
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.title}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted" style={{ margin: 0 }}>Importe um .md, puxe do Outline ou adicione na mão. Dá pra fazer depois também.</p>
              )}
              <div className="row" style={{ marginTop: "auto" }}>
                <button className="btn" onClick={onImport}>
                  <Svg d={I.upload} size={16} /> Importar
                </button>
                <button className="btn" onClick={onAdd}>
                  <Svg d={I.plus} size={16} /> Adicionar card
                </button>
              </div>
            </section>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", gap: 16 }}>
            <span className="muted small">Pode começar com quantas pessoas quiser.</span>
            <button className="btn btn-primary btn-lg" onClick={onStart}>
              <Svg d={I.play} size={18} /> Iniciar planning
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ---------------- sala de espera do time ---------------- */

export function WaitingRoom({ view, pid, onProfile }: { view: RoomView; pid: string; onProfile: () => void }) {
  const me = view.participants.find((p) => p.id === pid);
  return (
    <div className="app">
      <TopBar view={view} pid={pid} />
      <main className="center-page" style={{ minHeight: "auto", alignItems: "flex-start" }}>
        <div className="lobby" style={{ maxWidth: 720 }}>
          <section className="panel" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="row" style={{ gap: 18 }}>
              {me && <CardBackFace back={me.back} width={64} height={88} />}
              <div className="grow">
                <div className="kicker">Você está na sala</div>
                <h1 style={{ fontSize: 28 }}>
                  Esperando a PO começar<span className="dots" />
                </h1>
              </div>
              <button className="btn btn-sm" onClick={onProfile}>
                <Svg d={I.edit} size={14} /> Mudar perfil
              </button>
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: 10 }}>Quem já chegou</div>
              <People view={view} pid={pid} />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

/* ---------------- planning encerrada ---------------- */

export function Finished({ view, pid, onExport, onReopen }: { view: RoomView; pid?: string; onExport?: () => void; onReopen?: () => void }) {
  const total = view.cards.reduce((n, c) => n + (c.final ?? 0), 0);
  return (
    <div className="app">
      <Parade view={view} />
      <TopBar view={view} pid={pid} />
      <main className="center-page" style={{ minHeight: "auto", alignItems: "flex-start" }}>
        <div className="lobby" style={{ maxWidth: 760 }}>
          <section className="panel" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 16, borderColor: "var(--purple-2)", boxShadow: "7px 7px 0 var(--purple-shadow)" }}>
            <div>
              <div className="kicker">Sprint {view.sprint.number} fechada</div>
              <h1 style={{ fontSize: 30 }}>Planning encerrada</h1>
              <p className="muted" style={{ margin: "4px 0 0" }}>
                Total: <strong style={{ color: "var(--text)" }}>{fmt(total)} pontos</strong> em {view.cards.filter((c) => c.final !== null).length} cards.
              </p>
            </div>
            <table className="summary-table">
              <tbody>
                {view.cards.map((c, i) => (
                  <tr key={c.id}>
                    <td style={{ width: 100 }}>
                      <span className="mini-key">{c.key || `#${i + 1}`}</span>
                    </td>
                    <td>{c.title}</td>
                    <td style={{ color: c.final === null ? "var(--muted)" : undefined }}>{c.final === null ? "–" : fmt(c.final)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {view.isHost && (
              <div className="row" style={{ justifyContent: "space-between" }}>
                <button className="link-btn" onClick={onReopen}>
                  <Svg d={I.left} size={14} /> Reabrir planning
                </button>
                <button className="btn btn-primary" onClick={onExport}>
                  <Svg d={I.download} size={16} /> Exportar de novo
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
