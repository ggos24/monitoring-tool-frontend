"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api";
import { formatDayLabel, type DateWindow } from "@/lib/period";
import { splitHighlights } from "@/lib/highlight";
import { explainQueryReason } from "@/lib/query-reason";
import type { Mention } from "@/lib/types";
import { KickerLabel } from "@/components/ui/kicker-label";
import { Skeleton } from "@/components/ui/skeleton";
import { cleanTitle, displayDomain } from "@/components/dashboard/mentions-list";
import { normDomain, useOutletCounts } from "./data";

const EXAMPLES = 3;

/** One article from each of the outlets with most articles, top outlet first. */
export function pickExamples(items: Mention[], topDomains: string[], n = EXAMPLES): Mention[] {
  const titled = items.filter((m) => m.title && m.url);
  const picked: Mention[] = [];
  for (const d of topDomains) {
    if (picked.length >= n) break;
    const m = titled.find((x) => normDomain(x.source_domain) === d);
    if (m) picked.push(m);
  }
  for (const m of titled) {
    if (picked.length >= n) break;
    if (!picked.includes(m)) picked.push(m);
  }
  return picked;
}

/**
 * Three articles of a query from the media that wrote most on it, each with
 * the reason it is in the query (the same explanation as the article card
 * on the Overview).
 */
export function QueryExamples({
  topicId,
  win,
  country,
  outletNames,
  color,
  terms,
}: {
  /** Query colour: marks the query's words in the headline. */
  color: string;
  /** The query's key phrases and word-group terms (rule syntax). */
  terms: readonly string[];
  topicId: number;
  win: DateWindow;
  country: string | null;
  outletNames: Map<string, string>;
}) {
  const scope = { topic_id: topicId };
  const sources = useOutletCounts(scope, win.from, win.to, win.days, country);
  const mentions = useQuery({
    queryKey: ["dashboard-examples", topicId, country, win.from, win.to],
    queryFn: () =>
      apiClient.mentions({
        scope,
        limit: 100,
        date_from: win.from,
        date_to: win.to,
        country_iso2: country ?? undefined,
      }),
  });

  const loading = sources.isLoading || mentions.isLoading;
  const examples = loading
    ? []
    : pickExamples(
        mentions.data?.items ?? [],
        (sources.data ?? []).map((s) => normDomain(s.domain)),
      );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <KickerLabel>Example articles and why they are in this query</KickerLabel>
        <span className="font-mono text-[11px] text-text-tertiary">
          from the media with most articles ·{" "}
          <span style={{ boxShadow: `inset 0 -2px 0 ${color}` }}>underlined</span> = words of this query
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-32 w-full" />
      ) : examples.length === 0 ? (
        <p className="border border-border bg-card px-5 py-6 font-mono text-xs text-text-tertiary">
          No articles in this period.
        </p>
      ) : (
        <ul className="print-keep grid grid-cols-1 gap-px border border-border bg-border lg:grid-cols-3">
          {examples.map((m) => {
            const own = m.query_reasons?.find((r) => r.topic_id === topicId);
            const why = explainQueryReason(
              own ? own.method : m.relevance_method,
              own ? own.reason : m.relevance_reason,
            );
            const domain = normDomain(m.source_domain);
            return (
              <li key={m.id} className="flex flex-col gap-3 bg-card p-5">
                <div className="flex items-baseline justify-between gap-3 font-mono text-[11px] text-text-tertiary">
                  <span className="truncate text-text-secondary">
                    {outletNames.get(domain) ?? displayDomain(m.source_domain)}
                  </span>
                  <span className="shrink-0">{formatDayLabel(m.published_at)}</span>
                </div>
                <a
                  href={m.url!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium leading-snug text-foreground hover:underline"
                >
                  {splitHighlights(cleanTitle(m.title, m.source_domain) ?? "", terms).map((p, i) =>
                    p.hit ? (
                      <mark
                        key={i}
                        className="bg-transparent text-inherit"
                        style={{ boxShadow: `inset 0 -2px 0 ${color}` }}
                      >
                        {p.text}
                      </mark>
                    ) : (
                      p.text
                    ),
                  )}
                </a>
                <div className="mt-auto border-l-2 pl-3" style={{ borderLeftColor: color }}>
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-text-tertiary">
                    Why it is here · {why.source}
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">{why.detail}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
