/**
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * Is this keystroke going into text?
 *
 * The canvas has single-letter shortcuts, so every global key handler has to
 * ask this before acting or typing "please" reaches for the Pen. It was
 * written out three times, and the fourth place — a KEYUP handler — forgot,
 * which is how pressing "p" in a comment box selected the Pen: the keydown was
 * ignored and the keyup was not.
 *
 * Works on a plain object as well as a real element, so the rule can be tested
 * without a DOM.
 */
interface KeyTarget {
  tagName?: string;
  isContentEditable?: boolean;
  closest?: (selector: string) => unknown;
}

const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

export function isTyping(target: EventTarget | KeyTarget | null | undefined): boolean {
  const el = target as KeyTarget | null | undefined;
  if (!el) return false;
  if (el.tagName && TYPING_TAGS.has(el.tagName.toUpperCase())) return true;
  if (el.isContentEditable) return true;
  // A click inside a rich-text editor lands on a child of the editable node,
  // which is not itself editable — ask the ancestors too.
  if (typeof el.closest === "function") {
    return el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') !== null;
  }
  return false;
}

/**
 * **Has the person selected words the browser is about to copy?**
 *
 * `isTyping` answers "is the caret in a field", which is a different
 * question and the one ⌘C used to ask. Selecting the text OF A COMMENT and
 * pressing ⌘C copied the selected ITEM instead: a rendered comment is a
 * `<p>`, not an input, so nothing was being "typed into" and the canvas
 * shortcut fired over the top of the most familiar gesture in the browser.
 *
 * The honest condition is whether the browser already has something to copy.
 * Canvas items carry `user-select: none`, so a live selection can only have
 * come from a panel — the Chat, a comment, a dialog — and in every one of
 * those the words are what somebody meant.
 *
 * Takes the selection as an argument so the rule can be tested without a DOM.
 */
export function hasTextSelection(selection?: { isCollapsed?: boolean; toString(): string } | null): boolean {
  const sel = selection === undefined ? globalThis.getSelection?.() : selection;
  if (!sel || sel.isCollapsed) return false;
  return sel.toString().trim() !== "";
}

/**
 * Does this keystroke cross a cover?
 *
 * A cover route (`itemPath` — FullScreen today, the workbench next)
 * hides the canvas without unmounting it, and Enter navigates there with the
 * selection intact. A canvas shortcut that fires underneath acts on things
 * nobody can see, against the exact item being viewed: Delete under full
 * screen deleted the thing on screen and landed on "that item is not on this
 * canvas any more". So while a cover is up, the page's key handler asks this
 * FIRST and drops whatever does not cross.
 *
 * Only ⌘K and ⌘O cross — the launcher, and the switcher that is its second
 * face, are deliberately open from anywhere: leaving for another canvas is
 * the one act that makes sense whatever is covering this one, and it acts on
 * nothing here. Esc is not decided here: a cover owns its own way home, bound in
 * capture phase so it answers before the canvas could. ⌘-arrows are the same
 * shape — full screen answers them itself (the next screen that way, still
 * full screen), in capture, so they never reach this gate. Everything else —
 * arrows, undo, zoom, tools, Delete — waits for the canvas to be visible.
 *
 * Takes a plain object as well as a real event, so the rule can be tested
 * without a DOM.
 */
interface CoverKey {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
}

export function crossesCover(e: CoverKey): boolean {
  const key = e.key.toLowerCase();
  return Boolean(e.metaKey || e.ctrlKey) && (key === "k" || key === "o");
}

const CLOSED_OVERLAY_ANCESTOR_SELECTOR =
  '[hidden], [inert], [aria-hidden="true"], [data-closed]';
const BLOCKING_OVERLAY_SELECTOR =
  '[role="dialog"]:not([aria-modal="false"]), [role="alertdialog"]:not([aria-modal="false"]), dialog[open], [role="menu"], [role="listbox"]';
const SPACE_INTERACTIVE_SELECTOR =
  'button, a[href], summary, [role="button"], [role="checkbox"], [role="combobox"], [role="link"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="radio"], [role="slider"], [role="switch"], [role="tab"]';

interface OverlayDoc {
  querySelectorAll(selector: string): Iterable<{
    hasAttribute?: (name: string) => boolean;
    closest?: (selector: string) => unknown;
  }>;
}

/**
 * True when a visible modal dialog, menu, or listbox is mounted — ignoring
 * `keepMounted` closed/hidden/inert portals (Stitch `inputGuards.ts`).
 */
export function hasOpenBlockingOverlay(doc?: OverlayDoc | null): boolean {
  const d = doc === undefined ? (typeof document !== "undefined" ? document : null) : doc;
  if (!d) return false;
  for (const el of d.querySelectorAll(BLOCKING_OVERLAY_SELECTOR)) {
    const closed =
      Boolean(el.hasAttribute?.("data-closed")) ||
      (typeof el.closest === "function" && el.closest(CLOSED_OVERLAY_ANCESTOR_SELECTOR) !== null);
    if (!closed) return true;
  }
  return false;
}

/**
 * Unified guard for bare `Space` shortcuts (pan / focus toggle): yields Space
 * to text inputs, native/ARIA interactive controls, and open blocking overlays.
 */
export function isSpaceKeyBlocked(
  target: EventTarget | KeyTarget | null | undefined,
  activeElement?: EventTarget | KeyTarget | null,
  doc?: OverlayDoc | null,
): boolean {
  const check = (node: EventTarget | KeyTarget | null | undefined): boolean => {
    if (!node) return false;
    if (isTyping(node)) return true;
    const el = node as KeyTarget;
    if (typeof el.closest === "function" && el.closest(SPACE_INTERACTIVE_SELECTOR) !== null) {
      return true;
    }
    return false;
  };
  const active =
    activeElement === undefined
      ? typeof document !== "undefined"
        ? document.activeElement
        : null
      : activeElement;
  if (check(target) || check(active)) return true;
  return hasOpenBlockingOverlay(doc);
}
