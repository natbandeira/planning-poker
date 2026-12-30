"use client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useCallback, useEffect, useState } from "react";
import { CARD_BACKS, COLORS, avatarRects } from "@/lib/constants";

export function Svg({ d, size = 20, stroke = 2 }: { d: string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export const I = {
  menu: "M4 6h16M4 12h16M4 18h16",
  right: "M9 6l6 6-6 6",
  left: "M15 6l-6 6 6 6",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  plus: "M12 5v14M5 12h14",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  ext: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  cal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  dice: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  download: "M12 4v12M7 11l5 5 5-5M4 20h16",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  x: "M6 6l12 12M18 6 6 18",
  tools: "M14 6l4 4M4 20l6-6M14.5 3.5a4 4 0 0 0 6 6L18 12l-6-6z",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11",
  check: "M5 12l5 5L20 7",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3",
  play: "M7 4l13 8-13 8z",
  doc: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7",
  jira: "M12 3l9 9-9 9-9-9zM12 8.5 15.5 12 12 15.5 8.5 12z",
  flagEnd: "M5 21V4M5 4h13l-3 4 3 4H5",
};

export function Avatar({ icon, color, size = 36, radius }: { icon: number; color: number | null; size?: number; radius?: number }) {
  const px = Math.round(size * 0.78);
  return (
    <span className="avatar" style={{ width: size, height: size, borderRadius: radius ?? Math.round(size * 0.28), background: color === null ? "#232b45" : COLORS[color % COLORS.length][1], borderWidth: size < 24 ? 1.5 : 2 }}>
      <svg width={px} height={px} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
        {avatarRects(icon).map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
        ))}
      </svg>
    </span>
  );
}

export function CardBackFace({ back, width = 66, height = 90, style }: { back: number; width?: number; height?: number; style?: React.CSSProperties }) {
  const b = CARD_BACKS[((back % CARD_BACKS.length) + CARD_BACKS.length) % CARD_BACKS.length];
  const icon = Math.round(Math.min(width, height) * 0.42);
  return (
    <span className="cardback" style={{ width, height, background: b.bg, color: b.fg, ...style }} aria-hidden="true">
      {b.icon && <Svg d={b.icon} size={icon} stroke={2.2} />}
      {b.text && <b style={{ fontSize: Math.round(icon * 0.7) }}>{b.text}</b>}
    </span>
  );
}

/** Copiar com aviso no próprio botão (sem toast). */
export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback((text: string, id = "default") => {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(id);
        setTimeout(() => setCopied((c) => (c === id ? null : c)), 1800);
      },
      () => window.prompt("Copie o link:", text),
    );
  }, []);
  return { copied, copy };
}

export function Logo() {
  return (
    <span className="logo">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <rect x="3" y="5" width="15" height="20" rx="3" fill="#6453D1" transform="rotate(-10 10 15)" />
        <rect x="10" y="3" width="15" height="20" rx="3" fill="#1ACBDC" transform="rotate(8 17 13)" />
      </svg>
      zingpoker
    </span>
  );
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{ a: ({ node, ...p }) => <a {...p} target="_blank" rel="noreferrer" /> }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

export function Modal({ title, onClose, wide, narrow, children, badge }: { title: string; onClose: () => void; wide?: boolean; narrow?: boolean; children: React.ReactNode; badge?: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={"modal panel" + (wide ? " wide" : narrow ? " narrow" : "")} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          {badge}
          <button className="btn icon-btn" onClick={onClose} aria-label="Fechar">
            <Svg d={I.x} size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Confirm({
  title,
  text,
  confirm,
  danger,
  onConfirm,
  onClose,
}: {
  title: string;
  text: React.ReactNode;
  confirm: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose} narrow>
      <p className="muted" style={{ margin: 0 }}>{text}</p>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn" onClick={onClose} autoFocus>Cancelar</button>
        <button
          className={"btn " + (danger ? "btn-danger" : "btn-primary")}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirm}
        </button>
      </div>
    </Modal>
  );
}

/** Só para erros; ações que dão certo aparecem na própria tela. */
export function Toast({ msg, onDone }: { msg: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 6000);
    return () => clearTimeout(t);
  }, [msg, onDone]);
  return (
    <div className="toast" role="alert">
      {msg}
    </div>
  );
}
