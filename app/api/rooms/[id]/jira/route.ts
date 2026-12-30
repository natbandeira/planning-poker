import { body, Ctx, handle, hostKeyOf, json } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { jiraConfig, jiraSearch, jiraSetPoints } from "@/lib/integrations";
import { applyHostAction, loadRoom, requireHost } from "@/lib/room";

export const dynamic = "force-dynamic";

const JIRA_KEY = /^[A-Z][A-Z0-9]+-\d+$/;

export const GET = handle(async () => {
  return json({ enabled: !!jiraConfig(), defaultJql: process.env.JIRA_DEFAULT_JQL || "project = PLA AND sprint in openSprints()" });
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const b = await body(req);
  const room = await loadRoom(id);
  requireHost(room, hostKeyOf(req));
  if (!jiraConfig()) throw new HttpError(501, "Jira não configurado no servidor");

  if (b.op === "pull") {
    const issues = await jiraSearch(String(b.jql || ""));
    await applyHostAction(room, { type: "addCards", cards: issues, replace: !!b.replace });
    return json({ imported: issues.length });
  }

  if (b.op === "push") {
    const targets = room.cards.filter((c) => c.final !== null && JIRA_KEY.test(c.key));
    const results: { key: string; ok: boolean; error?: string }[] = [];
    for (const c of targets) {
      try {
        await jiraSetPoints(c.key, c.final as number);
        results.push({ key: c.key, ok: true });
      } catch (e) {
        results.push({ key: c.key, ok: false, error: e instanceof Error ? e.message : "erro" });
      }
    }
    return json({ results });
  }

  throw new HttpError(400, "Operação desconhecida");
});
