"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tooltip } from "@base-ui/react/tooltip";

import { ApiError, apiClient } from "@/lib/api";
import { countryName, iso2ToFlagEmoji } from "@/lib/country";
import type { DomainScoringDetail } from "@/lib/types";
import { cn } from "@/lib/utils";

// Reach says how LOUD an outlet is, not how trustworthy. So the ramp is a
// monochrome blue intensity scale (dim → bright), never red→green: a
// high-reach propaganda outlet must not look "good".
const REACH_STYLES: Record<number, string> = {
  0: "bg-strong text-text-tertiary",
  1: "bg-sky-950 text-sky-300",
  2: "bg-sky-900 text-sky-200",
  3: "bg-sky-800 text-sky-100",
  4: "bg-sky-700 text-sky-50",
  5: "bg-sky-600 text-sky-50",
};

const BADGE =
  "inline-flex size-[18px] shrink-0 items-center justify-center font-mono text-[10px] leading-none tabular-nums";

/** 470_839_603 → "471M", 4_086_854 → "4.1M", 96_352 → "96K". */
export function formatVisits(n: number): string {
  const unit = (v: number, s: string) =>
    `${v < 10 ? Math.round(v * 10) / 10 : Math.round(v)}${s}`;
  if (n >= 1e9) return unit(n / 1e9, "B");
  if (n >= 1e6) return unit(n / 1e6, "M");
  if (n >= 1e3) return unit(n / 1e3, "K");
  return String(Math.round(n));
}

