"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api";
import type { CampaignCoverage, CoverageOutlet, ScopeParam, SourceCount } from "@/lib/types";

/** `www.Reuters.com` → `reuters.com` — the form /stats/sources returns. */
export function normDomain(domain: string | null | undefined): string {
  return (domain ?? "").toLowerCase().replace(/^www\./, "");
}

export type Outlet = {
  domain: string;
  /** Every domain its articles arrive under; [domain] on an older backend. */
  domains: string[];
  name: string;
  country: string | null;
};

/** Every tracked Tier-1 outlet (registry order), whatever GDELT sees of it. */
export function allOutlets(cov: CampaignCoverage | undefined): Outlet[] {
  if (!cov?.available) return [];
  const rows: CoverageOutlet[] = [
    ...(cov.outlets.visible ?? []),
    ...(cov.outlets.sparse ?? []),
    ...(cov.outlets.invisible ?? []),
  ];
  const seen = new Set<string>();
  const out: Outlet[] = [];
  for (const r of rows) {
    const domain = normDomain(r.domain);
    if (!domain || seen.has(domain)) continue;
    seen.add(domain);
    const domains = [...new Set([domain, ...(r.domains ?? []).map(normDomain)])].filter(Boolean);
    out.push({ domain, domains, name: r.name ?? domain, country: r.country_iso2 ?? null });
  }
  return out;
}

const LIMIT = 200; // /api/stats/sources caps `limit` at 200.

/** Articles per outlet in a window (every source, each article once). */
export function useOutletCounts(
  scope: ScopeParam | null,
  from: string,
  to: string,
  days: number,
  country: string | null,
  on = true,
) {
  return useQuery({
    queryKey: ["sources", scope, country, "all", "all", LIMIT, from, to],
    queryFn: () => apiClient.topSources(scope!, days, LIMIT, country, { date_from: from, date_to: to }),
    enabled: scope !== null && on,
    placeholderData: on ? keepPreviousData : undefined,
  });
}

export function countsByDomain(rows: SourceCount[] | undefined): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows ?? []) m.set(normDomain(r.domain), (m.get(normDomain(r.domain)) ?? 0) + r.count);
  return m;
}

/** Articles of one outlet: the sum over all its domains. */
export function outletCount(counts: Map<string, number>, outlet: Outlet): number {
  return outlet.domains.reduce((sum, d) => sum + (counts.get(d) ?? 0), 0);
}

/** One colour per query (globals.css `--query-N`): identity, never a verdict. */
const QUERY_COLORS = ["var(--query-1)", "var(--query-2)", "var(--query-3)"];
export function queryColor(index: number): string {
  return QUERY_COLORS[index % QUERY_COLORS.length];
}
