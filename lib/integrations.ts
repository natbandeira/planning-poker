// Jira Cloud e Outline. As credenciais ficam só no servidor (variáveis de ambiente).
import type { ParsedCard } from "./markdown";
import { parseCardsMarkdown, parseHeading } from "./markdown";
import { HttpError } from "./errors";

const env = (k: string) => (process.env[k] || "").trim();

export function jiraConfig() {
  const base = env("JIRA_BASE_URL").replace(/\/+$/, "");
  const email = env("JIRA_EMAIL");
  const token = env("JIRA_API_TOKEN");
  if (!base || !email || !token) return null;
  return {
    base,
    auth: "Basic " + Buffer.from(`${email}:${token}`).toString("base64"),
    pointsField: env("JIRA_STORY_POINTS_FIELD") || "customfield_10016",
    browse: (env("JIRA_BROWSE_URL") || `${base}/browse`).replace(/\/+$/, ""),
  };
}

export function outlineConfig() {
  const base = (env("OUTLINE_BASE_URL") || "https://app.getoutline.com").replace(/\/+$/, "");
  const token = env("OUTLINE_API_TOKEN");
  if (!token) return null;
  return { base, token, collectionId: env("OUTLINE_COLLECTION_ID") };
}

export function integrationsEnabled() {
  return { jira: !!jiraConfig(), outline: !!outlineConfig() };
}

/* ---------------- Jira ---------------- */

