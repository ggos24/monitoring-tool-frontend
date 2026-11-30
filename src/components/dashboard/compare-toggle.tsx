"use client";

import { cn } from "@/lib/utils";
import { CONTROL } from "./toolbar";

/** The "vs previous period" switch of the Overview and Dashboards toolbars. */
export function CompareToggle({
  value,
  onChange,
  label = "vs previous period",
  title = "Show the change vs the previous period of the same length",
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      title={title}
      className={cn(CONTROL, value && "text-foreground")}
    >
      <span
        aria-hidden
        className={cn(
          "inline-flex h-3 w-6 items-center border border-strong p-px transition-colors duration-[var(--dur-base)]",
          value && "bg-elevated",
        )}
      >
        {/* The knob slides (12px of travel) instead of jumping sides. */}
        <span
          className={cn(
            "size-2 transition-[translate,background-color] duration-[var(--dur-base)]",
            value ? "translate-x-3 bg-foreground" : "bg-text-tertiary",
          )}
        />
      </span>
      {label}
    </button>
  );
}
