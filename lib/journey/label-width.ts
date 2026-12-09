// The board's extras around a stop label's measured text: padding and gaps, the book icon, the tag.
const PADDING = 30;
const BOOK = 18;
const TAG = 64;

/** A stop label's full width, which the road layout places as it is (Task 2). */
export function stopLabelWidth({ text, book, current }: { text: number; book: boolean; current: boolean }) {
  return text + PADDING + (book ? BOOK : 0) + (current ? TAG : 0);
}

const SIGN_PADDING = 20;
const SIGN_MIN = 52;

/** A signpost board's width from its measured name. */
export function signWidth(text: number): number {
  return Math.max(SIGN_MIN, text + SIGN_PADDING);
}

const END_SIGN_MIN = 78;

/** The last signpost (أكملت) keeps the board's width, which a short Arabic word alone wouldn't fill. */
export function endSignWidth(text: number): number {
  return Math.max(END_SIGN_MIN, text + SIGN_PADDING);
}
