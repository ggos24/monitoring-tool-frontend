"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Tooltip } from "@base-ui/react/tooltip";

import { apiClient } from "@/lib/api";
import {
  activeFilterLabels,
  type SourceFilter,
  type StanceFilter,
} from "@/lib/article-filters";
import { ActiveFilters } from "@/components/dashboard/active-filters";
import { ReachCell } from "@/components/dashboard/reach-badge";
import { KickerLabel } from "@/components/ui/kicker-label";
import { RefreshLine } from "@/components/ui/refresh-line";
import { stagger } from "@/lib/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { countryName, formatConfidence, iso2ToFlagEmoji } from "@/lib/country";
import type { DateWindow } from "@/lib/period";
import { CountDelta } from "@/components/dashboard/top-geo-card";
import { tier1NetworkSize, useCampaignCoverage } from "@/components/dashboard/campaign-data";
import type { CountryConfidence, ScopeParam } from "@/lib/types";
import { cn } from "@/lib/utils";

export function SourcesList({
  scope,
  win,
  compare,
  country,
  source,
  stance = "all",
  selectedDomain,
  onToggleDomain,
}: {
  scope: ScopeParam | null;
  win: DateWindow;
  compare: boolean;
  country: string | null;
  source: SourceFilter;
  /** Favorability filter of the article list: rank media by those articles. */
  stance?: StanceFilter;
  selectedDomain: string | null;
  onToggleDomain: (domain: string) => void;
}) {
  const enabled = scope !== null;
  // /api/stats/sources caps `limit` at 200 (422 above that), well above the
  // Tier-1 network (~94), so every outlet with an article is listed. The
  // panel is as tall as the article list next to it and scrolls inside.
  const LIMIT = 200;
  const PREV_LIMIT = 200;

  const { data, isLoading, isPlaceholderData, error, refetch } = useQuery({
    queryKey: ["sources", scope, country, source, stance, LIMIT, win.from, win.to],
    queryFn: () =>
      apiClient.topSources(scope!, win.days, LIMIT, country, {
        source: source === "all" ? undefined : source,
        stance_label: stance === "all" ? undefined : stance,
        date_from: win.from,
        date_to: win.to,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });

  // Previous window's media: a domain missing from it reads as "new".
  const previous = useQuery({
    queryKey: ["sources", scope, country, source, stance, PREV_LIMIT, win.prevFrom, win.prevTo],
    queryFn: () =>
      apiClient.topSources(scope!, win.days, PREV_LIMIT, country, {
        source: source === "all" ? undefined : source,
        stance_label: stance === "all" ? undefined : stance,
        date_from: win.prevFrom,
        date_to: win.prevTo,
      }),
    enabled: enabled && compare,
    placeholderData: enabled && compare ? keepPreviousData : undefined,
  });
  // Tier-1 network size ("41 of 93 Tier-1 media"), as on the KPI card.
  const network = tier1NetworkSize(useCampaignCoverage().data);

  const prevByDomain = previous.data
    ? new Map(previous.data.map((s) => [s.domain, s.count] as const))
    : null;

  return (
    <div
      className="@container relative flex h-full min-h-0 flex-col bg-card p-5"
      data-refreshing={isPlaceholderData || undefined}
    >
      <RefreshLine active={isPlaceholderData} />
      <KickerLabel>Top media</KickerLabel>
      <ActiveFilters labels={activeFilterLabels({ stance, source })} className="mt-2" />
      <div className="mt-1 mb-4 text-xs text-text-tertiary">
        {!data || data.length === 0
          ? "Media by number of articles"
          : data.length >= LIMIT
            ? `Top ${LIMIT} media by number of articles`
            : network !== null
              ? `${data.length} of ${network} Tier-1 media published, by number of articles`
              : `All ${data.length} media by number of articles`}
      </div>

      {!enabled || isLoading ? (
        // Row-shaped: icon, flag, name, count — the height of a real row.
        <div aria-hidden>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex h-[29px] items-center gap-2">
              <Skeleton className="size-4" />
              <Skeleton className="h-3 w-4" />
              <Skeleton className="h-3" style={{ width: `${88 + ((i * 37) % 64)}px` }} />
              <Skeleton className="ml-auto h-3 w-6" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 font-mono text-[11px] text-text-tertiary">
          <span>Failed to load sources</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="border border-border bg-elevated px-2 py-0.5 text-text-secondary hover:border-strong hover:text-foreground"
          >
            retry
          </button>
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyMessage>No sources in selected period.</EmptyMessage>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto max-lg:max-h-[480px]">
            <div className="sticky top-0 z-10 bg-card">
              <ColumnHeader showDelta={prevByDomain !== null} />
            </div>
            <ul className="-mx-2">
              {data.map((s, i) => (
                <SourceRow
                  key={s.domain}
                  index={i}
                  domain={s.domain}
                  count={s.count}
                  countryIso2={s.country_iso2 ?? null}
                  countryConfidence={s.country_confidence ?? null}
                  reachTier={s.reach_tier ?? null}
                  reachScore={s.reach_score ?? null}
                  visits={s.monthly_visits ?? null}
                  visitsMonth={s.visits_month ?? null}
                  previous={prevByDomain ? (prevByDomain.get(s.domain) ?? 0) : null}
                  prevLabel={win.prevLabel}
                  isActive={s.domain === selectedDomain}
                  onToggle={onToggleDomain}
                />
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function SourceRow({
  index,
  domain,
  count,
  countryIso2,
  countryConfidence,
  reachTier,
  reachScore,
  visits,
  visitsMonth,
  previous,
  prevLabel,
  isActive,
  onToggle,
}: {
  /** Position in the list — staggers the row's entrance. */
  index: number;
  domain: string;
  count: number;
  countryIso2: string | null;
  countryConfidence: CountryConfidence | null;
  reachTier: number | null;
  reachScore: number | null;
  visits: number | null;
  visitsMonth: string | null;
  previous: number | null;
  prevLabel: string;
  isActive: boolean;
  onToggle: (domain: string) => void;
}) {
  return (
    <li className="animate-reveal" style={stagger(index)}>
      <button
        type="button"
        onClick={() => onToggle(domain)}
        aria-pressed={isActive}
        title={
          isActive
            ? `Clear filter for ${domain}`
            : `Filter mentions to ${domain}`
        }
        className={cn(
          "block w-full cursor-pointer px-2 py-1.5 text-left transition-colors",
          isActive ? "bg-elevated" : "hover:bg-elevated/60",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "flex min-w-0 items-center gap-2 font-mono text-xs",
              isActive ? "text-foreground" : "text-text-secondary",
            )}
          >
            <img
              src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`}
              alt=""
              width={16}
              height={16}
              loading="lazy"
              className="size-4 shrink-0"
              onError={(e) => {
                e.currentTarget.style.visibility = "hidden";
              }}
            />
            <CountryFlag iso2={countryIso2} confidence={countryConfidence} />
            <span className="truncate">{domain}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            <ReachCell
              domain={domain}
              tier={reachTier}
              score={reachScore}
              visits={visits}
              visitsMonth={visitsMonth}
              className={REACH_COL}
            />
            <span className={cn(COUNT_COL, "font-mono text-xs font-medium text-foreground tabular-nums")}>
              {count}
            </span>
            {previous !== null && (
              <CountDelta current={count} previous={previous} title={prevLabel} className={CHANGE_COL} />
            )}
          </span>
        </div>
      </button>
    </li>
  );
}

// Header and rows share these widths, so labels sit over their numbers.
// Narrow panel: badge only (visits stay in the hover card); the outlet
// name must keep its room.
const REACH_COL =
  "w-11 justify-center text-center @[460px]:w-[64px] @[460px]:justify-start @[460px]:text-left";
const COUNT_COL = "w-16 text-right";
const CHANGE_COL = "w-14 text-right";

function ColumnHeader({ showDelta }: { showDelta: boolean }) {
  const cls =
    "font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-text-tertiary";
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-border pb-2">
      <span className={cls}>Media</span>
      <span className="flex shrink-0 items-baseline gap-3">
        <span
          className={cn(cls, REACH_COL)}
          title="Reach 0-5: how loud the outlet is, not how trustworthy. Number: visits per month (Similarweb)."
        >
          Reach
        </span>
        <span className={cn(cls, COUNT_COL)}>Articles</span>
        {showDelta && (
          <span className={cn(cls, CHANGE_COL)} title="Change vs previous period">
            Change
          </span>
        )}
      </span>
    </div>
  );
}

function EmptyMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="font-mono text-[11px] text-text-tertiary">{children}</div>
  );
}

function CountryFlag({
  iso2,
  confidence,
}: {
  iso2: string | null;
  confidence: CountryConfidence | null;
}) {
  if (!iso2) {
    return (
      <span
        aria-hidden
        className="w-4 shrink-0 text-center font-mono text-[11px] text-text-tertiary"
      >
        —
      </span>
    );
  }
  const flag = iso2ToFlagEmoji(iso2);
  const tip = `${countryName(iso2)} (${iso2}) · ${formatConfidence(confidence)}`;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        delay={200}
        closeDelay={100}
        render={
          <span
            aria-label={tip}
            className="w-4 shrink-0 text-center text-[14px] leading-none"
          >
            {flag}
          </span>
        }
      />
      <Tooltip.Portal>
        <Tooltip.Positioner className="z-[100]" sideOffset={4} side="top">
          <Tooltip.Popup
            className={cn(
              "z-50 border border-border bg-card px-2 py-1",
              "font-mono text-[11px] text-text-secondary outline-none",
              "duration-100 data-[instant]:duration-0",
              "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
            )}
          >
            {tip}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
