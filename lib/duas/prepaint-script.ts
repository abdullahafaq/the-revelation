import { HIDDEN_PAGES } from '../routes/hidden-pages.ts';

/** Set on <html> while a full load of /duas#<something> waits for the page to pick the dua; CSS hides the list meanwhile. */
export const DUAS_PENDING_ATTRIBUTE = 'data-dua-pending';

/**
 * Runs from the root layout's <head> (lib/prepaint/script.ts) before the first paint of a full load
 * of /duas with a fragment. The cached HTML is the list for everyone, since a fragment never reaches
 * the server; without this a shared dua's link would show the list for a frame before the dua.
 * DuasSession clears the attribute once it has read the fragment. A constant string we wrote; no
 * request data is interpolated into it (D-032, D-037).
 */
export const DUAS_PREPAINT_SCRIPT = `(function(){try{
var p=location.pathname;
if(p!==${JSON.stringify(HIDDEN_PAGES.duas)}&&p!==${JSON.stringify(`${HIDDEN_PAGES.duas}/`)})return;
if(location.hash.length>1)document.documentElement.setAttribute(${JSON.stringify(DUAS_PENDING_ATTRIBUTE)},'');
}catch(e){}})();`;
