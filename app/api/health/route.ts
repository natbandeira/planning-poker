import { json } from "@/lib/api";
import { getStore, redisEnv } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Diagnóstico: diz se o banco foi achado e quais variáveis parecidas existem (só os nomes, nunca os valores). */
export async function GET() {
  const found = redisEnv();
  const store = getStore();
  let ok = false;
  let error: string | undefined;
  try {
    await store.hset("zp:health", { at: String(Date.now()) });
    ok = !!(await store.hget("zp:health", "at"));
  } catch (e) {
    error = e instanceof Error ? e.message.slice(0, 200) : "erro";
  }
  return json({
    storage: store.kind,
    working: ok,
    error,
    usingVariable: found?.urlVar ?? null,
    similarVariables: Object.keys(process.env).filter((n) => /KV|REDIS|UPSTASH/i.test(n)).sort(),
  });
}
