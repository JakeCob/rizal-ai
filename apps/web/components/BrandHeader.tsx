import { LanguagePicker } from "@/components/LanguagePicker";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { cn } from "@/lib/utils";

/**
 * The navy bar with the logo mark, the wordmark, the language picker and the
 * theme button (plan 016, D46). Home and the landing page share it (plan 017);
 * each passes the negative margins and padding that let the bar reach the
 * edges of its own column. Children go between the wordmark and the language
 * picker: the landing page puts its menu there.
 */
export function BrandHeader({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <header className={cn("brand-bar flex h-14 items-center justify-between", className)}>
      {/* The logo as the mark: the face and sun cut round from the owner's logo, 32px, before the wordmark; decoration only, so the h1 stays the name. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- a prerendered 32px asset with its own 1x and 2x files; next/image would add a request-time optimizer for nothing */}
      <img
        src="/logo/mark-64.png"
        srcSet="/logo/mark-64.png 1x, /logo/mark-128.png 2x"
        width={32}
        height={32}
        alt=""
        aria-hidden="true"
        decoding="async"
        className="mr-2 size-8 shrink-0 max-[359px]:hidden"
      />
      <h1 className="mr-auto font-script text-3xl leading-none text-gold min-[375px]:text-4xl">RizalAI</h1>
      {children}
      <LanguagePicker className="ml-2" />
      {/* The theme button (plan 013): the header's right end on every width. */}
      <ThemeToggle className="sm:ml-1" />
    </header>
  );
}
