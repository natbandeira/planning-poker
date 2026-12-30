import { body, Ctx, handle, hostKeyOf, json } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { applyHostAction, castVote, heartbeat, leave, loadRoom, requireHost, toView, upsertParticipant } from "@/lib/room";
import { parseNumber } from "@/lib/util";

export const dynamic = "force-dynamic";

const HEARTBEAT_MS = 20_000;

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const pid = new URL(req.url).searchParams.get("pid");
  const room = await loadRoom(id);
  // marca presença sem gastar uma escrita a cada consulta; quem saiu ou foi removido (lastSeen 0) não volta sozinho
  const me = pid ? room.participants.find((p) => p.id === pid) : undefined;
  if (me && me.lastSeen > 0 && Date.now() - me.lastSeen > HEARTBEAT_MS) await heartbeat(room, me.id);
  return json(toView(room, pid, hostKeyOf(req)));
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const b = await body(req);
  const room = await loadRoom(id);
  const pid = typeof b.pid === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(b.pid) ? b.pid : null;
  const hostKey = hostKeyOf(req);

  switch (b.action) {
    case "join": {
      if (!pid) throw new HttpError(400, "Identificador inválido");
      const p = await upsertParticipant(room, { id: pid, nick: String(b.nick || ""), icon: Number(b.icon), color: Number(b.color), observer: !!b.observer, back: Number(b.back) });
      const i = room.participants.findIndex((x) => x.id === pid);
      if (i >= 0) room.participants[i] = p;
      else room.participants.push(p);
      break;
    }
    case "vote": {
      if (!pid) throw new HttpError(400, "Identificador inválido");
      const value = b.value === null ? null : parseNumber(b.value);
      if (b.value !== null && value === null) throw new HttpError(400, "Voto inválido");
      await castVote(room, pid, value, typeof b.cardId === "string" ? b.cardId : undefined);
      break;
    }
    case "leave": {
      if (pid) await leave(room, pid);
      break;
    }
    case "host": {
      requireHost(room, hostKey);
      await applyHostAction(room, b.op);
      break;
    }
    default:
      throw new HttpError(400, "Ação desconhecida");
  }
  // devolve a sala já atualizada, para a tela não esperar a próxima consulta
  return json(toView(await loadRoom(id), pid, hostKey));
});
