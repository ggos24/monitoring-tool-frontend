import assert from "node:assert/strict";
import test from "node:test";

// @ts-ignore Node's built-in TypeScript stripping requires the source suffix.
import { specificTerms, subtopicOf, verifiedQuote } from "./report-examples.ts";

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

test("only a quote checked against the text counts", () => {
  const m = (d: Record<string, unknown>) => ({ stance_detail: d }) as never;
  assert.equal(verifiedQuote(m({ evidence: " a quote ", evidence_verified: true })), "a quote");
  assert.equal(verifiedQuote(m({ evidence: "a quote", evidence_verified: false })), null);
  assert.equal(verifiedQuote(m({ evidence: "", evidence_verified: true })), null);
});
