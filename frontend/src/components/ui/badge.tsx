import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-extrabold transition-colors focus:outline-none",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[var(--primary-soft)] text-[var(--primary)]",
        secondary:
          "border-transparent bg-[var(--surface-2)] text-[var(--muted)]",
        outline: "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-2)]",
        success:
          "border-transparent bg-[var(--success-soft)] text-[var(--success)]",
        warning:
          "border-transparent bg-[var(--warning-soft)] text-[var(--warning)]",
        danger:
          "border-transparent bg-[var(--danger-soft)] text-[var(--danger)]",
        accent:
          "border-transparent bg-[var(--accent-soft)] text-[var(--accent)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  const dot =
    variant === "success" || variant === "warning" || variant === "danger";
  return (
    <span
      className={cn(
        badgeVariants({ variant }),
        "text-[11.5px]",
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          className="h-[5px] w-[5px] rounded-full bg-current"
          aria-hidden="true"
        />
      )}
      {props.children}
    </span>
  );
}

export { Badge, badgeVariants };
