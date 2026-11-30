/**
 * Marks a query's words inside a headline (Dashboards → example articles):
 * the reader sees which words put the article into the query.
 *
 * Terms use the rule syntax: a trailing `*` on a word means any ending
 * (`mobiliz*` matches "mobilization"). Matching is case-insensitive, on
 * whole words, and treats straight and typographic apostrophes as one.
 */
export type Piece = { text: string; hit: boolean };

function termPattern(term: string): string {
  return term
    .trim()
    .split(/\s+/)
    .map((word) => {
      const anyEnding = word.endsWith("*");
      const core = (anyEnding ? word.slice(0, -1) : word)
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/['’]/g, "['’]");
      return core + (anyEnding ? "[\\p{L}\\p{N}]*" : "");
    })
    .join("\\s+");
}

export function splitHighlights(text: string, terms: readonly string[]): Piece[] {
  const patterns = [...new Set(terms.map((t) => t.trim()).filter(Boolean))]
    // Longest first, so "russian war economy" wins over "russia*".
    .sort((a, b) => b.length - a.length)
    .map(termPattern)
    .filter(Boolean);
  if (!text || patterns.length === 0) return [{ text, hit: false }];
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${patterns.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (!m[0]) continue;
    if (m.index > last) out.push({ text: text.slice(last, m.index), hit: false });
    out.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), hit: false });
  return out.length ? out : [{ text, hit: false }];
}
