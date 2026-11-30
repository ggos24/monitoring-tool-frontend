/**
 * Example articles of a query (Dashboards → Monthly report): picked to show
 * the analysis behind the query, not just a word match.
 *
 * Only articles whose FULL TEXT was read and analysed are used (summary from
 * the text, favorability with a quote checked against the text). Among them
 * the best are those with a verified quote and a subtopic the AI reader
 * matched; then one per outlet, different subtopics, top outlets first.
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

export function isFullyAnalysed(m: Mention): boolean {
  return m.enrichment_basis === "full_text" && !!m.summary?.trim() && !!m.title && !!m.url;
}

export function verifiedQuote(m: Mention): string | null {
  const d = m.stance_detail;
  const q = d?.evidence_verified ? d.evidence?.trim() : "";
  return q ? q : null;
}

function score(m: Mention, topicId: number): number {
  return (verifiedQuote(m) ? 4 : 0) + (subtopicOf(ownReason(m, topicId).reason) ? 2 : 0) + (m.stance_label ? 1 : 0);
}

const norm = (d: string | null | undefined) => (d ?? "").toLowerCase().replace(/^www\./, "");

export function pickExamples(
  items: Mention[],
  topicId: number,
  /** Outlet domains, most articles first. */
  topDomains: string[],
  n = 3,
): Mention[] {
  const rank = new Map(topDomains.map((d, i) => [d, i] as const));
  const ranked = items
    .filter(isFullyAnalysed)
    .sort(
      (a, b) =>
        score(b, topicId) - score(a, topicId) ||
        (rank.get(norm(a.source_domain)) ?? 999) - (rank.get(norm(b.source_domain)) ?? 999) ||
        b.published_at.localeCompare(a.published_at),
    );
  const picked: Mention[] = [];
  const outlets = new Set<string>();
  const subtopics = new Set<number>();
  // 1: new outlet and new subtopic; 2: new outlet; 3: anything left.
  for (const pass of [1, 2, 3]) {
    for (const m of ranked) {
      if (picked.length >= n) return picked;
      if (picked.includes(m)) continue;
      const outlet = norm(m.source_domain);
      const sub = subtopicOf(ownReason(m, topicId).reason);
      if (pass <= 2 && outlets.has(outlet)) continue;
      if (pass === 1 && sub !== null && subtopics.has(sub)) continue;
      picked.push(m);
      outlets.add(outlet);
      if (sub !== null) subtopics.add(sub);
    }
  }
  return picked;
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
