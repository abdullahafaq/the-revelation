import { getToday } from '../content/today.ts';
import { PROGRESS_KEYS } from '../progress/keys.ts';
import { PRACTICE_LOG_KEY, SLIP_DAYS, SLIP_MIN_COUNT } from '../recite/practice-log.ts';
import { PERIOD_TOKENS, PREVIEW_PARAM } from './preview.ts';

const TODAY_PATH = '/today';

const minutes = (clock: string) => {
  const [h = 0, m = 0] = clock.split(':').map(Number);
  return h * 60 + m;
};

const today = getToday();
const periods = today.periods.map((p) => [p.id, minutes(p.from)]);
const greetings = today.greetings.map((g) => minutes(g.from));

/**
 * Runs from the root layout's <head> (lib/prepaint/script.ts) before the first paint of a full load
 * of /today, so the hero's painting and greeting never flash the wrong time of day (TodayPage does the same on client navigation).
 * It also marks a page whose Revise card is coming, so TodayPage.module.css can hold its space.
 * The same rule as `todayClock` in period.ts; prepaint-script.test.ts checks every minute against
 * it. Only our build-time content is serialised into it, never request data (D-032, D-037).
 */
export const TODAY_PREPAINT_SCRIPT = `(function(){try{
if(location.pathname!==${JSON.stringify(TODAY_PATH)}&&location.pathname!==${JSON.stringify(`${TODAY_PATH}/`)})return;
var P=${JSON.stringify(periods)},G=${JSON.stringify(greetings)},T=${JSON.stringify(PERIOD_TOKENS)};
var q=(new URLSearchParams(location.search).get(${JSON.stringify(PREVIEW_PARAM)})||'').toLowerCase().split(','),d=new Date(),m=d.getHours()*60+d.getMinutes(),i,j;
for(i=0;i<q.length;i++){var t=q[i].trim();if(Object.prototype.hasOwnProperty.call(T,t))for(j=0;j<P.length;j++)if(P[j][0]===T[t])m=P[j][1];}
function pick(L){var r=L.length-1;for(var k=0;k<L.length;k++)if(L[k]<=m)r=k;return r;}
var r=document.documentElement;
r.setAttribute('data-today-period',P[pick(P.map(function(p){return p[1];}))][0]);
r.setAttribute('data-today-greeting',String(pick(G)));
}catch(e){}
try{
function two(n){return(n<10?'0':'')+n;}
if(localStorage.getItem(${JSON.stringify(PROGRESS_KEYS.reviseHidden)})===d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate()))return;
var log=JSON.parse(localStorage.getItem(${JSON.stringify(PRACTICE_LOG_KEY)})||'{}'),count={},from=d.getTime()-${SLIP_DAYS}*864e5;
for(var s in log)(log[s].slips||[]).forEach(function(slip){if(Date.parse(slip.at)>=from&&(count[slip.key]=(count[slip.key]||0)+1)===${SLIP_MIN_COUNT})r.setAttribute('data-today-revise','');});
}catch(e){}})();`;
