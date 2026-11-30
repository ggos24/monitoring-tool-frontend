"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, FileDown } from "lucide-react";

import { apiClient } from "@/lib/api";
import { monthLabel, monthOf, monthWindow, shiftMonth } from "@/lib/month";
import { isCampaignGroupName } from "@/lib/narrative-rules";
import type { NarrativeRules } from "@/lib/types";
import { todayUtc } from "@/lib/period";
import { cn } from "@/lib/utils";
import { TopBar } from "@/components/dashboard/top-bar";
import { Footer } from "@/components/dashboard/footer";
import { CompareToggle } from "@/components/dashboard/compare-toggle";
import { CountryFilter } from "@/components/dashboard/country-filter";
import { CONTROL } from "@/components/dashboard/toolbar";
import { useCampaignCoverage } from "@/components/dashboard/campaign-data";
import { allOutlets, queryColor } from "@/components/dashboards/data";
import { CountriesTable } from "@/components/dashboards/countries-table";
import { MediaCoverage } from "@/components/dashboards/media-coverage";
import { QueriesExplained } from "@/components/dashboards/queries-explained";
import { QueryExamples } from "@/components/dashboards/query-examples";
import { QueryOverview } from "@/components/dashboards/query-overview";
import { ReportSection } from "@/components/dashboards/report-section";

/** Words that put an article into the query: key phrases and group terms. */
function queryTerms(rules: NarrativeRules): string[] {
  return [...rules.key_phrases, ...rules.brand_names, ...rules.word_groups.flatMap((g) => g.terms)];
}

/**
 * Save as PDF. Charts measure their box on screen, so the report first takes
 * the printed width, waits for them to redraw, then opens the print dialog.
 */
function usePrintReport() {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    return () => window.removeEventListener("afterprint", done);
  }, []);
  useEffect(() => {
    if (!printing) return;
    const t = window.setTimeout(() => window.print(), 600);
    return () => window.clearTimeout(t);
  }, [printing]);
  return { printing, print: () => setPrinting(true) };
}

/** The last finished month: a report is read once its month is over. */
function defaultMonth(today: string): string {
  const current = monthOf(today);
  return monthWindow(current, today).complete ? current : shiftMonth(current, -1);
}

export default function MonthlyReportPage() {
  const today = todayUtc();
  const [month, setMonth] = useState(() => defaultMonth(today));
  const [country, setCountry] = useState<string | null>(null);
  const [compare, setCompare] = useState(true);
  const { printing, print } = usePrintReport();
  const win = useMemo(() => monthWindow(month, today), [month, today]);
  const isLatest = month === monthOf(today);

  const groups = useQuery({ queryKey: ["topic-groups"], queryFn: apiClient.topicGroups });
  const narratives = useQuery({
    queryKey: ["narratives"],
    queryFn: apiClient.narratives,
    staleTime: 5 * 60_000,
  });
  const coverage = useCampaignCoverage();

  // "All queries" = the Campaign group; its member queries, in group order.
  const group = groups.data?.find((g) => isCampaignGroupName(g.name)) ?? null;
  const groupScope = group ? { group_id: group.id } : null;
  const queries = useMemo(() => {
    const list = (narratives.data?.narratives ?? []).filter((n) => n.is_active);
    if (!group) return [];
    return group.topic_ids
      .map((id) => list.find((n) => n.topic_id === id))
      .filter((n): n is NonNullable<typeof n> => !!n);
  }, [narratives.data, group]);
  const queryRefs = useMemo(() => queries.map((q) => ({ id: q.topic_id, name: q.name })), [queries]);
  const outletNames = useMemo(
    () => new Map(allOutlets(coverage.data).flatMap((o) => o.domains.map((d) => [d, o.name] as const))),
    [coverage.data],
  );

  const missing = groups.isSuccess && narratives.isSuccess && (!group || queries.length === 0);

  return (
    <>
      <div className="contents print:hidden">
        <TopBar scope={groupScope} />
      </div>
      {/* Landscape pages for this report only (the global @page is portrait). */}
      <style>{"@media print { @page { size: A4 landscape; margin: 10mm; } }"}</style>
      <main className={cn("dashboard-print mx-auto w-full max-w-[1440px] flex-1 px-5 py-6", printing && "is-printing")}>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <div className="font-mono text-[11px] text-text-tertiary print:hidden">
              <Link href="/dashboards" className="transition-colors hover:text-foreground">
                Dashboards
              </Link>{" "}
              / Monthly report
            </div>
            <h1 className="mt-1 text-xl font-medium text-foreground">
              Ukraine in Tier-1 media, {monthLabel(month)}
            </h1>
            {!win.complete && (
              <p className="mt-1 font-mono text-[11px] text-warning">
                The month is not over: figures cover {win.label}, compared with {win.prevLabel}.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <div className="flex">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className={cn(CONTROL, "px-2")}
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <span className={cn(CONTROL, "-mx-px min-w-36 justify-center text-foreground hover:border-strong")}>
                {monthLabel(month)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                disabled={isLatest}
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                className={cn(CONTROL, "px-2")}
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
            {groupScope && <CountryFilter scope={groupScope} win={win} value={country} onChange={setCountry} />}
            <CompareToggle
              value={compare}
              onChange={setCompare}
              label="vs previous month"
              title={`Show the change vs ${win.prevLabel}`}
            />
            <button
              type="button"
              onClick={print}
              disabled={printing}
              title="Opens the print dialog: choose “Save as PDF”"
              className={cn(CONTROL, "text-foreground")}
            >
              <FileDown className="size-3.5" />
              {printing ? "Preparing…" : "Save as PDF"}
            </button>
          </div>
        </div>

        {missing ? (
          <div className="border border-border bg-card px-5 py-16 text-center">
            <p className="font-mono text-xs text-text-tertiary">
              This report needs the Campaign query group. Set it up in Settings.
            </p>
          </div>
        ) : (
          <>
            <ReportSection title="All queries" note={win.label}>
              <QueryOverview scope={groupScope} win={win} compare={compare} country={country} />
              <CountriesTable scope={groupScope} win={win} compare={compare} country={country} />
            </ReportSection>

            <ReportSection title="What we track and how articles are chosen" note={`${queries.length} queries`}>
              <QueriesExplained groupScope={groupScope} queries={queries} win={win} country={country} />
            </ReportSection>

            <ReportSection title="Which media wrote about our queries" note={win.label}>
              <MediaCoverage
                groupScope={groupScope}
                queries={queryRefs}
                win={win}
                compare={compare}
                country={country}
              />
            </ReportSection>

            {queries.map((q, i) => (
              <ReportSection
                key={q.topic_id}
                title={q.name}
                note={`Query ${i + 1} · ${win.label}`}
                color={queryColor(i)}
              >
                <QueryOverview scope={{ topic_id: q.topic_id }} win={win} compare={compare} country={country} />
                <QueryExamples
                  topicId={q.topic_id}
                  win={win}
                  country={country}
                  outletNames={outletNames}
                  color={queryColor(i)}
                  terms={queryTerms(q.rules)}
                />
              </ReportSection>
            ))}
          </>
        )}
      </main>
      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}
