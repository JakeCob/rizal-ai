"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Drawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { Chat, TALK_BOX_ID, TALK_LABEL_ID } from "./Chat";
import { flipCoin } from "./flip";
import { TALK_BUTTON_ID, talkHandle } from "./handle";
import { setTalkInPage, setTalkOpen, setTalkReady, useTalkPlaces } from "./marks";
import { PisoCoin } from "./PisoCoin";
import { TalkBoundary } from "./TalkBoundary";
import { ROOM_FOR_WINDOW, useMedia } from "./useMedia";

type Change = (open: boolean, details: Dialog.Root.ChangeEventDetails | Drawer.Root.ChangeEventDetails) => void;
/** After a change of form: where the focus was, so that it goes back there. */
type Resume = "box" | "window" | null;
type FormProps = { open: boolean; onOpenChange: Change; resume: Resume };

/** The window's foot rests this far above the round button's top, and its top stays this far under the bar at the top. */
const AIR = 16;
/** With that bar scrolled away, the window's top stays this far under the top of the screen. */
const ROOF = 48;

/**
 * The chat window (plan 023, D50), mounted once at the root of the app by
 * TalkHost.tsx and opened by the round button of whatever page is showing.
 *
 * It has two forms, and this component keeps what is common to both: whether
 * the window is open. A phone gets a sheet that rises from the foot of the
 * screen and holds the page behind it. A screen at least 768px wide and 480px
 * tall gets a small window above the round button that leaves the page
 * usable. Only one of the two is drawn at a time, chosen in code, so the page
 * never holds two dialogs; because the open state lives here and not in
 * either form, crossing that size with the window open keeps it open.
 *
 * Frontend notes for a reader who knows Python better:
 * - Both forms are Base UI parts given the same handle as the round button
 *   (handle.ts). `open` and `onOpenChange` make them "controlled": Base UI
 *   asks to open or close and says why (a press on the button, Escape, a
 *   press outside, a drag), and this component decides.
 * - The window does not read the page's address. It looks at the places for
 *   the round button that are in the page (marks.ts). A page with no place
 *   for the button has no window either: a lesson with its quiz and end
 *   screens, practice, and the Talk page, which shows the chat in the page.
 *   So the window closes when the last place is gone. When a place that was
 *   there is gone, its page is gone, and that closes the sheet: it covers the
 *   page, so after the browser's Back it would lie over a page the reader has
 *   not seen. The small window stays open from page to page.
 * - The conversation and what is half typed are kept outside these components
 *   (lib/talk/thread.ts), so neither a change of page nor a change of form
 *   loses them.
 * - The error boundary is put around the window here, inside the file that is
 *   fetched with the chat, so that the code every page loads does not carry it.
 */
export default function TalkWindow() {
  return (
    <TalkBoundary>
      <Window />
    </TalkBoundary>
  );
}

