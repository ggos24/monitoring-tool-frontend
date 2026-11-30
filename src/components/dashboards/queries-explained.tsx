"use client";

import { formatShare, type DateWindow } from "@/lib/period";
import {
  activeSubtopics,
  formatTerm,
  moreLabel,
  previewList,
  wordGroupTitle,
} from "@/lib/narrative-rules";
import type { Narrative, ScopeParam } from "@/lib/types";
import { KickerLabel } from "@/components/ui/kicker-label";
import { shownTotals, useCampaignHeadlines } from "@/components/dashboard/campaign-data";
import { queryColor } from "./data";

/**
 * What each query follows and how an article gets into it, for readers who
 * never saw the rules: subtopics, the word groups, then the steps in order.
 * Same data as Settings → Narratives (GET /api/narratives).
 */
export function QueriesExplained({
  groupScope,
  queries,
  win,
  country,
}: {
  groupScope: ScopeParam | null;
  queries: Narrative[];
  win: DateWindow;
  country: string | null;
}) {
  const { current } = useCampaignHeadlines(groupScope, win, country, false);
  const all = shownTotals(current.data);
  return (
    <>
      {all && all.pool_articles != null && (
        <div className="grid grid-cols-1 gap-px border border-border bg-border sm:grid-cols-2">
          <Step
            kicker="Step 1 · about Ukraine"
            value={all.pool_articles.toLocaleString()}
            text="articles in our Tier-1 media whose headline names Ukraine, Russia, Kyiv, the Kremlin, Putin or Zelensky"
          />
          <Step
            kicker="Step 2 · our queries"
            value={all.articles.toLocaleString()}
            text={
              `of them match one of the ${queries.length} queries below` +
              (all.pool_share != null ? ` (${formatShare(all.pool_share)})` : "")
            }
          />
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {queries.map((q, i) => (
          <QueryCard key={q.topic_id} query={q} index={i} win={win} country={country} />
        ))}
      </div>
    </>
  );
}

function Step({ kicker, value, text }: { kicker: string; value: string; text: string }) {
  return (
    <div className="bg-card p-5">
      <KickerLabel>{kicker}</KickerLabel>
      <div className="mt-3 text-[24px] font-medium leading-none tabular-nums text-foreground">{value}</div>
      <p className="mt-2 text-xs text-text-secondary">{text}</p>
    </div>
  );
}

function QueryCard({
  query,
  index,
  win,
  country,
}: {
  query: Narrative;
  index: number;
  win: DateWindow;
  country: string | null;
}) {
  const { current } = useCampaignHeadlines({ topic_id: query.topic_id }, win, country, false);
  const articles = shownTotals(current.data)?.articles;
  const subtopics = activeSubtopics(query.subtopics);
  const groups = query.rules.word_groups.filter((g) => g.terms.length > 0);
  const judgeOnly = query.rules.judge_only === true;
  const phrases = previewList(query.rules.key_phrases);

  return (
    <article
      className="print-keep flex flex-col border border-t-2 border-border bg-card"
      style={{ borderTopColor: queryColor(index) }}
    >
      <div className="p-5">
        <KickerLabel>
          Query {index + 1}
          {articles !== undefined && ` · ${articles.toLocaleString()} articles`}
        </KickerLabel>
        <h3 className="mt-3 text-base font-medium leading-snug text-foreground">{query.name}</h3>
      </div>

      {subtopics.length > 0 && (
        <Part title="Subtopics">
          <ol className="list-decimal space-y-1 pl-5 text-xs text-text-secondary">
            {subtopics.map((s) => (
              <li key={s.name}>{s.name_en || s.name}</li>
            ))}
          </ol>
        </Part>
      )}

      {groups.length > 0 && (
        <Part title="Words we look for">
          <div className="space-y-3">
            {groups.map((g, gi) => {
              const { shown, hidden } = previewList(g.terms, 8);
              return (
                <div key={gi}>
                  <div className="text-xs text-text-secondary">
                    <span className="mr-2 font-mono text-text-tertiary">{String.fromCharCode(65 + gi)}</span>
                    {g.description_en?.trim() || wordGroupTitle(g, gi)}
                  </div>
                  <Chips terms={shown} more={moreLabel(hidden)} />
                </div>
              );
            })}
          </div>
        </Part>
      )}

      <Part title="How an article gets in">
        <ol className="space-y-2 text-xs text-text-secondary">
          {judgeOnly ? (
            <Rule mark="AI">
              An AI reader reads the headline and first lines of every article about Ukraine and keeps the ones
              that fit a subtopic. For this query the words alone are not enough.
            </Rule>
          ) : (
            <>
              {phrases.shown.length > 0 && (
                <Rule mark="1">
                  Taken right away if the headline contains a key phrase:
                  <Chips terms={phrases.shown} more={moreLabel(phrases.hidden)} />
                </Rule>
              )}
              {groups.length > 0 && (
                <Rule mark={phrases.shown.length > 0 ? "2" : "1"}>
                  Taken if the headline has a word from{" "}
                  {groups.length === 1
                    ? "the group above"
                    : `${groups.length === 2 ? "both groups" : `all ${groups.length} groups`} (${groups
                        .map((_, gi) => String.fromCharCode(65 + gi))
                        .join(" + ")})`}
                  .
                </Rule>
              )}
              <Rule mark="AI">
                Otherwise an AI reader checks the headline and first lines against the subtopics.
              </Rule>
            </>
          )}
          <Rule mark="✎">Editors can move or remove any article by hand.</Rule>
        </ol>
      </Part>
    </article>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-border p-5">
      <KickerLabel className="mb-3">{title}</KickerLabel>
      {children}
    </div>
  );
}

function Rule({ mark, children }: { mark: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="w-5 shrink-0 font-mono text-text-tertiary">{mark}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  );
}

function Chips({ terms, more }: { terms: string[]; more: string }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {terms.map((t) => (
        <span key={t} className="border border-strong px-1.5 py-0.5 font-mono text-[11px] text-text-secondary">
          {formatTerm(t)}
        </span>
      ))}
      {more && <span className="px-1 py-0.5 font-mono text-[11px] text-text-tertiary">{more}</span>}
    </div>
  );
}
