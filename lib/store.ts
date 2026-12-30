import { Redis } from "@upstash/redis";

/**
 * Cada sala é um único HASH no Redis. Uma leitura da sala inteira custa um comando (HGETALL),
 * o que mantém o uso dentro do plano grátis da Upstash mesmo com polling.
 * Campos:
 *   meta            JSON RoomMeta
 *   state           JSON RoomState (só a host escreve)
 *   cards           JSON Card[]   (só a host escreve)
 *   p:<pid>         JSON Participant
 *   v:<cardId>:<pid> número (voto)
 */
export interface HashStore {
  kind: "redis" | "memory";
  hgetall(key: string): Promise<Record<string, string> | null>;
  hget(key: string, field: string): Promise<string | null>;
  hset(key: string, values: Record<string, string>): Promise<void>;
  hdel(key: string, ...fields: string[]): Promise<void>;
  expire(key: string, seconds: number): Promise<void>;
}

const TTL_DAYS = 120;
export const ROOM_TTL_SECONDS = TTL_DAYS * 24 * 60 * 60;

function redisFromEnv(): Redis | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  // automaticDeserialization desligada: guardamos strings e fazemos JSON.parse nós mesmos.
  return new Redis({ url, token, automaticDeserialization: false });
}

class RedisStore implements HashStore {
  kind = "redis" as const;
  constructor(private r: Redis) {}
  async hgetall(key: string) {
    const res = (await this.r.hgetall(key)) as Record<string, unknown> | null;
    if (!res) return null;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(res)) out[k] = typeof v === "string" ? v : JSON.stringify(v);
    return out;
  }
  async hget(key: string, field: string) {
    const v = (await this.r.hget(key, field)) as unknown;
    if (v === null || v === undefined) return null;
    return typeof v === "string" ? v : JSON.stringify(v);
  }
  async hset(key: string, values: Record<string, string>) {
    await this.r.hset(key, values);
  }
  async hdel(key: string, ...fields: string[]) {
    if (fields.length) await this.r.hdel(key, ...fields);
  }
  async expire(key: string, seconds: number) {
    await this.r.expire(key, seconds);
  }
}

/** Só para desenvolvimento local: some quando o servidor reinicia e não é compartilhado entre instâncias. */
class MemoryStore implements HashStore {
  kind = "memory" as const;
  private data = new Map<string, Map<string, string>>();
  async hgetall(key: string) {
    const m = this.data.get(key);
    return m ? Object.fromEntries(m) : null;
  }
  async hget(key: string, field: string) {
    return this.data.get(key)?.get(field) ?? null;
  }
  async hset(key: string, values: Record<string, string>) {
    let m = this.data.get(key);
    if (!m) this.data.set(key, (m = new Map()));
    for (const [k, v] of Object.entries(values)) m.set(k, v);
  }
  async hdel(key: string, ...fields: string[]) {
    const m = this.data.get(key);
    if (m) for (const f of fields) m.delete(f);
  }
  async expire() {}
}

const g = globalThis as unknown as { __zingStore?: HashStore };

export function getStore(): HashStore {
  if (!g.__zingStore) {
    const r = redisFromEnv();
    g.__zingStore = r ? new RedisStore(r) : new MemoryStore();
  }
  return g.__zingStore;
}

export const roomKey = (id: string) => `zp:room:${id}`;
