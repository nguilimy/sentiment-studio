import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors backdrop-blur-sm",
  {
    variants: {
      variant: {
        default: "border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300",
        secondary: "border-border bg-secondary/80 text-secondary-foreground",
        outline: "border-border text-foreground",
        positive:
          "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 shadow-[0_0_16px_-6px_rgba(16,185,129,0.6)]",
        neutral:
          "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300 shadow-[0_0_16px_-6px_rgba(245,158,11,0.5)]",
        negative:
          "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300 shadow-[0_0_16px_-6px_rgba(244,63,94,0.6)]",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}
