import { ACCOUNT_SEEN_ATTRIBUTE, ACCOUNT_SEEN_KEY } from './seen.ts';

/**
 * Runs from the root layout's <head> (lib/prepaint/script.ts) on every page, so the account card's
 * skeleton takes the shape of the row it last showed (signed in or out) and doesn't jump when it
 * lands. Only `in` or `out` is copied, onto <html>, which app/layout.tsx marks
 * suppressHydrationWarning. A constant string we wrote; no data is ever interpolated into it (D-032).
 */
export const ACCOUNT_PREPAINT_SCRIPT = `(function(){try{
var s=localStorage.getItem(${JSON.stringify(ACCOUNT_SEEN_KEY)});
if(s==='in'||s==='out')document.documentElement.setAttribute(${JSON.stringify(ACCOUNT_SEEN_ATTRIBUTE)},s);
}catch(e){}})();`;