function Window() {
  const places = useTalkPlaces();
  const roomy = useMedia(ROOM_FOR_WINDOW);
  const [open, setOpen] = useState(false);
  const [resume, setResume] = useState<Resume>(null);
  // True from a press that opens until the coin's flip has ended (see `change` below).
  const flipping = useRef(false);
  // What the drawing before this one saw. Comparing while drawing, and setting state at once, is React's way
  // to react to a change of input without drawing the stale state first.
  const [seen, setSeen] = useState({ places, roomy });

  if (seen.places !== places || seen.roomy !== roomy) {
    setSeen({ places, roomy });
    // A place that was in the page and is not any more: the page it stood in has gone. A place that arrives
    // beside another (the contents page's second one, once its list has loaded) is not a change of page.
    const pageGone = [...seen.places].some((place) => !places.has(place));
    if (open && (places.size === 0 || (pageGone && !roomy))) {
      setOpen(false);
    } else if (open && seen.roomy !== roomy) {
      // The other form is about to be drawn in this one's place. The old one is still in the page at this
      // moment, so the browser can say whether the reader was typing.
      setResume(document.activeElement?.id === TALK_BOX_ID ? "box" : "window");
    }
  }
  if (!open && resume !== null) setResume(null);

  // The round button is drawn only while this mark is up (marks.ts). A component's layout effect runs after
  // those of the parts inside it, so by now the dialog below is listening on the handle, and a press on the
  // button will be heard.
  useLayoutEffect(() => {
    setTalkReady(true);
    return () => setTalkReady(false);
  }, []);

  // The front page's button needs to know that the window is open (TalkButton.tsx).
  useEffect(() => {
    setTalkOpen(open);
    return () => setTalkOpen(false);
  }, [open]);

  const change: Change = (next, details) => {
    // An Escape that another control already used is not ours. The language menu marks the Escape that closes
    // it (components/LanguagePicker.tsx): the menu closes, the window stays, and the next Escape closes the window.
    if (!next && details.reason === "escape-key" && details.event.defaultPrevented) {
      details.cancel();
      return;
    }
    // A press on the round button flips its coin (plan 028, flip.ts). The window opens when the flip has ended,
    // about a third of a second later: on a phone the sheet would cover the coin at once and the flip would not
    // be seen. A second press during the flip starts nothing. With no flip to wait for (reduced motion asked
    // for, or a browser that cannot animate) the window opens at once. Closing never waits.
    if (details.reason === "trigger-press") {
      if (flipping.current) return;
      const flip = flipCoin();
      if (next && flip) {
        flipping.current = true;
        void flip.then(() => {
          flipping.current = false;
          setOpen(true);
        });
        return;
      }
    }
    setOpen(next);
  };

  const Form = roomy ? Corner : Sheet;
  return <Form open={open} onOpenChange={change} resume={resume} />;
}

/**
 * Where the focus goes when the window opens. After a touch it goes to the
 * window itself: in the text box it would raise the phone's keyboard over
 * half the chat before the reader has read a word. After a key or a mouse it
 * goes to the text box, so typing can start. After a change of form it goes
 * back to where it was.
 */
function firstFocus(popup: React.RefObject<HTMLDivElement | null>, resume: Resume) {
  return (how: string) => {
    const box = document.getElementById(TALK_BOX_ID);
    if (resume) return resume === "box" ? box : popup.current;
    return how === "touch" || how === "pen" ? popup.current : (box ?? popup.current);
  };
}

/** The window's top line in both forms: its title, which is the dialog's name, and the close button, 44px for a thumb. */
function Header({ Title, Close }: { Title: React.ElementType; Close: React.ElementType }) {
  const t = useT();
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 pr-1 pl-4">
      {/* Piso's coin beside the title (plan 029): the one the reader is talking to. No taller than the close button, so the header keeps its height. */}
      <div className="flex min-w-0 items-center gap-2">
        <PisoCoin mark={false} className="size-7 shrink-0" />
        <Title className="font-serif text-lg leading-tight font-bold">{t.talkTitle}</Title>
      </div>
      <Close
        aria-label={t.talkClose}
        className="flex size-11 shrink-0 items-center justify-center rounded-[2px] text-foreground focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring"
      >
        <X aria-hidden="true" className="size-5" />
      </Close>
    </div>
  );
}

// Both forms are a container named "talk" whose height the chat's two top lines ask about (Chat.tsx): in a short
// window they are set smaller. The height counted is the room inside, without the keyboard's share.
const CONTAINER = "[container-name:talk] [container-type:size]";

/**
 * The small window, from 768 by 480px. A Base UI Dialog that is not modal:
 * the page behind stays usable, so there is no backdrop, and a press on the
 * page does not close it (disablePointerDismissal; it would close at every
 * click of a reader who is using the page and the chat side by side). Escape,
 * its close button and the round button close it.
 *
 * Its place is taken from the round button's box, not from the window's
 * corner: its right edge on the button's right edge and its foot 16px above
 * the button's top. The button is in the page's flow, so from 768 to 1279px
 * it is inside the framed card, and at a page's end it rises with the foot
 * menu; a window fixed to the screen's corner would be outside the card and
 * would end up over the button. With no button in the page it rests at the
 * bottom right of the screen.
 *
 * It is 32rem tall where there is room. Its top never passes a line 1rem
 * under the bar at the top of the page while any of that bar is on screen
 * (always, from 1280px, where the bar stays), so the language menu and the
 * theme button stay in reach with the chat open; on a short screen the
 * window is shorter instead.
 *
 * z-25 puts it above the round button (20) and below the bar at the top from
 * 1280px (30) and the language menu (40), which can reach down into it.
 */
