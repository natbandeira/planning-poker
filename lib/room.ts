import { getStore, roomKey, ROOM_TTL_SECONDS } from "./store";
import type { Card, Participant, Phase, RoomMeta, RoomState, RoomView, Sprint } from "./types";
import { newId, sha256 } from "./util";
import { integrationsEnabled } from "./integrations";
import { HttpError } from "./errors";

/** Quem não dá sinal há mais que isso some da mesa. */
export const ACTIVE_MS = 90_000;

export interface Room {
  meta: RoomMeta;
  state: RoomState;
  cards: Card[];
  participants: Participant[];
  votes: Record<string, Record<string, number>>;
}

export { HttpError };

function parse<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function loadRoom(id: string): Promise<Room> {
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) throw new HttpError(404, "Sala não encontrada");
  const h = await getStore().hgetall(roomKey(id));
  if (!h || !h.meta) throw new HttpError(404, "Sala não encontrada");
  const participants: Participant[] = [];
  const votes: Record<string, Record<string, number>> = {};
  for (const [field, value] of Object.entries(h)) {
    if (field.startsWith("p:")) {
      const p = parse<Participant | null>(value, null);
      if (p) participants.push(p);
    } else if (field.startsWith("v:")) {
      const [, cardId, pid] = field.split(":");
      const n = Number(value);
      if (cardId && pid && Number.isFinite(n)) (votes[cardId] ||= {})[pid] = n;
    }
  }
  return {
    meta: parse<RoomMeta>(h.meta, null as unknown as RoomMeta),
    state: { phase: "discuss", currentCardId: null, started: false, finished: false, ...parse<Partial<RoomState>>(h.state, {}) },
    cards: parse<Card[]>(h.cards, []),
    participants,
    votes,
  };
}

export function isHost(room: Room, hostKey: string | null | undefined): boolean {
  return !!hostKey && sha256(hostKey) === room.meta.hostKeyHash;
}

export function requireHost(room: Room, hostKey: string | null | undefined) {
  if (!isHost(room, hostKey)) throw new HttpError(403, "Só a host (PO) pode fazer isso");
}

export function toView(room: Room, pid: string | null, hostKey: string | null): RoomView {
  const now = Date.now();
  const { phase, currentCardId, started, finished } = room.state;
  const votes: RoomView["votes"] = {};
  for (const [cardId, byPid] of Object.entries(room.votes)) {
    const hidden = cardId === currentCardId && phase !== "reveal";
    votes[cardId] = {};
    for (const [p, v] of Object.entries(byPid)) votes[cardId][p] = hidden ? null : v;
  }
  const myVote = pid && currentCardId ? room.votes[currentCardId]?.[pid] ?? null : null;
  return {
    id: room.meta.id,
    name: room.meta.name,
    sprint: room.meta.sprint,
    phase,
    currentCardId,
    started,
    finished,
    cards: room.cards,
    participants: room.participants
      .map((p) => ({ ...p, active: now - p.lastSeen < ACTIVE_MS }))
      .sort((a, b) => a.nick.localeCompare(b.nick, "pt-BR")),
    votes,
    myVote,
    isHost: isHost(room, hostKey),
    integrations: integrationsEnabled(),
    storage: getStore().kind,
    now,
  };
}

/* ---------------- escrita ---------------- */

async function touch(id: string) {
  await getStore().expire(roomKey(id), ROOM_TTL_SECONDS);
}

export async function createRoom(input: { name?: string; sprint?: Partial<Sprint> }) {
  const id = newId(6);
  const hostKey = newId(24);
  const meta: RoomMeta = {
    id,
    name: (input.name || "Planning do time").slice(0, 80),
    sprint: {
      number: String(input.sprint?.number ?? "").slice(0, 12),
      start: String(input.sprint?.start ?? "").slice(0, 20),
      end: String(input.sprint?.end ?? "").slice(0, 20),
    },
    createdAt: Date.now(),
    hostKeyHash: sha256(hostKey),
  };
  const state: RoomState = { phase: "discuss", currentCardId: null, started: false, finished: false };
  await getStore().hset(roomKey(id), {
    meta: JSON.stringify(meta),
    state: JSON.stringify(state),
    cards: "[]",
  });
  await touch(id);
  return { id, hostKey };
}

export async function upsertParticipant(room: Room, p: Omit<Participant, "lastSeen">) {
  const nick = p.nick.trim().slice(0, 16);
  if (!nick) throw new HttpError(400, "Escolha um nick");
  const value: Participant = {
    id: p.id,
    nick,
    icon: Math.max(0, Math.min(63, Math.floor(p.icon) || 0)),
    color: Math.max(0, Math.min(15, Math.floor(p.color) || 0)),
    observer: !!p.observer,
    back: Math.max(0, Math.min(31, Math.floor(p.back) || 0)),
    lastSeen: Date.now(),
  };
  await getStore().hset(roomKey(room.meta.id), { [`p:${p.id}`]: JSON.stringify(value) });
  await touch(room.meta.id);
  return value;
}

