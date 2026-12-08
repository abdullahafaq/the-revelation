import { PROGRESS_KEYS } from '@/lib/progress/local-store';

// Runs while the HTML is parsed, before the reader paints, so a saved Night theme or text size
// never flashes the defaults first. It writes only to <html>, which React renders without these
// attributes (app/layout.tsx sets suppressHydrationWarning there), and the reader removes them
// when it unmounts. A constant we wrote, never data, so no injection is possible.
const SCRIPT = `(function(){try{
var p=JSON.parse(localStorage.getItem(${JSON.stringify(PROGRESS_KEYS.prefs)})||'null');if(!p||typeof p!=='object')return;
var r=document.documentElement;
if(p.theme==='night')r.setAttribute('data-reader-theme','night');
var a=Number(p.arabicSize),t=Number(p.translationSize);
if(a>=26&&a<=48)r.style.setProperty('--reader-ar-size',a+'px');
if(t>=15&&t<=26)r.style.setProperty('--reader-tr-size',t+'px');
}catch(e){}})();`;

export function ReaderThemeScript() {
  return (
    // biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed pre-paint script (D-032), never data.
    <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
  );
}
