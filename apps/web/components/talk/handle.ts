"use client";

import { Dialog } from "@base-ui/react/dialog";

/**
 * What ties the round button to the chat window (plan 023).
 *
 * The button is in the page and the window is at the root of the app, so the
 * window is not drawn around its button as a dialog usually is. Base UI, the
 * dialog library, has a "handle" for that: the button (a Dialog.Trigger) and
 * the window (a Dialog.Root or a Drawer.Root) are each given this one object,
 * and through it the button opens the window, says whether it is open, and
 * gets the focus back when it closes.
 *
 * Only the parts loaded on demand import this file (TalkButton.tsx and
 * TalkWindow.tsx): it brings the dialog library with it.
 */
export const talkHandle = Dialog.createHandle();

/**
 * The round button's id, the same on every page. Each page draws a button of
 * its own, and to the dialog a button is known by its id: with one id, the
 * button of a page the reader has just arrived at is "the button" at once. It
 * says the window is open, closes it with one press, and takes the focus when
 * the window closes. With an id per page the window would keep pointing at a
 * button that is gone. So there is never more than one in a page.
 */
export const TALK_BUTTON_ID = "talk-button";
