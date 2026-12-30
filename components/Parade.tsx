"use client";
import { useEffect, useState } from "react";
import type { RoomView } from "@/lib/types";
import { fmt } from "@/lib/format";
import { Avatar } from "./ui";

const STEP = 0.35; // segundos entre um avatar e o próximo
const CROSS = 3.6; // tempo pra atravessar a tela

/** Desfile dos avatares pulando e um GG no final. Aparece uma vez por sala neste navegador. */
export function Parade({ view }: { view: RoomView }) {
  const [show, setShow] = useState(false);
  const people = view.participants.filter((p) => p.active || p.lastSeen > 0).slice(0, 14);
  const total = view.cards.reduce((n, c) => n + (c.final ?? 0), 0);
  const ggAt = Math.max(1.2, CROSS * 0.6 + people.length * STEP);
  const endAt = ggAt + 2.6;

  useEffect(() => {
    const key = `zp:gg:${view.id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    setShow(true);
    const t = setTimeout(() => setShow(false), (endAt + 0.7) * 1000);
    return () => clearTimeout(t);
  }, [view.id, endAt]);

  if (!show) return null;
  return (
    <div className="parade" style={{ animationDelay: `${endAt}s` }} onClick={() => setShow(false)} role="status" aria-label={`GG! Sprint fechada com ${fmt(total)} pontos`}>
      {people.map((p, i) => (
        <span key={p.id} className="marcher" style={{ animationDelay: `${i * STEP}s`, animationDuration: `${CROSS}s`, bottom: `${30 + (i % 3) * 5}%` }}>
          <span className="hop" style={{ animationDelay: `${(i % 4) * 0.1}s` }}>
            <Avatar icon={p.icon} color={p.color} size={72} radius={16} />
          </span>
          <span className="marcher-name">{p.nick}</span>
        </span>
      ))}
      <div className="gg" style={{ animationDelay: `${ggAt}s` }}>
        <b>GG</b>
        <span>
          Sprint {view.sprint.number} · {fmt(total)} pts
        </span>
      </div>
    </div>
  );
}
