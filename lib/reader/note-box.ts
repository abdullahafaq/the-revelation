/** Where the verse's saved note is: the editor saves nothing until it knows what is already there. */
export type NoteLoad = 'loading' | 'ready' | 'failed';

/**
 * How the note box shows. Only a box whose read has landed takes typing: words typed while a read
 * is in flight would keep the account's note from showing, and Save would then write over a note
 * the reader never saw. The skeleton is for the first read only; a later one (a retry, the store
 * swapping at sign-in) keeps the box, read-only, so focus stays in it.
 */
type NoteBox = 'skeleton' | 'waiting' | 'locked' | 'open';

export function noteBox(load: NoteLoad, settledOnce: boolean): NoteBox {
  if (load === 'ready') return 'open';
  if (load === 'failed') return 'locked';
  return settledOnce ? 'waiting' : 'skeleton';
}
