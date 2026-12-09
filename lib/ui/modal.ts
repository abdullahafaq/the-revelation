/**
 * A modal over the page: a native `<dialog>` opened with `showModal()` (our Sheet, which sets no
 * `aria-modal`) or an ARIA one. Page-level keys and wheels leave the page alone while one is open.
 */
export const MODAL_OPEN = 'dialog[open], [aria-modal="true"]';
