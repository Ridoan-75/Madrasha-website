import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-xs px-1.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wide leading-4 [&:lang(bn)]:normal-case [&:lang(bn)]:tracking-normal [&:lang(bn)]:text-xs [&_svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "bg-sand-100 text-sand-700 ring-1 ring-inset ring-sand-200",
        brand: "bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-100",
        gold: "bg-gold-50 text-gold-800 ring-1 ring-inset ring-gold-200",
        success: "bg-success-50 text-success-700 ring-1 ring-inset ring-success-700/15",
        warning: "bg-warning-50 text-warning-700 ring-1 ring-inset ring-warning-700/15",
        danger: "bg-danger-50 text-danger-700 ring-1 ring-inset ring-danger-600/15",
        info: "bg-info-50 text-info-700 ring-1 ring-inset ring-info-700/15",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
