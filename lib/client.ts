"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomView } from "./types";

/* ---------------- perfil e chaves no navegador ---------------- */

export interface Profile {
  nick: string;
  icon: number;
  color: number;
  back: number;
}

const ls = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  del(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};

function randomId(n = 12) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[b % 62]).join("");
}

export function getPid(): string {
  let pid = ls.get("zp:pid");
  if (!pid) ls.set("zp:pid", (pid = randomId(16)));
  return pid;
}

export function getProfile(): Profile | null {
  try {
    const p = JSON.parse(ls.get("zp:profile") || "null");
    return p && typeof p.nick === "string" ? { back: 0, ...p } : null;
  } catch {
    return null;
  }
}
export const saveProfile = (p: Profile) => ls.set("zp:profile", JSON.stringify(p));

export const getHostKey = (room: string) => ls.get(`zp:host:${room}`);
export const saveHostKey = (room: string, key: string) => ls.set(`zp:host:${room}`, key);

export const getJoined = (room: string): { observer: boolean } | null => {
  try {
    return JSON.parse(ls.get(`zp:joined:${room}`) || "null");
  } catch {
    return null;
  }
};
export const saveJoined = (room: string, observer: boolean) => ls.set(`zp:joined:${room}`, JSON.stringify({ observer }));
export const clearJoined = (room: string) => ls.del(`zp:joined:${room}`);

export const getPref = (k: string) => ls.get(`zp:pref:${k}`);
export const setPref = (k: string, v: string) => ls.set(`zp:pref:${k}`, v);

/* ---------------- chamadas à API ---------------- */

export async function api<T = any>(path: string, init: { method?: string; body?: unknown; hostKey?: string | null } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method || (init.body ? "POST" : "GET"),
    headers: {
      "Content-Type": "application/json",
      ...(init.hostKey ? { "x-host-key": init.hostKey } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data as T;
}

/* ---------------- sala ao vivo ---------------- */

const POLL_MS = 1500;
const POLL_HIDDEN_MS = 15000;

/**
 * Consulta a sala a cada 1,5 s (15 s com a aba em segundo plano).
 * As ações devolvem a sala atualizada e entram na tela na hora.
 */
export function useRoom(roomId: string, pid: string | null, hostKey: string | null) {
  const [view, setView] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0); // descarta respostas que chegam fora de ordem
  const applied = useRef(0);

  const accept = useCallback((n: number, v: RoomView) => {
    if (n < applied.current) return;
    applied.current = n;
    setView(v);
    setError(null);
  }, []);

  const refresh = useCallback(async () => {
    const n = ++seq.current;
    try {
      const v = await api<RoomView>(`/api/rooms/${roomId}${pid ? `?pid=${pid}` : ""}`, { hostKey });
      accept(n, v);
    } catch (e) {
      if (n >= applied.current) setError(e instanceof Error ? e.message : "Sem conexão");
    }
  }, [roomId, pid, hostKey, accept]);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await refresh();
      if (!alive) return;
      timer = setTimeout(loop, document.hidden ? POLL_HIDDEN_MS : POLL_MS);
    };
    loop();
    const onVis = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        loop();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh]);

  /** Envia uma ação e já mostra a sala que o servidor devolveu. As ações vão em fila, uma de cada vez. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const act = useCallback(
    (payload: Record<string, unknown>) => {
      const run = async () => {
        const n = ++seq.current;
        const v = await api<RoomView>(`/api/rooms/${roomId}`, { body: { pid, ...payload }, hostKey });
        accept(n, v);
        return v;
      };
      const p = queue.current.then(run, run);
      queue.current = p.catch(() => {});
      return p;
    },
    [roomId, pid, hostKey, accept],
  );

  const host = useCallback((op: Record<string, unknown>) => act({ action: "host", op }), [act]);

  return { view, error, refresh, act, host };
}
