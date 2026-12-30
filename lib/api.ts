import { NextResponse } from "next/server";
import { HttpError } from "./errors";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Erro inesperado no servidor" }, 500);
    }
  };
}

export async function body<T = any>(req: Request): Promise<T> {
  const text = await req.text();
  if (text.length > 512_000) throw new HttpError(413, "Conteúdo grande demais");
  try {
    return (text ? JSON.parse(text) : {}) as T;
  } catch {
    throw new HttpError(400, "JSON inválido");
  }
}

export const hostKeyOf = (req: Request) => req.headers.get("x-host-key");

export type Ctx = { params: Promise<{ id: string }> };
