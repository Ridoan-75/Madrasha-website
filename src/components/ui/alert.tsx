import { cva, type VariantProps } from "class-variance-authority";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const alertVariants = cva("flex gap-3 rounded-sm border px-4 py-3 text-sm leading-relaxed", {
  variants: {
    tone: {
      info: "border-info-700/15 bg-info-50 text-info-700",
      success: "border-success-700/15 bg-success-50 text-success-700",
      warning: "border-warning-700/20 bg-warning-50 text-warning-700",
      danger: "border-danger-600/20 bg-danger-50 text-danger-700",
      neutral: "border-sand-200 bg-sand-50 text-sand-800",
    },
  },
  defaultVariants: { tone: "info" },
});

const icons = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: XCircle, neutral: Info };

export function Alert({
  tone = "info",
  title,
  children,
  className,
  action,
  role,
}: VariantProps<typeof alertVariants> & { title?: React.ReactNode; children?: React.ReactNode; className?: string; action?: React.ReactNode; role?: string }) {
  const Icon = icons[tone ?? "info"];
  return (
    <div className={cn(alertVariants({ tone }), className)} role={role ?? (tone === "danger" ? "alert" : "status")}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-[0.8125rem] opacity-95 [&_a]:underline">{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
