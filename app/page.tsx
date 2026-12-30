"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, saveHostKey } from "@/lib/client";
import { Logo } from "@/components/ui";

const toBr = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [num, setNum] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const ready = !!(name.trim() && num.trim() && start && end && end >= start);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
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

  return (
    <main className="center-page">
      <span className="deco" style={{ width: 90, height: 170, left: -20, top: 80, background: "#6c5ce7", transform: "rotate(-14deg)" }} />
      <span className="deco" style={{ width: 70, height: 100, right: 60, top: 50, background: "#1a7cf0", transform: "rotate(-6deg)" }} />
      <span className="deco" style={{ width: 90, height: 170, right: -20, bottom: 40, background: "#22d3e6", transform: "rotate(12deg)" }} />
      <div className="panel join-card">
        <Logo />
        <div>
          <div className="kicker">Planning poker</div>
          <h1>Nova sala de planning</h1>
          <p className="muted" style={{ margin: "8px 0 0" }}>Você será a host (PO): configura a sala, chama o time pelo link e conduz a votação.</p>
        </div>
        <form onSubmit={create} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <label className="field">
            <span>Nome da sala <em>*</em></span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="ex.: Planning do time" required autoFocus />
          </label>
          <div className="home-grid">
            <label className="field">
              <span>Sprint nº <em>*</em></span>
              <input className="input" value={num} onChange={(e) => setNum(e.target.value)} placeholder="ex.: 09" maxLength={12} required />
            </label>
            <label className="field">
              <span>Início <em>*</em></span>
              <input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
            </label>
            <label className="field">
              <span>Fim <em>*</em></span>
              <input className="input" type="date" value={end} onChange={(e) => setEnd(e.target.value)} min={start || undefined} required />
            </label>
          </div>
          {err && <p style={{ color: "var(--danger)", margin: 0 }}>{err}</p>}
          {start && end && end < start && <p style={{ color: "var(--danger)", margin: 0 }}>O fim da sprint vem antes do início.</p>}
          <button className="btn btn-primary btn-lg" disabled={busy || !ready}>
            {busy ? "Criando…" : "Criar sala e gerar link"}
          </button>
        </form>
      </div>
    </main>
  );
}
