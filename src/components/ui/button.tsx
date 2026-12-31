import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-accent text-white hover:bg-ink",
        white: "bg-white text-ink hover:bg-white/90",
        outline:
          "border border-ink/15 bg-transparent text-ink hover:bg-ink/5",
        ghost: "text-ink hover:bg-ink/5",
        // Grün: zusagen oder abschliessen. Rot: stornieren oder löschen. Blau bleibt für alles andere.
        success: "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-700",
        danger: "bg-red-600 text-white hover:bg-red-700",
        dangerOutline: "border border-red-300 bg-white text-red-700 hover:border-red-600 hover:bg-red-50 focus-visible:ring-red-600",
        subtle: "bg-ink/5 text-ink hover:bg-ink/10",
      },
      size: {
        default: "h-12 px-5 text-sm",
        lg: "h-14 px-8 text-base",
        sm: "h-11 px-4 text-sm sm:h-9 sm:px-3 sm:text-xs",
        icon: "size-11 sm:size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

/** Kleiner Symbolknopf in Listen (Pfeile, Bearbeiten): 40 px Tippfläche, ab sm 32 px. */
const ICON_BUTTON =
  "inline-flex size-10 items-center justify-center rounded-md text-ink/60 hover:bg-ink/10 hover:text-ink disabled:opacity-25 aria-disabled:opacity-25 sm:size-8";

export { Button, buttonVariants, ICON_BUTTON };
