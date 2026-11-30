import assert from "node:assert/strict";
import test from "node:test";

// @ts-ignore Node's built-in TypeScript stripping requires the source suffix.
import { pickExamples, specificTerms, subtopicOf } from "./report-examples.ts";

const rules = (groups: string[][], key: string[] = []) => ({
  type: "topic" as const,
  exclusions: [],
  key_phrases: key,
  required_words: [],
  brand_names: [],
  auto_accept_axes: [],
  word_groups: groups.map((terms) => ({ label: null, description: null, terms })),
});

test("the actor / place group and generic words are not underlined", () => {
  const r = rules(
    [["russia", "russian*", "kremlin", "peskov"], ["mobiliz*", "conscript*", "signing bonus*"]],
    ["russian war economy", "putin"],
  );
  assert.deepEqual(specificTerms(r), ["russian war economy", "mobiliz*", "conscript*", "signing bonus*"]);
});

test("a topic group that merely contains a generic word later is kept", () => {
  const r = rules([["sanction*", "export control*", "dual-use", "russia"]]);
  assert.deepEqual(specificTerms(r), ["sanction*", "export control*", "dual-use"]);
});

test("subtopic number from the AI reader's reason", () => {
  assert.equal(subtopicOf("claude-haiku-5-5: subtopic 3 Russia's Manpower Crisis"), 3);
  assert.equal(subtopicOf("anchor accept: russia, war effort"), null);
});

const m = (id: number, domain: string, extra: Record<string, unknown> = {}) => ({
  id,
  topic_id: 1,
  title: `t${id}`,
  url: `https://${domain}/${id}`,
  source_domain: domain,
  published_at: `2026-11-${String(id).padStart(2, "0")}T00:00:00Z`,
  enrichment_basis: "full_text",
  summary: "s",
  stance_label: "neutral",
  relevance_method: "killswitch",
  relevance_reason: "anchor accept",
  ...extra,
});
const judged = (n: number) => ({ relevance_method: "ai_judge", relevance_reason: `x: subtopic ${n} Name` });
const quote = { stance_detail: { evidence: "a quote", evidence_verified: true } };

test("only full-text articles, verified quote and subtopic first, one per outlet", () => {
  const items = [
    m(1, "a.com"),
    m(2, "b.com", { ...judged(1), ...quote }),
    m(3, "b.com", { ...judged(2), ...quote }),
    m(4, "c.com", { enrichment_basis: "title_only", ...judged(3), ...quote }),
    m(5, "d.com", { ...judged(1), ...quote }),
    m(6, "e.com", { ...judged(4), ...quote }),
  ];
  const ids = pickExamples(items as never, 1, ["d.com", "b.com", "e.com", "a.com"]).map((x) => x.id);
  // d (top outlet, subtopic 1), b (subtopic 2, its subtopic-1 row skipped), e (subtopic 4); c is headline-only.
  assert.deepEqual(ids, [5, 3, 6]);
});

test("fewer full-text articles than asked: only those", () => {
  const items = [m(1, "a.com"), m(2, "b.com", { enrichment_basis: "title_only" })];
  assert.deepEqual(pickExamples(items as never, 1, []).map((x) => x.id), [1]);
});
