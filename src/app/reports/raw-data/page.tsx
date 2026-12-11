"use client";

import Link from "next/link";

import { TopBar } from "@/components/dashboard/top-bar";
import { Footer } from "@/components/dashboard/footer";
import { KickerLabel } from "@/components/ui/kicker-label";
import { ReportsNav } from "@/components/reports/reports-nav";

const DASHBOARDS = [
  {
    href: "/reports/raw-data/monthly",
    kicker: "Monthly",
    title: "Monthly report",
    text:
      "One month of coverage in Tier-1 media: the overall picture, what each query follows, " +
      "which media wrote, each query on its own with example articles. Saves as a PDF.",
  },
];

export default function RawDataPage() {
  return (
    <>
      <TopBar scope={null} />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-6">
        <div className="mb-4">
          <ReportsNav active="raw-data" />
        </div>
        <p className="mb-6 text-xs text-text-tertiary">
          Figures straight from the collected articles, with no AI summary.
        </p>
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {DASHBOARDS.map((d) => (
            <li key={d.href}>
              <Link
                href={d.href}
                className="group flex h-full flex-col border border-border bg-card p-5 transition-colors hover:border-strong"
              >
                <KickerLabel>{d.kicker}</KickerLabel>
                <span className="mt-3 text-base font-medium text-foreground">{d.title}</span>
                <span className="mt-2 text-xs text-text-secondary">{d.text}</span>
                <span className="mt-4 font-mono text-[11px] text-text-tertiary transition-colors group-hover:text-foreground">
                  Open ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}
