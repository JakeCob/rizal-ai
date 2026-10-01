import { cn } from "@/lib/utils";
import { Sampaguita } from "./Sampaguita";

/**
 * A printed garland divider (plan 013, D40): two thin rules with a sampaguita
 * garland strand between them, in the ink at 70 percent. The garland is
 * 96x28 on phones and 120x34 from lg. Decorative, so the whole row is
 * aria-hidden, and data-motif lets the layout gate hold it to its own box.
 */
export function Divider({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" data-motif="divider" className={cn("flex h-7 items-center gap-3 lg:h-[34px]", className)}>
      <span className="flex-1 border-t border-border" />
      <Sampaguita className="h-7 w-24 shrink-0 text-foreground/70 lg:h-[34px] lg:w-[120px]" />
      <span className="flex-1 border-t border-border" />
    </div>
  );
}
