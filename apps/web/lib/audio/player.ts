/**
 * The app's one audio player (plan 015, decision 8). Every story line and
 * every listening exercise plays through the same element, so a second tap
 * replaces the clip before it instead of talking over it, and the screen that
 * started a clip can stop it when the learner moves on.
 *
 * The browser facts behind the code below:
 * - Audio exists only in a browser. Next.js also runs this module on the
 *   server, so the element is made on the first tap, never at import.
 * - play() returns a promise. Pausing, or setting a new src, rejects the
 *   pending promise of the clip before with an AbortError. That is an
 *   interruption, not a failure, so a rejection is swallowed and changes
 *   nothing. Forgetting the clip there would make an impatient second tap
 *   cost a second download.
 * - A network failure after playback started rejects nothing. The element's
 *   error property is set instead, so the next tap sets src again.
 * - Old browsers return nothing from play(), hence the `?.`.
 *
 * A button that shows whether its clip is playing (the covers on the front
 * page) asks playing() and is told of changes through subscribe(): the two
 * halves React's useSyncExternalStore takes. The clip stops being "playing"
 * on stop(), when it ends by itself (the element's "ended" event), when it
 * cannot be loaded ("error"), and when the browser refuses to play it (a
 * rejection that is not an AbortError).
 */
let element: HTMLAudioElement | null = null;
/** The url the element was last given, or null when the next tap must set it again. */
let current: string | null = null;
/** The clip the visitor hears, or is about to once it has loaded; null when there is none. */
let heard: string | null = null;
const subscribers = new Set<() => void>();

function hear(url: string | null): void {
  if (url === heard) return;
  heard = url;
  for (const tell of [...subscribers]) tell();
}

/** The url of the clip that is playing, or null. */
export function playing(): string | null {
  return heard;
}

/** Be told each time playing() changes. Returns the way to unsubscribe. */
export function subscribe(onChange: () => void): () => void {
  subscribers.add(onChange);
  return () => {
    subscribers.delete(onChange);
  };
}

/** Play one clip. A clip that is already playing stops first: one element for the whole app. */
export function play(url: string): void {
  try {
    if (!element) {
      element = new Audio();
      element.addEventListener("ended", () => hear(null));
      element.addEventListener("error", () => hear(null));
    }
    element.pause();
    if (url !== current || element.error) {
      element.src = url;
      current = url;
    } else {
      // The same clip again: start it from the beginning without loading it again.
      element.currentTime = 0;
    }
    const started: Promise<void> | undefined = element.play();
    hear(url);
    started?.catch((reason: unknown) => {
      // An interruption (a pause, or a newer clip) is not a failure: whoever interrupted has already said what plays now.
      const interrupted = reason instanceof DOMException && reason.name === "AbortError";
      if (!interrupted && heard === url) hear(null);
    });
  } catch {
    // No Audio at all, or a broken element. Forget the clip, so the next tap starts clean.
    current = null;
    hear(null);
  }
}

/** Stop whatever is playing. Safe to call when nothing was ever played. */
export function stop(): void {
  try {
    element?.pause();
  } catch {
    // Nothing to stop.
  }
  hear(null);
}