async function jira(path: string, init: RequestInit = {}) {
  const cfg = jiraConfig();
  if (!cfg) throw new HttpError(501, "Jira não configurado no servidor");
  const res = await fetch(cfg.base + path, {
    ...init,
    headers: { Authorization: cfg.auth, Accept: "application/json", "Content-Type": "application/json", ...(init.headers || {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    let msg = body.slice(0, 300);
    try {
      const j = JSON.parse(body);
      msg = [...(j.errorMessages || []), ...Object.values(j.errors || {})].join("; ") || msg;
    } catch {}
    throw new HttpError(res.status === 401 || res.status === 403 ? 502 : res.status, `Jira respondeu ${res.status}: ${msg}`);
  }
  return res.status === 204 ? null : res.json();
}

/* Atlassian Document Format → markdown (o suficiente para descrições de card) */
type AdfNode = { type: string; text?: string; content?: AdfNode[]; attrs?: Record<string, any>; marks?: { type: string; attrs?: Record<string, any> }[] };

function adfInline(nodes: AdfNode[] = []): string {
  return nodes
    .map((n) => {
      if (n.type === "hardBreak") return "\n";
      if (n.type === "mention") return n.attrs?.text || "@alguém";
      if (n.type === "emoji") return n.attrs?.text || n.attrs?.shortName || "";
      if (n.type === "inlineCard") return n.attrs?.url || "";
      if (n.type !== "text") return adfInline(n.content);
      let t = n.text || "";
      for (const m of n.marks || []) {
        if (m.type === "code") t = "`" + t + "`";
        else if (m.type === "strong") t = `**${t}**`;
        else if (m.type === "em") t = `_${t}_`;
        else if (m.type === "link" && m.attrs?.href) t = `[${t}](${m.attrs.href})`;
      }
      return t;
    })
    .join("");
}

function adfBlocks(nodes: AdfNode[] = [], indent = ""): string[] {
  const out: string[] = [];
  for (const n of nodes) {
    switch (n.type) {
      case "paragraph":
        out.push(indent + adfInline(n.content));
        break;
      case "heading":
        out.push("#".repeat(Math.min(6, Math.max(3, (n.attrs?.level || 3) + 1))) + " " + adfInline(n.content));
        break;
      case "bulletList":
      case "orderedList":
        (n.content || []).forEach((li, i) => {
          const mark = n.type === "orderedList" ? `${i + 1}.` : "-";
          const inner = adfBlocks(li.content, indent + "  ");
          out.push(indent + mark + " " + (inner.shift() || "").trimStart(), ...inner);
        });
        break;
      case "taskList":
        for (const li of n.content || []) out.push(`${indent}- [${li.attrs?.state === "DONE" ? "x" : " "}] ${adfInline(li.content)}`);
        break;
      case "codeBlock":
        out.push("```" + (n.attrs?.language || ""), adfInline(n.content), "```");
        break;
      case "blockquote":
        out.push(...adfBlocks(n.content).map((l) => "> " + l));
        break;
      case "rule":
        out.push("---");
        break;
      case "table":
        for (const [r, row] of (n.content || []).entries()) {
          const cells = (row.content || []).map((c) => adfBlocks(c.content).join(" ").replace(/\|/g, "\\|"));
          out.push("| " + cells.join(" | ") + " |");
          if (r === 0) out.push("|" + cells.map(() => " --- ").join("|") + "|");
        }
        break;
      default:
        if (n.content) out.push(...adfBlocks(n.content, indent));
    }
    if (!indent && n.type !== "bulletList" && n.type !== "orderedList") out.push("");
  }
  return out;
}

export function adfToMarkdown(doc: unknown): string {
  if (!doc) return "";
  if (typeof doc === "string") return doc;
  return adfBlocks((doc as AdfNode).content || [])
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function jiraSearch(jql: string): Promise<(ParsedCard & { points: number | null })[]> {
  const cfg = jiraConfig()!;
  if (!jql.trim()) throw new HttpError(400, "Escreva um filtro JQL");
  const data = await jira("/rest/api/3/search/jql", {
    method: "POST",
    body: JSON.stringify({ jql, maxResults: 100, fields: ["summary", "description", "labels", cfg.pointsField] }),
  });
  return (data.issues || []).map((it: any) => {
    const h = parseHeading(it.fields.summary || it.key);
    const labels: string[] = it.fields.labels || [];
    return {
      key: it.key,
      title: h.title,
      tags: h.tags.length ? h.tags : labels.slice(0, 3),
      description: adfToMarkdown(it.fields.description),
      url: `${cfg.browse}/${it.key}`,
      points: typeof it.fields[cfg.pointsField] === "number" ? it.fields[cfg.pointsField] : null,
    };
  });
}

export async function jiraSetPoints(key: string, points: number) {
  const cfg = jiraConfig()!;
  await jira(`/rest/api/3/issue/${encodeURIComponent(key)}`, {
    method: "PUT",
    body: JSON.stringify({ fields: { [cfg.pointsField]: points } }),
  });
}

/* ---------------- Outline ---------------- */

async function outline(method: string, body: unknown) {
  const cfg = outlineConfig();
  if (!cfg) throw new HttpError(501, "Outline não configurado no servidor");
  const res = await fetch(`${cfg.base}/api/${method}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.ok === false) {
    throw new HttpError(res.status === 401 || res.status === 403 ? 502 : res.status || 502, `Outline respondeu ${res.status}: ${j.message || j.error || "erro"}`);
  }
  return j.data;
}

/** Aceita o link do documento (…/doc/titulo-AbC123xyz) ou o id. */
export function outlineDocId(input: string): string {
  const s = input.trim();
  const m = s.match(/\/doc\/(?:[^/?#]*-)?([A-Za-z0-9]{10})(?:[/?#]|$)/);
  if (m) return m[1];
  return s;
}

export async function outlineImport(docRef: string) {
  const cfg = outlineConfig()!;
  const doc = await outline("documents.info", { id: outlineDocId(docRef) });
  const cards = parseCardsMarkdown(doc.text || "").map((c) => ({ ...c, url: c.url || `${cfg.base}${doc.url}` }));
  return { title: doc.title as string, cards };
}

export async function outlinePublish(title: string, text: string) {
  const cfg = outlineConfig()!;
  // se já existe um doc com esse título na coleção, atualiza; senão cria
  const found = await outline("documents.search_titles", { query: title, ...(cfg.collectionId ? { collectionId: cfg.collectionId } : {}), limit: 5 }).catch(() => []);
  const same = (found || []).find((d: any) => d.title === title);
  if (same) {
    const d = await outline("documents.update", { id: same.id, text, publish: true });
    return { url: `${cfg.base}${d.url}`, updated: true };
  }
  if (!cfg.collectionId) throw new HttpError(400, "Defina OUTLINE_COLLECTION_ID para criar o documento");
  const d = await outline("documents.create", { title, text, collectionId: cfg.collectionId, publish: true });
  return { url: `${cfg.base}${d.url}`, updated: false };
}
