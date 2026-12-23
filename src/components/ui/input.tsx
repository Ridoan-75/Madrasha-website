import { cn } from "@/lib/utils";

export const controlClass =
  "block w-full rounded-sm border border-sand-300 bg-white px-3 text-[0.9375rem] text-ink shadow-[inset_0_1px_0_rgb(23_21_17/0.02)] transition-colors placeholder:text-sand-400 hover:border-sand-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-sand-100 disabled:text-sand-500 aria-[invalid=true]:border-danger-600 aria-[invalid=true]:ring-danger-600/15";

export function Input({ className, type = "text", ...props }: React.ComponentProps<"input">) {
  return <input type={type} className={cn(controlClass, "h-10", type === "file" && "h-auto py-2", className)} {...props} />;
}

export function Textarea({ className, rows = 4, ...props }: React.ComponentProps<"textarea">) {
  return <textarea rows={rows} className={cn(controlClass, "py-2.5 leading-relaxed", className)} {...props} />;
}

/** Native select: best keyboard, screen reader and mobile behaviour; never clipped. */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={cn(controlClass, "h-10 appearance-none pe-9", className)} {...props}>
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-sand-500"
        fill="currentColor"
      >
        <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" />
      </svg>
    </div>
  );
}

export function Checkbox({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <input
      type="checkbox"
      className={cn("size-[1.125rem] shrink-0 rounded-xs border-sand-400 accent-brand-700 focus-visible:outline-2", className)}
      {...props}
    />
  );
}