export async function heartbeat(room: Room, pid: string) {
  const me = room.participants.find((p) => p.id === pid);
  if (!me) throw new HttpError(404, "Entre na sala de novo");
  me.lastSeen = Date.now();
  await getStore().hset(roomKey(room.meta.id), { [`p:${pid}`]: JSON.stringify(me) });
}

/** Quem sai continua guardado (o nick aparece nos votos antigos), só deixa de estar ativo. */
async function deactivate(room: Room, pid: string) {
  const p = room.participants.find((x) => x.id === pid);
  if (!p) return;
  p.lastSeen = 0;
  await getStore().hset(roomKey(room.meta.id), { [`p:${pid}`]: JSON.stringify(p) });
  // um voto em aberto de quem saiu não conta mais
  const cardId = room.state.currentCardId;
  if (cardId && room.state.phase !== "reveal") await getStore().hdel(roomKey(room.meta.id), `v:${cardId}:${pid}`);
}

export async function leave(room: Room, pid: string) {
  await deactivate(room, pid);
}

export async function castVote(room: Room, pid: string, value: number | null, expectedCardId?: string) {
  const me = room.participants.find((p) => p.id === pid);
  if (!me) throw new HttpError(403, "Entre na sala antes de votar");
  if (me.observer) throw new HttpError(403, "Quem só observa não vota");
  const cardId = room.state.currentCardId;
  if (!room.state.started || room.state.finished) throw new HttpError(409, "A planning não está rolando");
  if (!cardId) throw new HttpError(409, "Nenhum card em votação");
  if (expectedCardId && expectedCardId !== cardId) throw new HttpError(409, "O card mudou, escolha de novo");
  if (room.state.phase !== "vote") throw new HttpError(409, "A votação não está aberta");
  const field = `v:${cardId}:${pid}`;
  if (value === null) {
    await getStore().hdel(roomKey(room.meta.id), field);
    return;
  }
  if (!(value >= 0 && value <= 999) || Math.round(value * 2) !== value * 2) {
    throw new HttpError(400, "Use um número entre 0 e 999 (aceita ,5)");
  }
  await getStore().hset(roomKey(room.meta.id), { [field]: String(value) });
}

async function saveState(room: Room) {
  await getStore().hset(roomKey(room.meta.id), { state: JSON.stringify(room.state) });
  await touch(room.meta.id);
}
async function saveCards(room: Room) {
  await getStore().hset(roomKey(room.meta.id), { cards: JSON.stringify(room.cards) });
  await touch(room.meta.id);
}
async function saveMeta(room: Room) {
  await getStore().hset(roomKey(room.meta.id), { meta: JSON.stringify(room.meta) });
}

export function makeCard(input: Partial<Card>): Card {
  return {
    id: newId(5),
    key: String(input.key || "").slice(0, 24),
    title: String(input.title || "Sem título").slice(0, 300),
    tags: (input.tags || []).map((t) => String(t).slice(0, 30)).slice(0, 6),
    description: String(input.description || "").slice(0, 20000),
    url: input.url ? String(input.url).slice(0, 500) : undefined,
    notes: [],
    final: null,
  };
}

function findCard(room: Room, cardId: unknown): Card {
  const c = room.cards.find((x) => x.id === cardId);
  if (!c) throw new HttpError(404, "Card não encontrado");
  return c;
}

export type HostAction =
  | { type: "setPhase"; phase: Phase; cardId?: string }
  | { type: "selectCard"; cardId: string }
  | { type: "nextCard" }
  | { type: "addCards"; cards: Partial<Card>[]; replace?: boolean }
  | { type: "removeCard"; cardId: string }
  | { type: "moveCard"; cardId: string; dir: -1 | 1 }
  | { type: "updateCard"; cardId: string; patch: Partial<Pick<Card, "key" | "title" | "tags" | "description" | "url">> }
  | { type: "setFinal"; cardId: string; value: number | null }
  | { type: "addNote"; cardId: string; text: string }
  | { type: "removeNote"; cardId: string; noteId: string }
  | { type: "resetVotes"; cardId: string }
  | { type: "updateRoom"; name?: string; sprint?: Partial<Sprint> }
  | { type: "kick"; pid: string }
  | { type: "start" }
  | { type: "finish" }
  | { type: "reopen" };

