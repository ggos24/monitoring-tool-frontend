import { cn } from "@/lib/utils";

/** One block of a dashboard; starts a new page in the PDF. */
export function ReportSection({
  title,
  note,
  children,
  className,
}: {
  title: string;
  note?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("report-section mb-10", className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-medium text-foreground">{title}</h2>
        {note && <span className="font-mono text-[11px] text-text-tertiary">{note}</span>}
      </div>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  );
}
