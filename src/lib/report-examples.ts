/**
 * Example articles of a query (Dashboards → Monthly report). The backend
 * picks them (GET /api/stats/examples, app/campaign/examples.py): one per
 * story, full text analysed, best fit to the query first. These helpers
 * read the verdicts for the card.
 */
import type { Mention, NarrativeRules } from "./types.ts";

/** Subtopic number the AI reader gave ("… subtopic 3 Russia's …" → 3). */
export function subtopicOf(reason: string | null | undefined): number | null {
  const m = (reason ?? "").match(/subtopic\s+(\d+)/i);
  return m ? Number(m[1]) : null;
}

/** This query's own verdict for the article (or the row's own). */
export function ownReason(m: Mention, topicId: number): { method: string | null; reason: string | null } {
  const own = m.query_reasons?.find((r) => r.topic_id === topicId);
  return own ? { method: own.method, reason: own.reason } : { method: m.relevance_method, reason: m.relevance_reason };
}

export function verifiedQuote(m: Mention): string | null {
  const d = m.stance_detail;
  const q = d?.evidence_verified ? d.evidence?.trim() : "";
  return q ? q : null;
}

/**
 * Words every article about the war has (the pool's entry words). They put
 * an article into the Tier-1 pool, not into a query, so they are not
 * underlined. Mirrors backend `app/jobs/tier1.py` AXIS_A_ENTRY, without
 * "sanctions" (specific to the supply-chain query).
 */
const GENERIC = new Set([
  "ukraine", "ukrainian", "kyiv", "kiev", "russia", "russian", "kremlin", "putin",
  "moscow", "zelensky", "zelenskyy", "zelenskiy",
]);

function stem(term: string): string {
  return term.trim().toLowerCase().replace(/\*$/, "").replace(/['’]s$/, "").replace(/…$/, "");
}

function isGeneric(term: string): boolean {
  const s = stem(term);
  return !s.includes(" ") && [...GENERIC].some((g) => g === s || g.startsWith(s) || s.startsWith(g));
}

/**
 * The query's own words: key phrases and the word groups about the TOPIC.
 * A group that names the actor or the place (its first terms are Ukraine /
 * Russia words) is left out, and so is any single generic word.
 */
export function specificTerms(rules: NarrativeRules): string[] {
  const groups = rules.word_groups.filter((g) => !g.terms.slice(0, 3).some(isGeneric));
  return [...rules.key_phrases, ...rules.brand_names, ...groups.flatMap((g) => g.terms)].filter(
    (t) => !isGeneric(t),
  );
}