export async function applyHostAction(room: Room, a: HostAction) {
  const store = getStore();
  const key = roomKey(room.meta.id);
  switch (a.type) {
    case "setPhase": {
      if (!["discuss", "vote", "reveal"].includes(a.phase)) throw new HttpError(400, "Fase inválida");
      if (!room.state.currentCardId && a.phase !== "discuss") throw new HttpError(409, "Escolha um card antes");
      if (a.cardId && a.cardId !== room.state.currentCardId) throw new HttpError(409, "O card mudou, tente de novo");
      room.state.phase = a.phase;
      return saveState(room);
    }
    case "selectCard": {
      findCard(room, a.cardId);
      room.state = { ...room.state, currentCardId: a.cardId, phase: "discuss" };
      return saveState(room);
    }
    case "nextCard": {
      const idx = room.cards.findIndex((c) => c.id === room.state.currentCardId);
      const after = room.cards.slice(idx + 1).find((c) => c.final === null);
      const next = after || room.cards.find((c) => c.final === null && c.id !== room.state.currentCardId);
      room.state = { ...room.state, currentCardId: next ? next.id : room.state.currentCardId, phase: "discuss" };
      return saveState(room);
    }
    case "addCards": {
      if (!Array.isArray(a.cards)) throw new HttpError(400, "Nada para importar");
      const incoming = a.cards.slice(0, 200).map(makeCard);
      if (a.replace) {
        room.cards = incoming;
        room.state = { ...room.state, currentCardId: incoming[0]?.id ?? null, phase: "discuss" };
        await saveState(room);
      } else {
        // não duplica a mesma chave: atualiza o card existente
        for (const c of incoming) {
          const same = c.key ? room.cards.find((x) => x.key && x.key === c.key) : undefined;
          if (same) Object.assign(same, { title: c.title, tags: c.tags, description: c.description, url: c.url ?? same.url });
          else room.cards.push(c);
        }
        if (!room.state.currentCardId && room.cards[0]) {
          room.state.currentCardId = room.cards[0].id;
          await saveState(room);
        }
      }
      return saveCards(room);
    }
    case "removeCard": {
      findCard(room, a.cardId);
      room.cards = room.cards.filter((c) => c.id !== a.cardId);
      const voteFields = Object.keys(room.votes[a.cardId] || {}).map((pid) => `v:${a.cardId}:${pid}`);
      await store.hdel(key, ...voteFields);
      if (room.state.currentCardId === a.cardId) {
        room.state = { ...room.state, currentCardId: room.cards.find((c) => c.final === null)?.id ?? room.cards[0]?.id ?? null, phase: "discuss" };
        await saveState(room);
      }
      return saveCards(room);
    }
    case "moveCard": {
      const i = room.cards.findIndex((c) => c.id === a.cardId);
      const j = i + (a.dir === -1 ? -1 : 1);
      if (i < 0 || j < 0 || j >= room.cards.length) return;
      [room.cards[i], room.cards[j]] = [room.cards[j], room.cards[i]];
      return saveCards(room);
    }
    case "updateCard": {
      const c = findCard(room, a.cardId);
      const p = a.patch || {};
      if (p.key !== undefined) c.key = String(p.key).slice(0, 24);
      if (p.title !== undefined) c.title = String(p.title).slice(0, 300) || c.title;
      if (p.tags !== undefined) c.tags = (p.tags || []).map((t) => String(t).slice(0, 30)).slice(0, 6);
      if (p.description !== undefined) c.description = String(p.description).slice(0, 20000);
      if (p.url !== undefined) c.url = p.url ? String(p.url).slice(0, 500) : undefined;
      return saveCards(room);
    }
    case "setFinal": {
      const c = findCard(room, a.cardId);
      if (a.value !== null && !(typeof a.value === "number" && a.value >= 0 && a.value <= 999)) {
        throw new HttpError(400, "Nota inválida");
      }
      c.final = a.value;
      c.closedAt = a.value === null ? undefined : Date.now();
      return saveCards(room);
    }
    case "addNote": {
      const c = findCard(room, a.cardId);
      const text = String(a.text || "").trim().slice(0, 500);
      if (!text) throw new HttpError(400, "Anotação vazia");
      c.notes.push({ id: newId(4), text });
      return saveCards(room);
    }
    case "removeNote": {
      const c = findCard(room, a.cardId);
      c.notes = c.notes.filter((n) => n.id !== a.noteId);
      return saveCards(room);
    }
    case "resetVotes": {
      findCard(room, a.cardId);
      const fields = Object.keys(room.votes[a.cardId] || {}).map((pid) => `v:${a.cardId}:${pid}`);
      await store.hdel(key, ...fields);
      if (room.state.currentCardId === a.cardId) {
        room.state.phase = "vote";
        await saveState(room);
      }
      return;
    }
    case "updateRoom": {
      if (a.name !== undefined) room.meta.name = String(a.name).slice(0, 80) || room.meta.name;
      if (a.sprint) {
        room.meta.sprint = {
          number: String(a.sprint.number ?? room.meta.sprint.number).slice(0, 12),
          start: String(a.sprint.start ?? room.meta.sprint.start).slice(0, 20),
          end: String(a.sprint.end ?? room.meta.sprint.end).slice(0, 20),
        };
      }
      return saveMeta(room);
    }
    case "start": {
      room.state.started = true;
      room.state.finished = false;
      if (!room.state.currentCardId) room.state.currentCardId = room.cards.find((c) => c.final === null)?.id ?? room.cards[0]?.id ?? null;
      return saveState(room);
    }
    case "finish": {
      room.state.finished = true;
      room.state.phase = "discuss";
      return saveState(room);
    }
    case "reopen": {
      room.state.finished = false;
      room.state.started = true;
      return saveState(room);
    }
    case "kick": {
      return deactivate(room, a.pid);
    }
    default:
      throw new HttpError(400, "Ação desconhecida");
  }
}
