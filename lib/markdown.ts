// Import e export de cards em markdown. Sem dependências do Node: roda no navegador e no servidor.
import type { Card, Participant, Sprint } from "./types";
import { fmt, stats } from "./format";

export interface ParsedCard {
  key: string;
  title: string;
  tags: string[];
  description: string;
  url?: string;
}

function splitTags(raw: string) {
  let title = raw.trim();
  const tags: string[] = [];
  let m: RegExpMatchArray | null;
  while ((m = title.match(/^\[([^\]]{1,40})\]\s*/))) {
    tags.push(m[1].trim());
    title = title.slice(m[0].length);
  }
  return { tags, title: title.trim() };
}

const KEY_BRACKET = /^\[([A-Za-z][A-Za-z0-9]*-?\d+)\]\s*/;
const KEY_PLAIN = /^([A-Za-z][A-Za-z0-9]*-\d+|[A-Za-z]\d{1,4})(?=[\s:–—\-\[]|$)[\s:–—-]*/;

/** "[T07][BACK] Título" / "PLA-3782 [Trilhas] Título" / "Título" */
export function parseHeading(raw: string): Omit<ParsedCard, "description"> {
  let s = raw.trim().replace(/\*\*/g, "");
  let url: string | undefined;
  // [texto](link) no título: guarda o link e mantém só o texto
  s = s.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, (_, text, href) => {
    url ||= href;
    return text;
  });
  let key = "";
  const b = s.match(KEY_BRACKET);
  if (b) {
    key = b[1].toUpperCase();
    s = s.slice(b[0].length);
  } else {
    const p = s.match(KEY_PLAIN);
    if (p) {
      key = p[1].toUpperCase();
      s = s.slice(p[0].length);
    }
  }
  const { tags, title } = splitTags(s);
  return { key, title: title || key || "Sem título", tags, url };
}

/**
 * Cada título de nível 2 (##) vira um card; o texto até o próximo título vira a descrição.
 * Se o documento não tiver ##, usa ### ou #.
 */
export function parseCardsMarkdown(md: string): ParsedCard[] {
  const text = md.replace(/\r\n?/g, "\n");
  const lines = text.split("\n");
  const levelOf = (n: number) => new RegExp(`^${"#".repeat(n)}\\s+(.+?)\\s*#*\\s*$`);
  let level = [2, 3, 1].find((n) => lines.some((l) => levelOf(n).test(l))) ?? 0;
  if (!level) return [];
  const re = levelOf(level);
  const cards: ParsedCard[] = [];
  let cur: { head: string; body: string[] } | null = null;
  let inFence = false;
  const flush = () => {
    if (!cur) return;
    const h = parseHeading(cur.head);
    // tira o nível de título extra para que ### vire ## dentro do card, etc.
    const body = cur.body.join("\n").trim();
    cards.push({ ...h, description: body });
  };
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    const m = !inFence && line.match(re);
    if (m) {
      flush();
      cur = { head: m[1], body: [] };
    } else if (cur) {
      // um título de nível acima encerra o card (ex.: # Sprint 09 depois dos ##)
      if (!inFence && level > 1 && new RegExp(`^#{1,${level - 1}}\\s`).test(line)) {
        flush();
        cur = null;
      } else cur.body.push(line);
    }
  }
  flush();
  return cards;
}

export interface ExportOptions {
  includeVotes: boolean;
  includeUnestimated: boolean;
  includeDescription: boolean;
}

export function exportMarkdown(
  room: { name: string; sprint: Sprint },
  cards: Card[],
  votes: Record<string, Record<string, number | null>>,
  people: Pick<Participant, "id" | "nick">[],
  opt: ExportOptions,
  date = new Date(),
): string {
  const nick = new Map(people.map((p) => [p.id, p.nick]));
  const d = date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const sprint = room.sprint.number ? ` · Sprint ${room.sprint.number}` : "";
  const range = room.sprint.start || room.sprint.end ? `\n\nSprint: ${room.sprint.start || "?"} → ${room.sprint.end || "?"}` : "";
  const out: string[] = [`# ${room.name}${sprint} · ${d}${range}`];
  let total = 0;
  for (const c of cards) {
    if (c.final === null && !opt.includeUnestimated) continue;
    const tags = c.tags.map((t) => `[${t}]`).join("");
    const head = [c.key, tags, c.title].filter(Boolean).join(" ");
    const lines = [`## ${head}`];
    const v = Object.entries(votes[c.id] || {}).filter(([, n]) => typeof n === "number") as [string, number][];
    const st = stats(v.map(([, n]) => n));
    if (c.final !== null) {
      total += c.final;
      const avg = st ? ` (média ${fmt(st.avg)}${st && Math.abs(st.avg - c.final) > 0.05 ? ", ajustada" : ""})` : "";
      lines.push(`**Nota final: ${fmt(c.final)}**${avg}`);
    } else lines.push("**Sem estimativa**");
    if (opt.includeVotes && v.length) {
      lines.push(`Votos: ${v.map(([pid, n]) => `${nick.get(pid) ?? "?"} ${fmt(n)}`).join(" · ")}`);
    }
    if (c.url) lines.push(`Link: ${c.url}`);
    if (c.notes.length) lines.push("", "Atualizar descrição:", ...c.notes.map((n) => `- ${n.text}`));
    if (opt.includeDescription && c.description.trim()) lines.push("", c.description.trim());
    out.push(lines.join("\n"));
  }
  out.push(`**Total da sprint: ${fmt(total)} pontos**`);
  return out.join("\n\n") + "\n";
}
