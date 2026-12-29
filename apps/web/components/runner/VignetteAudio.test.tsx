/**
 * Behaviors (plan 015, 35 and 36): a story line's play button.
 * - a tap plays that line's clip through the app's one player
 * - a line without a clip keeps a disabled button, and plays nothing
 * - leaving the story stops the clip; in a lesson that is the step from the
 *   last line to the end of the story (plan 019), so no line plays over the
 *   choice or the quiz
 * - the button's hit area is 44px, and its box is the 36px it was
 * - it shows when it is pressed and when it has the keyboard focus
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { play, stop } from "@/lib/audio/player";
import type { ApiClient } from "@/lib/api/client";
import { MOCK_LESSON } from "@/lib/api/fixtures";
import type { Beat, LessonOut } from "@/lib/types.generated";
import { Runner } from "./Runner";
import { VignettePlayer } from "./VignettePlayer";

// The player has its own tests (lib/audio/player.test.ts). Here: who calls it, with what, and when.
vi.mock("@/lib/audio/player");

const clip = (lineId: string) => `https://api.test/audio/${lineId}.mp3`;
/** The fixture has no clips: here every line gets one but the third. */
const BEATS: Beat[] = MOCK_LESSON.vignette.map((beat, i) => ({ ...beat, audio_url: i === 2 ? null : clip(beat.line_id) }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("a story line's play button", () => {
  it("plays that line's clip when it is tapped", async () => {
    const user = userEvent.setup();
    render(<VignettePlayer beats={BEATS} revealed={1} />);
    await user.click(screen.getByRole("button", { name: "Play line 2" }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith(clip("b2"));
    await user.click(screen.getByRole("button", { name: "Play line 1" }));
    expect(play).toHaveBeenLastCalledWith(clip("b1"));
  });

  it("stays disabled on a line without a clip, and plays nothing", async () => {
    const user = userEvent.setup();
    render(<VignettePlayer beats={BEATS} revealed={2} />);
    const button = screen.getByRole("button", { name: "Play line 3" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(play).not.toHaveBeenCalled();
  });

  it("stops the clip when the story is left", () => {
    const { unmount } = render(<VignettePlayer beats={BEATS} revealed={1} />);
    expect(stop).not.toHaveBeenCalled();
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("has a 44px hit area around a box that is still 36px", () => {
    render(<VignettePlayer beats={BEATS} revealed={0} />);
    const button = screen.getByRole("button", { name: "Play line 1" });
    // The box is h-9 w-9, 36px. Its ::before reaches 4px past each edge
    // (-inset-1) and a tap on it is a tap on the button: 36px plus 4px on
    // each side is the 44px SPEC.md asks of every tap target.
    expect(button).toHaveClass("relative", "before:absolute", "before:-inset-1", "before:content-['']");
    expect(button).toHaveClass("h-9", "w-9", "md:h-11", "md:w-11");
  });

  it("shows that it is pressed, and that it has the keyboard focus", () => {
    render(<VignettePlayer beats={BEATS} revealed={0} />);
    const button = screen.getByRole("button", { name: "Play line 1" });
    expect(button).toHaveClass("active:brightness-90");
    expect(button).toHaveClass("focus-visible:outline-2", "focus-visible:outline-offset-2", "focus-visible:outline-ring");
  });
});

describe("a story line in a lesson", () => {
  /** Calls that never answer: the runner must not need the network to move on. */
  const pending = () => new Promise<never>(() => {});
  const stalledApi: ApiClient = {
    getTree: pending,
    getLesson: pending,
    getMe: pending,
    getReflection: pending,
    postAttempt: pending,
    markRead: pending,
    completeLesson: pending,
    getReviewDue: pending,
    postReviewAnswer: pending,
  };
  const lesson: LessonOut = { ...MOCK_LESSON, vignette: BEATS };

  it("plays on when the lesson moves from a line to the next, exercise attached or not", async () => {
    const user = userEvent.setup();
    render(<Runner lesson={lesson} api={stalledApi} />);
    await user.click(screen.getByRole("button", { name: "Continue" })); // Line 2, which the first exercise is cut from.
    await user.click(screen.getByRole("button", { name: "Play line 2" }));
    expect(play).toHaveBeenLastCalledWith(clip("b2"));
    vi.mocked(stop).mockClear();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("button", { name: "Play line 3" })).toBeInTheDocument();
    expect(stop).not.toHaveBeenCalled();
  });

  it("stops when the story ends", async () => {
    const user = userEvent.setup();
    render(<Runner lesson={lesson} api={stalledApi} />);
    for (let i = 1; i < lesson.vignette.length; i++) await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: "Play line 4" }));
    expect(play).toHaveBeenLastCalledWith(clip("b4"));
    vi.mocked(stop).mockClear();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { level: 1, name: "You have read this chapter." })).toBeInTheDocument();
    expect(stop).toHaveBeenCalled();
  });
});
