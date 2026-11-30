"use client";

import { useQueries } from "@tanstack/react-query";

import { apiClient } from "@/lib/api";
import { countryName, iso2ToFlagEmoji } from "@/lib/country";
import { countChange, type DateWindow } from "@/lib/period";
import type { ScopeParam } from "@/lib/types";
import { cn } from "@/lib/utils";
import { KickerLabel } from "@/components/ui/kicker-label";
import { Skeleton } from "@/components/ui/skeleton";
import { ChangeBadge } from "@/components/dashboard/kpi-card";
import { useCampaignCoverage } from "@/components/dashboard/campaign-data";
import { QUERY_MARK, allOutlets, countsByDomain, outletCount, useOutletCounts, type Outlet } from "./data";

type Row = Outlet & { total: number; perQuery: number[]; isNew: boolean };

/**
 * The full list of tracked media, grouped by country, with the number of
 * articles each published on the queries in the period. Media without
 * articles stay on the page (dashed) so the gap is visible.
 */
export function MediaCoverage({
  groupScope,
  queries,
  win,
  compare,
  country,
}: {
  groupScope: ScopeParam | null;
  queries: { id: number; name: string }[];
  win: DateWindow;
  compare: boolean;
  country: string | null;
}) {
  const coverage = useCampaignCoverage();
  const current = useOutletCounts(groupScope, win.from, win.to, win.days, country);
  const previous = useOutletCounts(groupScope, win.prevFrom, win.prevTo, win.days, country, compare);
  const perQuery = useQueries({
    queries: queries.map((q) => ({
      queryKey: ["sources", { topic_id: q.id }, country, "all", "all", 200, win.from, win.to],
      queryFn: () =>
        apiClient.topSources({ topic_id: q.id }, win.days, 200, country, {
          date_from: win.from,
          date_to: win.to,
        }),
    })),
  });

  const loading = coverage.isLoading || current.isLoading || groupScope === null;
  if (loading) return <Skeleton className="h-64 w-full" />;

  const outlets = allOutlets(coverage.data).filter((o) => !country || o.country === country);
  if (outlets.length === 0) {
    return (
      <div className="border border-border bg-card px-5 py-6 font-mono text-xs text-text-tertiary">
        The list of tracked media is not available.
      </div>
    );
  }

  const cur = countsByDomain(current.data);
  const prev = compare && previous.data ? countsByDomain(previous.data) : null;
  const byQuery = perQuery.map((q) => countsByDomain(q.data));
  const rows: Row[] = outlets.map((o) => {
    const total = outletCount(cur, o);
    return {
      ...o,
      total,
      perQuery: byQuery.map((m) => outletCount(m, o)),
      isNew: !!prev && total > 0 && outletCount(prev, o) === 0,
    };
  });
  const covered = rows.filter((r) => r.total > 0).length;
  const prevCovered = prev ? outlets.filter((o) => outletCount(prev, o) > 0).length : null;
  const max = Math.max(1, ...rows.map((r) => r.total));

  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = r.country ?? "";
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const ordered = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);

  return (
    <div className="border border-border bg-card">
      <div className="flex flex-wrap items-end gap-x-10 gap-y-4 p-5">
        <div>
          <KickerLabel>Media with articles on our queries</KickerLabel>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[24px] font-medium leading-none tabular-nums text-foreground">{covered}</span>
            <span className="font-mono text-[11px] text-text-tertiary">of {outlets.length} Tier-1 media</span>
            {prevCovered !== null && (
              <ChangeBadge change={countChange(covered, prevCovered)!} title={`${win.prevLabel}: ${prevCovered}`} />
            )}
          </div>
          {prevCovered !== null && (
            <div className="mt-2 font-mono text-[11px] text-text-tertiary">
              {win.prevLabel}: <span className="text-text-secondary">{prevCovered}</span>
            </div>
          )}
        </div>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] text-text-secondary lg:ml-auto">
          {queries.map((q, i) => (
            <li key={q.id} className="flex items-center gap-2" title={q.name}>
              <span aria-hidden className={cn("size-2 bg-foreground", QUERY_MARK[i % QUERY_MARK.length])} />
              Query {i + 1}
            </li>
          ))}
          <li className="text-text-tertiary">dashed = no articles</li>
        </ul>
      </div>

      {ordered.map(([iso2, list]) => {
        const withArticles = list.filter((r) => r.total > 0).length;
        const articles = list.reduce((sum, r) => sum + r.total, 0);
        return (
          <div key={iso2} className="grid grid-cols-1 gap-3 border-t border-border p-5 lg:grid-cols-[11rem_minmax(0,1fr)]">
            <div className="font-mono text-[11px] text-text-tertiary">
              <div className="text-xs text-foreground">
                <span aria-hidden className="mr-2">{iso2ToFlagEmoji(iso2)}</span>
                {iso2 ? countryName(iso2) : "Unknown country"}
              </div>
              <div className="mt-1">
                {withArticles} of {list.length} media · {articles.toLocaleString()} articles
              </div>
            </div>
            <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-5">
              {[...list]
                .sort((a, b) => b.total - a.total)
                .map((r) => (
                  <OutletTile key={r.domain} row={r} max={max} queries={queries} />
                ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function OutletTile({ row, max, queries }: { row: Row; max: number; queries: { id: number; name: string }[] }) {
  const empty = row.total === 0;
  const title = empty
    ? `${row.name}: no articles on our queries in this period`
    : `${row.name}: ` + queries.map((_, i) => `query ${i + 1} — ${row.perQuery[i] ?? 0}`).join(", ");
  return (
    <li
      title={title}
      className={cn(
        "flex min-w-0 flex-col gap-1.5 border px-2.5 pt-2",
        empty ? "border-dashed border-border pb-2 text-text-tertiary" : "border-border bg-elevated",
      )}
    >
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className={cn("truncate", !empty && "text-text-secondary")}>
          {row.name}
          {row.isNew && <span className="ml-1.5 font-mono text-[10px] text-success">new</span>}
        </span>
        <span className={cn("font-mono tabular-nums", !empty && "text-foreground")}>{empty ? "—" : row.total}</span>
      </div>
      {!empty && (
        <div className="flex h-1 gap-px" style={{ width: `${Math.max(12, (100 * row.total) / max)}%` }} aria-hidden>
          {row.perQuery.map((n, i) =>
            n > 0 ? (
              <span key={i} className={cn("bg-foreground", QUERY_MARK[i % QUERY_MARK.length])} style={{ flexGrow: n }} />
            ) : null,
          )}
        </div>
      )}
    </li>
  );
}
