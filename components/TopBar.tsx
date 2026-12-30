"use client";
import type { RoomView } from "@/lib/types";
import { Avatar, I, Logo, Svg, useCopy } from "./ui";

export function TopBar({ view, pid, onSprint, children }: { view: RoomView; pid?: string; onSprint?: () => void; children?: React.ReactNode }) {
  const { copied, copy } = useCopy();
  const me = pid ? view.participants.find((p) => p.id === pid) : undefined;
  const s = view.sprint;
  const estimated = view.cards.filter((c) => c.final !== null).length;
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
          {view.name} · {estimated} de {view.cards.length} estimados
        </span>
      </span>
    </>
  );
  return (
    <header className="topbar">
      <a href="/" aria-label="Página inicial" style={{ textDecoration: "none" }}>
        <Logo />
      </a>
      {onSprint ? (
        <button className="sprint" onClick={onSprint} title="Editar sala e sprint">
          {inner}
        </button>
      ) : (
        <div className="sprint">{inner}</div>
      )}
      <span className="grow" />
      {children}
      {view.isHost && (
        <button className="btn btn-sm" onClick={() => copy(`${location.origin}/r/${view.id}`)}>
          <Svg d={copied ? I.check : I.link} size={14} /> {copied ? "Link copiado!" : "Link do time"}
        </button>
      )}
      {view.isHost ? (
        <span className="chip chip-purple" style={{ height: 30, fontSize: 12, padding: "0 10px" }}>HOST · PO</span>
      ) : (
        me && (
          <span className="row" style={{ gap: 8 }}>
            <Avatar icon={me.icon} color={me.color} size={32} />
            <strong style={{ fontSize: 14 }}>{me.nick}</strong>
          </span>
        )
      )}
    </header>
  );
}
