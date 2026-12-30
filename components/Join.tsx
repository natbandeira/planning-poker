"use client";
import { useState } from "react";
import { AVATARS, CARD_BACKS, COLORS } from "@/lib/constants";
import type { Profile } from "@/lib/client";
import { Avatar, CardBackFace, I, Svg } from "./ui";

const rnd = (n: number, not?: number | null) => {
  let v = Math.floor(Math.random() * n);
  while (n > 1 && v === not) v = Math.floor(Math.random() * n);
  return v;
};

export function Join({
  initial,
  sprintLabel,
  onJoin,
  onCancel,
}: {
  initial: Profile | null;
  sprintLabel: string;
  onJoin: (p: Profile) => Promise<void>;
  onCancel?: () => void;
}) {
  const [nick, setNick] = useState(initial?.nick ?? "");
  const [icon, setIcon] = useState<number | null>(initial?.icon ?? null);
  const [color, setColor] = useState<number | null>(initial?.color ?? null);
  const [back, setBack] = useState<number | null>(initial?.back ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ready = !!nick.trim() && icon !== null && color !== null && back !== null;
  const missing = [!nick.trim() && "nick", icon === null && "avatar", color === null && "cor", back === null && "verso da carta"].filter(Boolean);

  function shuffle() {
    setIcon(rnd(AVATARS.length, icon));
    setColor(rnd(COLORS.length, color));
    setBack(rnd(CARD_BACKS.length, back));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setErr("");
    try {
      await onJoin({ nick: nick.trim(), icon: icon!, color: color!, back: back! });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não deu pra entrar");
      setBusy(false);
    }
  }

  return (
    <main className="center-page">
      <span className="deco" style={{ width: 90, height: 160, left: -24, top: 90, background: "#6c5ce7", transform: "rotate(-14deg)" }} />
      <span className="deco" style={{ width: 70, height: 100, right: 70, top: 46, background: "#1a7cf0", transform: "rotate(-6deg)" }} />
      <span className="deco" style={{ width: 90, height: 160, right: -24, bottom: 50, background: "#22d3e6", transform: "rotate(12deg)" }} />
      <form className="panel join-card" onSubmit={submit}>
        <div className="row" style={{ alignItems: "flex-start", justifyContent: "space-between" }}>
          <div>
            <div className="kicker">{sprintLabel}</div>
            <h1>Quem vai jogar hoje?</h1>
          </div>
          <button type="button" className="btn" onClick={shuffle}>
            <Svg d={I.dice} size={16} /> Sortear tudo
          </button>
        </div>

        <div className="row" style={{ gap: 18 }}>
          {icon !== null && color !== null ? (
            <Avatar icon={icon} color={color} size={80} radius={18} />
          ) : (
            <span className="avatar" style={{ width: 80, height: 80, borderRadius: 18, borderStyle: "dashed", borderColor: "var(--line-strong)", color: "var(--muted)", fontSize: 28 }}>?</span>
          )}
          <label className="field grow">
            <span>Seu nick <em>*</em></span>
            <input className="input" style={{ height: 50, fontSize: 18 }} value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} autoFocus required />
          </label>
          {back !== null && <CardBackFace back={back} width={58} height={80} />}
        </div>

        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          <legend className="field" style={{ padding: 0, marginBottom: 10 }}>
            <strong>Avatar <em style={{ color: "var(--danger)", fontStyle: "normal" }}>*</em></strong>
          </legend>
          <div className="pick-grid">
            {AVATARS.map(([label], i) => (
              <button key={label} type="button" className="pick" aria-label={label} title={label} aria-pressed={icon === i} onClick={() => setIcon(i)} style={icon === i && color !== null ? { background: COLORS[color][1] } : undefined}>
                <Avatar icon={i} color={color ?? 0} size={40} radius={8} />
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ padding: 0, marginBottom: 10 }}>
            <strong>Cor <em style={{ color: "var(--danger)", fontStyle: "normal" }}>*</em></strong>
          </legend>
          <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
            {COLORS.map(([label, c], i) => (
              <button key={label} type="button" className="color-choice" aria-label={label} title={label} aria-pressed={color === i} onClick={() => setColor(i)} style={{ background: c }} />
            ))}
          </div>
        </fieldset>

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ padding: 0, marginBottom: 10 }}>
            <strong>Verso da sua carta <em style={{ color: "var(--danger)", fontStyle: "normal" }}>*</em></strong>
          </legend>
          <div className="back-grid">
            {CARD_BACKS.map((b, i) => (
              <button key={b.name} type="button" className="back-pick" aria-pressed={back === i} aria-label={`${b.name} (${b.tema})`} title={`${b.name} · ${b.tema}`} onClick={() => setBack(i)}>
                <CardBackFace back={i} width={46} height={64} />
                {b.name}
              </button>
            ))}
          </div>
        </fieldset>

        {err && <p style={{ color: "var(--danger)", margin: 0 }}>{err}</p>}
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <span className="req">{ready ? "Fica salvo neste navegador pra próxima planning." : `Falta: ${missing.join(", ")}`}</span>
          <div className="row">
            {onCancel && (
              <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
            )}
            <button className="btn btn-primary btn-lg" disabled={busy || !ready}>
              {busy ? "Entrando…" : "Entrar na sala"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
