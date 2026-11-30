"use client";

import { countryName, iso2ToFlagEmoji } from "@/lib/country";
import type { DateWindow } from "@/lib/period";
import type { ScopeParam } from "@/lib/types";
import { KickerLabel } from "@/components/ui/kicker-label";
import { Skeleton } from "@/components/ui/skeleton";
import { shownTotals, useCampaignHeadlines } from "@/components/dashboard/campaign-data";
import { CountDelta } from "@/components/dashboard/top-geo-card";

/**
 * Every country the covering media are based in, most articles first: one
 * ranked list read top to bottom. Same counts as the Top countries card.
 */
export function CountriesTable({
  scope,
  win,
  compare,
  country,
}: {
  scope: ScopeParam | null;
  win: DateWindow;
  compare: boolean;
  country: string | null;
}) {
  const { current, previous, coverageSettled } = useCampaignHeadlines(scope, win, country, compare);
  const rows = (shownTotals(current.data)?.countries ?? []).filter((c) => c.iso2 && c.count > 0);
  const prev = compare ? shownTotals(previous.data)?.countries : undefined;
  const prevByIso = new Map((prev ?? []).map((c) => [c.iso2, c.count] as const));
  const total = rows.reduce((sum, c) => sum + c.count, 0);
  const max = rows[0]?.count ?? 0;
  const loading = scope === null || !coverageSettled || current.isLoading;

  return (
    <div className="print-keep border border-border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <KickerLabel>Where the media are based</KickerLabel>
        <span className="font-mono text-[11px] text-text-tertiary">
          {loading ? " " : `${rows.length} countries, most articles first`}
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-4 h-40 w-full" />
      ) : rows.length === 0 ? (
        <p className="mt-4 font-mono text-xs text-text-tertiary">No articles in this period.</p>
      ) : (
        <ol className="mt-3">
          {rows.map((c, i) => (
            <li
              key={c.iso2}
              className="grid grid-cols-[1.5rem_minmax(0,11rem)_minmax(0,1fr)_3rem_3rem_auto] items-center gap-3 border-t border-border py-1.5 font-mono text-[11px]"
            >
              <span className="tabular-nums text-text-tertiary">{i + 1}</span>
              <span className="truncate text-text-secondary">
                <span aria-hidden className="mr-2">{iso2ToFlagEmoji(c.iso2)}</span>
                {countryName(c.iso2)}
              </span>
              <span className="h-1.5 bg-elevated" aria-hidden>
                <span className="block h-full bg-text-secondary" style={{ width: `${(100 * c.count) / max}%` }} />
              </span>
              <span className="text-right tabular-nums text-foreground">{c.count.toLocaleString()}</span>
              <span className="text-right tabular-nums text-text-tertiary">
                {Math.round((100 * c.count) / total)}%
              </span>
              {prev ? (
                <CountDelta current={c.count} previous={prevByIso.get(c.iso2) ?? 0} title={win.prevLabel} />
              ) : (
                <span />
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
