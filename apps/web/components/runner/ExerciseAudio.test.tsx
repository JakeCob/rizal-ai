/**
 * Behaviors (plan 015, 35): the play button of a listening exercise.
 * - a tap plays the exercise's clip through the app's one player
 * - leaving the exercise stops the clip
 * - without a clip the button is disabled and plays nothing
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { play, stop } from "@/lib/audio/player";
import { MOCK_LESSON } from "@/lib/api/fixtures";
import type { ListenTap } from "@/lib/types.generated";
import { ExerciseView } from "./ExerciseView";

// The player has its own tests (lib/audio/player.test.ts). Here: who calls it, with what, and when.
vi.mock("@/lib/audio/player");

const CLIP = "https://api.test/audio/ex3.mp3";

/** The fixture's listening exercise, with the given clip or with none. */
function listenTap(audio_url: string | null): ListenTap {
  const found = MOCK_LESSON.exercises.map((e) => e.exercise).find((e): e is ListenTap => e.type === "listen_tap");
  if (!found) throw new Error("no listening exercise in the fixture");
  return { ...found, audio_url };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("a listening exercise's play button", () => {
  it("plays the exercise's clip when it is tapped", async () => {
    const user = userEvent.setup();
    render(<ExerciseView exercise={listenTap(CLIP)} disabled={false} onResponse={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Play audio" }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith(CLIP);
  });

  it("stops the clip when the exercise is left", () => {
    const { unmount } = render(<ExerciseView exercise={listenTap(CLIP)} disabled={false} onResponse={vi.fn()} />);
    expect(stop).not.toHaveBeenCalled();
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("is disabled without a clip, and plays nothing", async () => {
    const user = userEvent.setup();
    render(<ExerciseView exercise={listenTap(null)} disabled={false} onResponse={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Play audio" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(play).not.toHaveBeenCalled();
  });
});
