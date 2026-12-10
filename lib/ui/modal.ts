/**
 * A modal over the page: a native `<dialog>` opened with `showModal()` (our Sheet, which sets no
 * `aria-modal`, excluding docked non-modal study panels) or an ARIA one. Page-level keys and
 * wheels leave the page alone while one is open.
 */
export const MODAL_OPEN = 'dialog[open]:not([data-docked]), [aria-modal="true"]';
