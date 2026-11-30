"use client";

import { useMemo, useState } from "react";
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
 * Save as PDF: every block is drawn as it looks on screen and becomes one
 * page (lib/report-pdf). Returns the state of the button.
 */
function useReportPdf(month: string) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const save = async () => {
    setState("busy");
    try {
      const { buildReportPdf } = await import("@/lib/report-pdf");
      const pdf = await buildReportPdf({
        title: () => document.querySelector<HTMLElement>(".report-title"),
        blocks: () => [...document.querySelectorAll<HTMLElement>(".report-section")],
      });
      pdf?.save(`ukraine-in-tier-1-media-${month}.pdf`);
      setState("idle");
    } catch (error) {
      console.error("PDF export failed", error);
      setState("failed");
    }
  };
  return { state, save };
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
  const pdf = useReportPdf(month);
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
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-6">
        <div className="report-head mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <div className="font-mono text-[11px] text-text-tertiary">
              <Link href="/dashboards" className="transition-colors hover:text-foreground">
                Dashboards
              </Link>{" "}
              / Monthly report
            </div>
            {/* The PDF's first page starts with this block. */}
            <div className="report-title mt-1">
              <h1 className="text-xl font-medium text-foreground">Ukraine in Tier-1 media, {monthLabel(month)}</h1>
              {!win.complete && (
                <p className="mt-1 font-mono text-[11px] text-warning">
                  The month is not over: figures cover {win.label}, compared with {win.prevLabel}.
                </p>
              )}
            </div>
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
              onClick={pdf.save}
              disabled={pdf.state === "busy"}
              title={
                pdf.state === "failed"
                  ? "The PDF could not be made. Try again."
                  : "Downloads the report as it looks on this screen, one block per page. Waits for all figures to load first."
              }
              className={cn(CONTROL, "text-foreground")}
            >
              <FileDown className="size-3.5" />
              {pdf.state === "busy" ? "Making PDF…" : pdf.state === "failed" ? "Failed, try again" : "Save as PDF"}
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
