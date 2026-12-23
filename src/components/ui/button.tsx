import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-sm font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-55 [&_svg]:size-4 [&_svg]:shrink-0 select-none",
  {
    variants: {
      variant: {
        primary: "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 shadow-card",
        gold: "bg-gold-500 text-brand-950 hover:bg-gold-400 shadow-card",
        secondary: "bg-sand-100 text-sand-900 hover:bg-sand-200 border border-sand-200",
        outline: "border border-sand-300 bg-white text-sand-900 hover:bg-sand-50 hover:border-sand-400",
        ghost: "text-sand-800 hover:bg-sand-100",
        danger: "bg-danger-600 text-white hover:bg-danger-700 shadow-card",
        "danger-outline": "border border-danger-100 bg-white text-danger-700 hover:bg-danger-50",
        link: "text-brand-700 underline-offset-4 hover:underline px-0 h-auto",
        onDark: "border border-white/25 text-white hover:bg-white/10",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-6 text-base",
        icon: "size-10",
        "icon-sm": "size-9",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export function Button({ className, variant, size, asChild, loading, children, disabled, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {children}
        </>
      )}
    </Comp>
  );
}
