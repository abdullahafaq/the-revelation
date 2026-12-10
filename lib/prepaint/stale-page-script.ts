/**
 * A page a browser saved before a deploy can point at CSS that deploy removed, and then shows
 * unstyled. Once the page has loaded, if the design tokens never arrived, reload once: the browser
 * fetches the current page. The session flag stops a loop if the styles still fail (D-105).
 * A constant string we wrote; no data is interpolated into it (D-032).
 */
export const STALE_PAGE_FLAG = 'rv:stale-reload';

export const STALE_PAGE_SCRIPT = `(function(){try{addEventListener('load',function(){try{
var k=${JSON.stringify(STALE_PAGE_FLAG)};
if(getComputedStyle(document.documentElement).getPropertyValue('--gutter')){sessionStorage.removeItem(k);return;}
if(sessionStorage.getItem(k))return;
sessionStorage.setItem(k,'1');location.reload();
}catch(e){}});}catch(e){}})();`;
