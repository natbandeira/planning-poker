"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, saveHostKey } from "@/lib/client";
import { Logo } from "@/components/ui";

const toBr = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("Planning do time");
  const [num, setNum] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ id: string; hostKey: string }>("/api/rooms", {
        body: { name, sprint: { number: num, start: toBr(start), end: toBr(end) } },
      });
      saveHostKey(r.id, r.hostKey);
      router.push(`/r/${r.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não deu pra criar a sala");
      setBusy(false);
    }
  }

  function join(e: React.FormEvent) {
    e.preventDefault();
    const m = code.trim().match(/(?:\/r\/)?([A-Za-z0-9_-]{4,40})\/?(?:[?#].*)?$/);
    if (m) router.push(`/r/${m[1]}`);
  }

  return (
    <main className="center-page">
      <span className="deco" style={{ width: 90, height: 170, left: -20, top: 80, background: "#6453D1", transform: "rotate(-14deg)" }} />
      <span className="deco" style={{ width: 70, height: 100, right: 60, top: 50, background: "#0071E3", transform: "rotate(-6deg)" }} />
      <span className="deco" style={{ width: 90, height: 170, right: -20, bottom: 40, background: "#1ACBDC", transform: "rotate(12deg)" }} />
      <div className="panel join-card">
        <Logo />
        <div>
          <div className="kicker">Planning poker</div>
          <h1>Nova sala de planning</h1>
          <p className="muted" style={{ margin: "8px 0 0" }}>Quem cria a sala é a host (PO): só ela muda cards, fases e notas.</p>
        </div>
        <form onSubmit={create} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <label className="field">
            <span>Nome da sala</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </label>
          <div className="home-grid">
            <label className="field">
              <span>Sprint nº</span>
              <input className="input" value={num} onChange={(e) => setNum(e.target.value)} placeholder="ex.: 09" maxLength={12} />
            </label>
            <label className="field">
              <span>Início</span>
              <input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className="field">
              <span>Fim</span>
              <input className="input" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </div>
          {err && <p style={{ color: "var(--danger)", margin: 0 }}>{err}</p>}
          <button className="btn btn-primary btn-lg" disabled={busy}>
            {busy ? "Criando…" : "Criar sala"}
          </button>
        </form>
        <form onSubmit={join} className="row" style={{ borderTop: "1px solid var(--border)", paddingTop: 22 }}>
          <label className="grow">
            <span className="sr-only">Link ou código da sala</span>
            <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Já tem um link? Cole aqui" />
          </label>
          <button className="btn" disabled={!code.trim()}>Entrar</button>
        </form>
      </div>
    </main>
  );
}
