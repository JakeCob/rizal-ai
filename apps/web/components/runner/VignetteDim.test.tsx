/**
 * Behavior (plan 013 G): an earlier beat dims its speaker, play button and
 * Tagalog line to --dim, and its English gloss, which is already muted, only
 * to --dim-gloss, so the gloss keeps 3:1 (the pair is in contrast.test.ts).
 * The current beat is not dimmed. The story's final beat keeps the larger
 * scroll margin that also clears the garland under it.
 */
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MOCK_LESSON } from "@/lib/api/fixtures";
import { VignettePlayer } from "./VignettePlayer";

describe("VignettePlayer dimming", () => {
  it("dims an earlier beat's Tagalog to --dim and its gloss to --dim-gloss", () => {
    const { container } = render(<VignettePlayer beats={MOCK_LESSON.vignette} revealed={1} vocab={[]} />);
    const [earlier, current] = [...container.querySelectorAll('ol[aria-label="Story"] > li')];
    expect(earlier).toHaveAttribute("data-dimmed", "true");
    expect(earlier).not.toHaveClass("opacity-(--dim)");
    expect(earlier.querySelector('p[lang="tl"]')).toHaveClass("opacity-(--dim)");
    expect(earlier.querySelector('p[lang="en"]')).toHaveClass("opacity-(--dim-gloss)");
    expect(earlier.querySelector("button")).toHaveClass("opacity-(--dim)");
    expect(current.querySelector('p[lang="tl"]')).toHaveClass("opacity-100");
    expect(current.querySelector('p[lang="en"]')).toHaveClass("opacity-100");
  });

  it("gives only the final beat the larger scroll margin", () => {
    const last = MOCK_LESSON.vignette.length - 1;
    const { container } = render(<VignettePlayer beats={MOCK_LESSON.vignette} revealed={last} vocab={[]} />);
    const items = [...container.querySelectorAll('ol[aria-label="Story"] > li')];
    expect(items.at(-1)).toHaveClass("scroll-mb-44", "md:scroll-mb-52");
    for (const li of items.slice(0, -1)) expect(li).toHaveClass("scroll-mb-28", "md:scroll-mb-36");
  });
});