/** "2026-10" → "Oct 2026". */
export function formatMonth(month: string | null | undefined): string | null {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return null;
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function clampTier(tier: number | null | undefined): number | null {
  if (typeof tier !== "number" || !Number.isInteger(tier)) return null;
  return Math.min(5, Math.max(0, tier));
}

/**
 * Reach cell of the Top media list: 0-5 badge + Similarweb visits per
 * month. Hovering opens a card that explains the number; it reads
 * `/api/scoring/news_domain/{domain}` only when opened.
 */
export function ReachCell({
  domain,
  tier,
  score,
  visits,
  visitsMonth,
  className,
}: {
  domain: string;
  tier: number | null | undefined;
  score: number | null | undefined;
  visits: number | null | undefined;
  visitsMonth: string | null | undefined;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const clamped = clampTier(tier);
  const label =
    clamped === null
      ? "Reach: not known yet"
      : `Reach ${clamped}/5${typeof score === "number" ? ` · ${score}/100` : ""}`;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["domain-scoring", domain],
    queryFn: () => apiClient.domainScoring(domain),
    enabled: open && clamped !== null,
    staleTime: Infinity,
    retry: (count, err) =>
      !(err instanceof ApiError && err.status === 404) && count < 1,
  });

  const cell = (
    <span aria-label={label} className={cn("flex items-center gap-1.5", className)}>
      <span className={cn(BADGE, clamped === null ? REACH_STYLES[0] : REACH_STYLES[clamped])}>
        {clamped ?? "—"}
      </span>
      <span className="hidden w-10 font-mono text-[11px] text-text-secondary tabular-nums @[460px]:inline">
        {typeof visits === "number" ? formatVisits(visits) : ""}
      </span>
    </span>
  );

  if (clamped === null) return cell;

  return (
    <Tooltip.Root open={open} onOpenChange={setOpen}>
      <Tooltip.Trigger delay={200} closeDelay={100} render={cell} />
      <Tooltip.Portal>
        <Tooltip.Positioner className="z-[100]" sideOffset={6} side="left" align="start">
          <Tooltip.Popup
            className={cn(
              "z-[100] w-80 border border-border bg-overlay p-4 text-text-secondary outline-none",
              "duration-100 data-[instant]:duration-0",
              "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
            )}
          >
            <div className="truncate font-mono text-[13px] text-foreground">{domain}</div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className={cn(BADGE, "size-[22px] text-[12px]", REACH_STYLES[clamped])}>
                {clamped}
              </span>
              <span className="font-mono text-[22px] leading-none text-foreground tabular-nums">
                {typeof score === "number" ? score : "—"}
              </span>
              <span className="text-[12px]">/ 100 reach</span>
            </div>
            <div className="mt-1 text-[11px] text-text-tertiary">
              How loud the outlet is, not how trustworthy
            </div>
            {isLoading ? (
              <div className="mt-3 border-t border-border pt-3 font-mono text-[11px] text-text-tertiary">
                Loading…
              </div>
            ) : error ? (
              <div className="mt-3 flex items-center gap-3 border-t border-border pt-3 font-mono text-[11px] text-text-tertiary">
                <span>Couldn&apos;t load details</span>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="border border-border bg-elevated px-2 py-0.5 text-text-secondary hover:border-strong hover:text-foreground"
                >
                  retry
                </button>
              </div>
            ) : data ? (
              <ReachDetails data={data} visitsMonth={visitsMonth ?? null} />
            ) : null}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

type Raw = Record<string, unknown>;

function num(raw: Raw | undefined, key: string): number | null {
  const v = raw?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function ReachDetails({
  data,
  visitsMonth,
}: {
  data: DomainScoringDetail;
  visitsMonth: string | null;
}) {
  const raw = (provider: string): Raw | undefined =>
    (data.signals.find((s) => s.provider === provider)?.raw_value ?? undefined) as
      | Raw
      | undefined;
  const sw = raw("similarweb");
  const visits = num(sw, "visits");
  const monthly = (sw?.["monthly_visits"] ?? {}) as Record<string, number>;
  const months = Object.keys(monthly).sort().slice(-3);
  const countries = (Array.isArray(sw?.["top_countries"]) ? sw?.["top_countries"] : []) as {
    iso2: string;
    share: number;
  }[];
  const ilr = num(raw("dataforseo_ilr"), "rank");
  const etv = num(raw("dataforseo_etv"), "etv");
  const tranco = num(raw("tranco"), "rank");
  const globalRank = num(sw, "global_rank");
  const month = formatMonth((sw?.["snapshot_month"] as string | undefined) ?? visitsMonth);

  return (
    <>
      <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-[12px]">
        {visits !== null ? (
          <>
            <Row label="Visits / month" source="Similarweb" value={formatVisits(visits)} />
            {months.length > 1 && (
              <Row
                label={months.map((m) => formatMonth(m)?.slice(0, 3)).join(" · ")}
                value={months.map((m) => formatVisits(monthly[m])).join(" · ")}
                dim
              />
            )}
            {countries.length > 0 && (
              <Row
                label="Readers from"
                value={countries
                  .slice(0, 3)
                  .map((c) => `${iso2ToFlagEmoji(c.iso2)} ${Math.round(c.share * 100)}%`)
                  .join(" · ")}
                title={countries
                  .map((c) => `${countryName(c.iso2)} ${Math.round(c.share * 100)}%`)
                  .join(", ")}
              />
            )}
          </>
        ) : (
          etv !== null && (
            <Row label="Google search visits" source="DataForSEO" value={formatVisits(etv)} />
          )
        )}
        {ilr !== null && <Row label="Backlink authority" source="DataForSEO" value={`${ilr} / 1000`} />}
        {globalRank !== null ? (
          <Row label="Global rank" source="Similarweb" value={`#${globalRank.toLocaleString("en-US")}`} />
        ) : (
          tranco !== null && (
            <Row label="Global rank" source="Tranco" value={`#${tranco.toLocaleString("en-US")}`} />
          )
        )}
      </ul>
      <div className="mt-3 border-t border-border pt-2 text-[11px] leading-snug text-text-tertiary">
        Reach = 50% traffic + 50% backlink authority.
        {visits !== null
          ? ` Traffic from Similarweb${month ? `, ${month}` : ""}.`
          : " No Similarweb data for this outlet: traffic is estimated from Google search."}
      </div>
    </>
  );
}

function Row({
  label,
  source,
  value,
  dim,
  title,
}: {
  label: string;
  source?: string;
  value: string;
  dim?: boolean;
  title?: string;
}) {
  return (
    <li className="flex items-baseline justify-between gap-3" title={title}>
      <span className={cn(dim ? "pl-2 text-text-tertiary" : "text-text-secondary")}>
        {label}
        {source && <span className="ml-1 text-text-tertiary">{source}</span>}
      </span>
      <span
        className={cn(
          "shrink-0 font-mono tabular-nums",
          dim ? "text-text-tertiary" : "text-foreground",
        )}
      >
        {value}
      </span>
    </li>
  );
}
