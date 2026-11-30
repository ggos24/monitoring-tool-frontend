"use client";

import type { DateWindow } from "@/lib/period";
import type { ScopeParam } from "@/lib/types";
import { CampaignKpiGrid } from "@/components/dashboard/campaign-kpi-grid";
import { FavorabilityPanel } from "@/components/dashboard/favorability-panel";
import { TimelineChart } from "@/components/dashboard/timeline-chart";

const noop = () => {};

/**
 * The Overview's first screen (KPI cards, articles over time, good or bad
 * for Ukraine) for one scope, read-only: the same components and figures.
 */
export function QueryOverview({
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
  return (
    <>
      <CampaignKpiGrid
        compare={compare}
        scope={scope}
        win={win}
        country={country}
        fallback={
          <div className="border border-border bg-card px-5 py-6 font-mono text-xs text-text-tertiary">
            Campaign figures are not available on this backend.
          </div>
        }
      />
      <div className="print-keep grid grid-cols-1 gap-px border border-border bg-border lg:grid-cols-3">
        <div className="bg-card lg:col-span-2">
          <TimelineChart
            scope={scope}
            win={win}
            compare={compare}
            country={country}
            selection={null}
            onSelect={noop}
            interactive={false}
          />
        </div>
        <div className="bg-card">
          <FavorabilityPanel scope={scope} win={win} compare={compare} country={country} />
        </div>
      </div>
    </>
  );
}
