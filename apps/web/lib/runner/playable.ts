import type { ExerciseOut } from "@/lib/types.generated";

/**
 * False for a listen_tap with no audio: it can only be guessed, so the runner
 * skips it. The API leaves it out of the score and the review queue the same
 * way (is_playable in lessons/service.py, plan 014 C).
 */
export function isPlayable(item: ExerciseOut): boolean {
  return item.exercise.type !== "listen_tap" || Boolean(item.exercise.audio_url);
}