function Corner({ open, onOpenChange, resume }: FormProps) {
  const popup = useRef<HTMLDivElement | null>(null);
  const follow = useFollowButton(popup);
  return (
    <Dialog.Root handle={talkHandle} triggerId={TALK_BUTTON_ID} open={open} onOpenChange={onOpenChange} modal={false} disablePointerDismissal>
      <Dialog.Portal>
        <Dialog.Popup
          ref={follow}
          data-talk="window"
          data-form="corner"
          aria-describedby={TALK_LABEL_ID}
          initialFocus={firstFocus(popup, resume)}
          // --talk-x, --talk-y and --talk-roof are written by useFollowButton: the button's right edge, the line
          // 16px above its top, and the line the window's top may not pass, all measured from the screen's top
          // left. "100% minus that" turns the first two into the distances from the right and from the foot that
          // a fixed element is placed by, and the height never passes the room between the last two.
          className={`${CONTAINER} fixed right-[calc(100%-var(--talk-x,calc(100%-1rem)))] bottom-[calc(100%-var(--talk-y,calc(100%-1rem)))] z-25 flex h-[32rem] max-h-[calc(var(--talk-y,calc(100%-1rem))-var(--talk-roof,3rem))] w-96 max-w-[calc(100%-2rem)] flex-col rounded-[2px] border border-foreground bg-popover pt-1 text-popover-foreground shadow-[3px_4px_0_var(--bar-shadow)] transition-[opacity,translate] duration-150 data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0 print:hidden`}
        >
          <Header Title={Dialog.Title} Close={Dialog.Close} />
          <Chat />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * Keeps the small window's place tied to the round button's box, and its top
 * under the bar at the top of the page. Both move: the button sticks to the
 * foot of the screen, rises with the foot menu at a page's end, is another
 * element on the next page, and shifts when the window is resized or the
 * page's content arrives; the bar scrolls away under 1280px and stays from
 * there. No single event covers all of that, so while the window is in the
 * page the two boxes are read once per frame (requestAnimationFrame runs just
 * before the browser paints) and written to the window as CSS variables, only
 * when something has changed.
 *
 * The returned function is a "ref callback": React calls it with the window's
 * element when it enters the page, which is before the first paint, so the
 * window is never seen in the wrong place, and with null when it leaves.
 */
function useFollowButton(popup: React.RefObject<HTMLDivElement | null>) {
  const frame = useRef(0);
  return useCallback(
    (element: HTMLDivElement | null) => {
      popup.current = element;
      // The Talk page waits on this mark before it draws its own chat (marks.ts).
      setTalkInPage(element !== null);
      cancelAnimationFrame(frame.current);
      if (!element) return;
      let written = "";
      const place = () => {
        const button = document.getElementById(TALK_BUTTON_ID)?.getBoundingClientRect();
        // The page's bar is the first header of the document (SiteHeader). Scrolled away, its foot is above the screen.
        const bar = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
        const roof = Math.max(ROOF, bar + AIR);
        const next = button ? `${button.right}px ${button.top - AIR}px ${roof}px` : `- - ${roof}px`;
        if (next !== written) {
          written = next;
          const [x, y] = next.split(" ");
          if (button) {
            element.style.setProperty("--talk-x", x);
            element.style.setProperty("--talk-y", y);
          } else {
            element.style.removeProperty("--talk-x");
            element.style.removeProperty("--talk-y");
          }
          element.style.setProperty("--talk-roof", `${roof}px`);
        }
        frame.current = requestAnimationFrame(place);
      };
      place();
    },
    [popup],
  );
}

/**
 * The sheet, on a phone and on any screen too small for the small window. A
 * Base UI Drawer: a modal dialog that rises from the foot of the screen and
 * can be dragged down to close. Modal means the page behind does not scroll
 * or take presses and is hidden from screen readers until it closes. The
 * close button, a press outside and Escape close it too.
 *
 * Frontend notes for a reader who knows Python better:
 * - Drawer.VirtualKeyboardProvider watches the phone's on-screen keyboard and
 *   gives its height as the CSS variable --drawer-keyboard-inset on the
 *   Viewport. A phone lays the keyboard over the page without telling the
 *   layout, so a text box at the foot of a sheet would be behind it. The
 *   sheet's bottom padding is that inset, which lifts everything in it above
 *   the keyboard; with the keyboard down it is the phone's safe area. The
 *   variable is absent until the keyboard first shows, hence the 0px fallback.
 * - Drawer.Viewport is the layer the sheet is laid out in, and it stops the
 *   stray touch movements that would otherwise drag the page behind on an
 *   iPhone. The sheet's height is a percent of that layer, never vh or dvh:
 *   those change as Safari's bars slide, and the sheet would jump.
 * - The sheet is 85 percent of the layer, or 26rem where that is more, and
 *   grows by the keyboard's height when it shows, up to 1rem under the top:
 *   with the keyboard up a small phone has about 240px left for the title,
 *   the label, the conversation and the text box.
 * - The backdrop is not blurred: a blurred layer the size of the screen repaints
 *   on every frame of the drag on a cheap phone.
 * - The transform follows the finger while the sheet is dragged
 *   (--drawer-swipe-movement-y), and the starting and ending styles slide it
 *   in and out in 200ms.
 */
function Sheet({ open, onOpenChange, resume }: FormProps) {
  const popup = useRef<HTMLDivElement | null>(null);
  // A ref callback: React calls it with the sheet's element when it enters the page and with null when it has
  // left, which is after its slide down. The Talk page waits on this mark before it draws its own chat (marks.ts).
  const inPage = useCallback((element: HTMLDivElement | null) => {
    popup.current = element;
    setTalkInPage(element !== null);
  }, []);
  return (
    // The handle was made by Dialog.createHandle; a Drawer is a dialog underneath and takes the same one.
    <Drawer.Root handle={talkHandle as unknown as Drawer.Handle<unknown>} triggerId={TALK_BUTTON_ID} open={open} onOpenChange={onOpenChange}>
      <Drawer.VirtualKeyboardProvider>
        <Drawer.Portal>
          <Drawer.Backdrop
            data-talk="backdrop"
            className="fixed inset-0 z-50 min-h-dvh bg-overlay opacity-[calc(1-var(--drawer-swipe-progress))] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0 print:hidden"
          />
          <Drawer.Viewport data-talk="viewport" className="fixed inset-0 z-50 flex touch-none items-end justify-center print:hidden">
            <Drawer.Popup
              ref={inPage}
              data-talk="window"
              data-form="sheet"
              aria-describedby={TALK_LABEL_ID}
              initialFocus={firstFocus(popup, resume)}
              className={`${CONTAINER} relative flex h-[min(calc(100%-1rem),calc(max(85%,26rem)+var(--drawer-keyboard-inset,0px)))] w-full max-w-2xl touch-none flex-col rounded-t-3xl border border-b-0 border-foreground bg-popover pb-[max(env(safe-area-inset-bottom,0px),var(--drawer-keyboard-inset,0px))] text-popover-foreground [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-200 data-ending-style:[transform:translateY(100%)] data-starting-style:[transform:translateY(100%)] data-swiping:duration-0 data-swiping:select-none`}
            >
              {/* The small bar that says "this can be dragged". Decoration: the close button is the named way out. */}
              <span aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border [@media(max-height:30rem)]:hidden" />
              <Header Title={Drawer.Title} Close={Drawer.Close} />
              <Chat Body={Drawer.Content} />
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.VirtualKeyboardProvider>
    </Drawer.Root>
  );
}
