import { PROGRESS_KEYS } from '../progress/local-store.ts';

/**
 * Runs from the root layout's <head> while the page is parsed (lib/prepaint/script.ts), so a saved
 * Night theme or text size never flashes the defaults on a surah page. Only real surah pages (/quran/1 to /quran/114) take it; it writes to <html> only,
 * which app/layout.tsx marks suppressHydrationWarning, and the reader removes it when it unmounts.
 * A constant string we wrote; no data is ever interpolated into it (D-032).
 */
export const READER_PREPAINT_SCRIPT = `(function(){try{
if(!/^\\/quran\\/(?:[1-9]|[1-9]\\d|10\\d|11[0-4])\\/?$/.test(location.pathname))return;
var p=JSON.parse(localStorage.getItem(${JSON.stringify(PROGRESS_KEYS.prefs)})||'null');if(!p||typeof p!=='object')return;
var r=document.documentElement;
if(p.theme==='night')r.setAttribute('data-reader-theme','night');
var a=Number(p.arabicSize),t=Number(p.translationSize);
if(a>=26&&a<=48)r.style.setProperty('--reader-ar-size',a+'px');
if(t>=15&&t<=26)r.style.setProperty('--reader-tr-size',t+'px');
}catch(e){}})();`;
