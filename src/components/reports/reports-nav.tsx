import Link from "next/link";

import { cn } from "@/lib/utils";

type ReportsSection = "summaries" | "raw-data";

// Two kinds of report: AI summaries of the coverage (/reports) and figures
// straight from the data, no AI (/reports/raw-data, ex-/dashboards).
const SECTIONS: Array<{ id: ReportsSection; label: string; href: string }> = [
  { id: "summaries", label: "AI summaries", href: "/reports" },
  { id: "raw-data", label: "Raw data", href: "/reports/raw-data" },
];

export function ReportsNav({ active }: { active: ReportsSection }) {
  return (
    <nav aria-label="Report types" className="inline-flex border border-border bg-card p-0.5">
      {SECTIONS.map((s) => (
        <Link
          key={s.id}
          href={s.href}
          aria-current={s.id === active ? "page" : undefined}
          className={cn(
            "px-3 py-1.5 font-mono text-xs transition-colors",
            s.id === active ? "bg-elevated text-foreground" : "text-text-tertiary hover:text-foreground",
          )}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
