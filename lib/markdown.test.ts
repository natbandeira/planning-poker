import { test } from "node:test";
import assert from "node:assert/strict";
import { exportMarkdown, parseCardsMarkdown, parseHeading } from "./markdown";
import { stats } from "./format";
import type { Card } from "./types";

test("lê número e tags do título", () => {
  assert.deepEqual(parseHeading("[T07][BACK] Detalhar a oportunidade"), { key: "T07", tags: ["BACK"], title: "Detalhar a oportunidade", url: undefined });
  assert.deepEqual(parseHeading("PLA-3782 [Trilhas] Duplicar trilha"), { key: "PLA-3782", tags: ["Trilhas"], title: "Duplicar trilha", url: undefined });
  assert.deepEqual(parseHeading("Só um título"), { key: "", tags: [], title: "Só um título", url: undefined });
  assert.equal(parseHeading("[PLA-1](https://x.atlassian.net/browse/PLA-1) Algo").url, "https://x.atlassian.net/browse/PLA-1");
});

test("cada ## vira um card, com a descrição até o próximo", () => {
  const md = "# Sprint 09\n\nIntro\n\n## PLA-1 [A] Um\nTexto um\n\n### Regras\n- x\n\n## T02 Dois\n```\n## não é card\n```\n";
  const cards = parseCardsMarkdown(md);
  assert.equal(cards.length, 2);
  assert.equal(cards[0].key, "PLA-1");
  assert.match(cards[0].description, /### Regras/);
  assert.match(cards[1].description, /## não é card/);
});

test("sem ## usa ###", () => {
  assert.equal(parseCardsMarkdown("### A\nx\n### B\ny").length, 2);
});

test("estatísticas", () => {
  const s = stats([8, 8, 12, 12, 20, 10])!;
  assert.equal(Math.round(s.avg * 10) / 10, 11.7);
  assert.equal(s.median, 11);
  assert.equal(s.min, 8);
  assert.equal(s.max, 20);
  assert.deepEqual(s.counts, [[8, 2], [10, 1], [12, 2], [20, 1]]);
  assert.equal(stats([]), null);
});

test("export traz nota, votos e total", () => {
  const card: Card = { id: "c1", key: "PLA-1", title: "Um", tags: ["A"], description: "d", notes: [{ id: "n", text: "ajustar" }], final: 8 };
  const md = exportMarkdown({ name: "Planning", sprint: { number: "09", start: "", end: "" } }, [card], { c1: { p1: 8, p2: 10 } }, [{ id: "p1", nick: "Ana" }, { id: "p2", nick: "Bia" }], { includeVotes: true, includeUnestimated: false, includeDescription: false }, new Date("2027-01-10T12:00:00Z"));
  assert.match(md, /^# Planning · Sprint 09 · 10\/01\/2027/);
  assert.match(md, /## PLA-1 \[A\] Um/);
  assert.match(md, /\*\*Nota final: 8\*\* \(média 9, ajustada\)/);
  assert.match(md, /Votos: Ana 8 · Bia 10/);
  assert.match(md, /- ajustar/);
  assert.match(md, /Total da sprint: 8 pontos/);
  // re-importar o export devolve o mesmo card
  assert.equal(parseCardsMarkdown(md)[0].key, "PLA-1");
});
