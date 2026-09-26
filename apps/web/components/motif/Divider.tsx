import { cn } from "@/lib/utils";
import { Sampaguita } from "./Sampaguita";

/**
 * A printed garland divider (plan 013, D40): two thin rules with a sampaguita
 * garland strand between them, in the ink at 70 percent. 24px tall on phones,
 * 28 from lg. Decorative, so the whole row is aria-hidden, and data-motif lets
 * the layout gate hold it to its own box.
 */
export function Divider({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" data-motif="divider" className={cn("flex h-6 items-center gap-3 lg:h-7", className)}>
      <span className="flex-1 border-t border-border" />
      <Sampaguita className="h-5 w-10 shrink-0 text-foreground/70 lg:h-6 lg:w-12" />
      <span className="flex-1 border-t border-border" />
    </div>
  );
}
