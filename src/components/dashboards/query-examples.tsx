"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api";
import { FAVORABILITY_LABEL } from "@/lib/favorability";
import { splitHighlights } from "@/lib/highlight";
import { formatDayLabel, type DateWindow } from "@/lib/period";
import { explainQueryReason } from "@/lib/query-reason";
import { ownReason, pickExamples, subtopicOf, verifiedQuote } from "@/lib/report-examples";
import type { Mention, NarrativeSubtopic, StanceLabel } from "@/lib/types";
import { KickerLabel } from "@/components/ui/kicker-label";
import { SentimentPill } from "@/components/ui/sentiment-pill";
import { Skeleton } from "@/components/ui/skeleton";
import { cleanTitle, displayDomain } from "@/components/dashboard/mentions-list";
import { normDomain, useOutletCounts } from "./data";

const PILL: Record<StanceLabel, "positive" | "negative" | "neutral" | "mixed"> = {
  supportive: "positive",
  critical: "negative",
  neutral: "neutral",
  mixed: "mixed",
};

/** Long quotes are cut at a word: the card shows the point, not the paragraph. */
function shorten(text: string, max = 260): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max)}…`;
}

/**
 * Three articles of a query that show the analysis behind it: each was read
 * in full, summarised, and its favorability rests on a quote checked against
 * the text. Picked across outlets and subtopics (lib/report-examples).
 */
export function QueryExamples({
  topicId,
  win,
  country,
  outletNames,
  color,
  terms,
  subtopics,
}: {
  topicId: number;
  win: DateWindow;
  country: string | null;
  outletNames: Map<string, string>;
  /** Query colour: marks the query's own words in the headline. */
  color: string;
  /** The query's topic words (lib/report-examples specificTerms). */
  terms: readonly string[];
  /** The query's subtopics, in the order the AI reader numbers them. */
  subtopics: NarrativeSubtopic[];
}) {
  const scope = { topic_id: topicId };
  const sources = useOutletCounts(scope, win.from, win.to, win.days, country);
  const mentions = useQuery({
    queryKey: ["dashboard-examples", topicId, country, win.from, win.to],
    queryFn: () =>
      apiClient.mentions({
        scope,
        limit: 100,
        sort: "priority",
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
        topicId,
        (sources.data ?? []).map((s) => normDomain(s.domain)),
      );
  const active = subtopics.filter((s) => s.status === "active");

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <KickerLabel>Example articles and why they are in this query</KickerLabel>
        <span className="font-mono text-[11px] text-text-tertiary">
          full text read and analysed ·{" "}
          <span style={{ boxShadow: `inset 0 -2px 0 ${color}` }}>underlined</span> = words of this topic
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : examples.length === 0 ? (
        <p className="border border-border bg-card px-5 py-6 font-mono text-xs text-text-tertiary">
          No article of this query had its full text analysed in this period.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-px border border-border bg-border lg:grid-cols-3">
          {examples.map((m) => (
            <Example
              key={m.id}
              mention={m}
              topicId={topicId}
              color={color}
              terms={terms}
              subtopics={active}
              outlet={outletNames.get(normDomain(m.source_domain)) ?? displayDomain(m.source_domain) ?? ""}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Example({
  mention: m,
  topicId,
  color,
  terms,
  subtopics,
  outlet,
}: {
  mention: Mention;
  topicId: number;
  color: string;
  terms: readonly string[];
  subtopics: NarrativeSubtopic[];
  outlet: string;
}) {
  const { method, reason } = ownReason(m, topicId);
  const sub = subtopicOf(reason);
  const subName = sub ? subtopics[sub - 1] : undefined;
  const how = explainQueryReason(method, reason);
  const howText =
    method === "ai_judge"
      ? "The AI reader read the headline and first lines and matched the article to this subtopic."
      : how.detail;
  const quote = verifiedQuote(m);

  return (
    <li className="flex flex-col gap-4 bg-card p-5">
      <div className="flex items-baseline justify-between gap-3 font-mono text-[11px] text-text-tertiary">
        <span className="truncate text-text-secondary">{outlet}</span>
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
            <mark key={i} className="bg-transparent text-inherit" style={{ boxShadow: `inset 0 -2px 0 ${color}` }}>
              {p.text}
            </mark>
          ) : (
            p.text
          ),
        )}
      </a>

      {sub && (
        <div className="flex gap-2 text-xs text-text-secondary">
          <span aria-hidden className="mt-1 size-2 shrink-0" style={{ background: color }} />
          <span>
            <span className="font-mono text-text-tertiary">Subtopic {sub} · </span>
            {subName ? subName.name_en || subName.name : (reason ?? "").replace(/^.*subtopic\s+\d+\s*/i, "")}
          </span>
        </div>
      )}

      <Part title="What the article says">
        <p className="text-xs leading-relaxed text-text-secondary">{m.summary}</p>
      </Part>

      {quote && (
        <Part title="Quote from the article">
          <blockquote className="border-l-2 pl-3 text-xs italic leading-relaxed text-text-secondary" style={{ borderLeftColor: color }}>
            “{shorten(quote)}”
          </blockquote>
        </Part>
      )}

      <div className="mt-auto flex flex-col gap-3 border-t border-border pt-3">
        {m.stance_label && (
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-text-tertiary">For Ukraine</span>
            <SentimentPill variant={PILL[m.stance_label]}>{FAVORABILITY_LABEL[m.stance_label]}</SentimentPill>
          </div>
        )}
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-text-tertiary">
            How it got in · {how.source}
          </div>
          <p className="mt-1 text-xs text-text-secondary">{howText}</p>
        </div>
      </div>
    </li>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-text-tertiary">{title}</div>
      {children}
    </div>
  );
}
