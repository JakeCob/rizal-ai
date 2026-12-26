import { cn } from "@/lib/utils";

type Tone = "primary" | "success" | "danger" | "plain";
type Size = "regular" | "small";

/**
 * The app's one button look (plan 014 E, D42): flat, with an ink border and,
 * on a filled button, a thin line printed inside it, like a plate in an old
 * book. A class string, so a Link can wear it as well as a button.
 */
export function printButton({ tone = "primary", size = "regular", className }: { tone?: Tone; size?: Size; className?: string } = {}) {
  return cn(
    "flex items-center justify-center rounded-[2px] border border-foreground text-center font-bold transition-[filter]",
    "active:brightness-90 disabled:cursor-not-allowed disabled:opacity-40",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    size === "regular" ? "min-h-13 px-5 text-base" : "min-h-11 px-4 text-sm",
    tone === "primary" && "bg-primary text-primary-foreground shadow-[inset_0_0_0_3px_var(--primary),inset_0_0_0_4px_var(--primary-foreground)]",
    tone === "success" && "bg-success text-on-success shadow-[inset_0_0_0_3px_var(--success),inset_0_0_0_4px_var(--on-success)]",
    tone === "danger" && "bg-danger text-on-danger shadow-[inset_0_0_0_3px_var(--danger),inset_0_0_0_4px_var(--on-danger)]",
    tone === "plain" && "bg-transparent text-foreground active:bg-muted",
    className,
  );
}

export function PrintButton({ tone, size, className, ...props }: { tone?: Tone; size?: Size } & React.ComponentProps<"button">) {
  return <button type="button" className={printButton({ tone, size, className })} {...props} />;
}
