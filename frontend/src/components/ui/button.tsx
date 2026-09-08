import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all duration-180 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-on-primary hover:bg-primary-hover active:scale-[.99]",
        outline:
          "bg-surface border border-border-strong text-text-2 hover:border-faint hover:bg-surface-2",
        ghost:
          "text-text-2 hover:bg-surface-2 hover:text-text",
        destructive:
          "bg-danger-soft text-danger hover:bg-danger/20",
        success:
          "bg-success-soft text-success shadow-none hover:bg-success-soft hover:transform-none",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 pt-[4px] pb-0 px-[18px] text-[13px] font-bold rounded-[var(--radius-ctrl)]",
        sm: "h-[34px] pt-[4px] pb-0 px-[13px] text-[12.5px] font-bold rounded-[9px]",
        lg: "h-12 pt-[4px] pb-0 px-6 text-sm font-bold rounded-[var(--radius-ctrl)]",
        icon: "h-10 w-10 p-0 rounded-[var(--radius-ctrl)]",
        "icon-sm": "h-[30px] w-[30px] p-0 rounded-[9px]",
        "icon-xs": "h-[28px] w-[28px] p-0 rounded-[8px]",
        full: "h-[46px] w-full pt-[4px] pb-0 px-[18px] text-[13.5px] font-bold rounded-[var(--radius-ctrl)]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
