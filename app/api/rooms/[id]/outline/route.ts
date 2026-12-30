import { body, Ctx, handle, hostKeyOf, json } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { outlineConfig, outlineImport, outlinePublish } from "@/lib/integrations";
import { exportMarkdown } from "@/lib/markdown";
import { applyHostAction, loadRoom, requireHost } from "@/lib/room";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const b = await body(req);
  const room = await loadRoom(id);
  requireHost(room, hostKeyOf(req));
  if (!outlineConfig()) throw new HttpError(501, "Outline não configurado no servidor");

  if (b.op === "import") {
    if (!b.doc) throw new HttpError(400, "Cole o link do documento");
    const { title, cards } = await outlineImport(String(b.doc));
    if (!cards.length) throw new HttpError(422, `Nenhum título ## encontrado em "${title}"`);
    await applyHostAction(room, { type: "addCards", cards, replace: !!b.replace });
    return json({ imported: cards.length, title });
  }

  if (b.op === "publish") {
    const opt = b.options || {};
    const text = exportMarkdown(room.meta, room.cards, room.votes, room.participants, {
      includeVotes: opt.includeVotes !== false,
      includeUnestimated: !!opt.includeUnestimated,
      includeDescription: !!opt.includeDescription,
    });
    // a primeira linha (# título) vira o título do documento no Outline
    const [first, ...rest] = text.split("\n");
    const title = first.replace(/^#\s*/, "").replace(/ · \d{2}\/\d{2}\/\d{4}$/, "");
    const res = await outlinePublish(title, rest.join("\n").trim());
    return json(res);
  }

  throw new HttpError(400, "Operação desconhecida");
});
