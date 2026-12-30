"use client";
import { useState } from "react";
import { COLORS, ICONS } from "@/lib/constants";
import type { Profile } from "@/lib/client";
import { I, Svg } from "./ui";

export function Join({
  initial,
  sprintLabel,
  isHost,
  onJoin,
}: {
  initial: Profile | null;
  sprintLabel: string;
  isHost: boolean;
  onJoin: (p: Profile & { observer: boolean }) => Promise<void>;
}) {
  const [nick, setNick] = useState(initial?.nick ?? "");
  const [icon, setIcon] = useState(initial?.icon ?? Math.floor(Math.random() * ICONS.length));
  const [color, setColor] = useState(initial?.color ?? Math.floor(Math.random() * COLORS.length));
  const [observer, setObserver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const col = COLORS[color][1];

  function shuffle() {
    let i = icon, c = color;
    while (i === icon) i = Math.floor(Math.random() * ICONS.length);
    while (c === color) c = Math.floor(Math.random() * COLORS.length);
    setIcon(i);
    setColor(c);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!nick.trim()) return;
    setBusy(true);
    setErr("");
    try {
      await onJoin({ nick: nick.trim(), icon, color, observer });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não deu pra entrar");
      setBusy(false);
    }
  }

  return (
    <main className="center-page">
      <span className="deco" style={{ width: 90, height: 170, left: -20, top: 80, background: "#6453D1", transform: "rotate(-14deg)" }} />
      <span className="deco" style={{ width: 70, height: 100, right: 60, top: 50, background: "#0071E3", transform: "rotate(-6deg)" }} />
      <span className="deco" style={{ width: 90, height: 170, right: -20, bottom: 40, background: "#1ACBDC", transform: "rotate(12deg)" }} />
      <form className="panel join-card" onSubmit={submit}>
        <div>
          <div className="kicker">{sprintLabel}</div>
          <h1>Quem vai jogar hoje?</h1>
          {isHost && <p className="muted" style={{ margin: "8px 0 0" }}>Você é a host (PO) desta sala.</p>}
        </div>
        <div className="row" style={{ gap: 20 }}>
          <span className="avatar" style={{ width: 76, height: 76, background: col }}>
            <Svg d={ICONS[icon][1]} size={38} stroke={1.8} />
          </span>
          <label className="field grow">
            <span>Seu nick</span>
            <input className="input" style={{ height: 48, fontSize: 18 }} value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} autoFocus required />
          </label>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong style={{ fontSize: 15 }}>Escolha um ícone</strong>
            <button type="button" className="btn" onClick={shuffle}>
              <Svg d={I.dice} size={16} /> Sortear
            </button>
          </div>
          <div className="icon-grid">
            {ICONS.map(([label, d], i) => (
              <button key={label} type="button" className="icon-choice" aria-label={label} title={label} aria-pressed={icon === i} style={icon === i ? { background: col } : undefined} onClick={() => setIcon(i)}>
                <Svg d={d} size={20} />
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <strong style={{ fontSize: 15 }}>E uma cor</strong>
          <div className="row" style={{ gap: 12 }}>
            {COLORS.map(([label, c], i) => (
              <button key={label} type="button" className="color-choice" aria-label={label} aria-pressed={color === i} onClick={() => setColor(i)} style={{ background: c, boxShadow: color === i ? `0 0 0 3px #0a0d15, 0 0 0 6px ${c}` : "none" }} />
            ))}
          </div>
        </div>
        {err && <p style={{ color: "var(--danger)", margin: 0 }}>{err}</p>}
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <label className="check">
            <input type="checkbox" checked={observer} onChange={(e) => setObserver(e.target.checked)} /> Só observar (não voto)
          </label>
          <button className="btn btn-primary btn-lg" disabled={busy || !nick.trim()}>
            {busy ? "Entrando…" : "Entrar na sala"}
          </button>
        </div>
      </form>
    </main>
  );
}
