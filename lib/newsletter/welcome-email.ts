import { copyGroup } from '../content/copy.ts';
import { getSite } from '../content/site.ts';

// Email apps read neither our stylesheet nor custom properties, so the palette is written out here. The
// values are --ivory-200, --ivory-50, --navy-800, --ink, --ink-muted, --gold-700 and --hairline on ivory.
const PAGE = '#f5efe4';
const CARD = '#fffdf8';
const NAVY = '#0e1024';
const INK = '#1b1a2e';
const MUTED = '#5c5b68';
const GOLD = '#7a520c';
const LINE = '#e6e2dc';
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const SERIF = "Fraunces,'Iowan Old Style',Georgia,'Times New Roman',serif";

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => ESCAPES[char] ?? char);

interface Email {
  subject: string;
  html: string;
  text: string;
}

/** The one email a new subscriber gets. Tables and inline styles, because that is what email apps agree on. */
export function welcomeEmail(): Email {
  const { url, name } = getSite();
  const raw = copyGroup('welcomeEmail');
  const t = Object.fromEntries(
    Object.entries(raw).map(([key, text]) => [key, escapeHtml(text)]),
  ) as typeof raw;
  const picture = (file: string) => `${url}/email/${file}.jpg`;
  const places = [
    { href: `${url}/quran/96`, file: 'first-words', title: 'firstTitle', body: 'firstBody' },
    { href: `${url}/journey`, file: 'journey', title: 'journeyTitle', body: 'journeyBody' },
    { href: `${url}/ambient`, file: 'listen', title: 'listenTitle', body: 'listenBody' },
  ] as const;

  const rows = places
    .map(
      (place) => `<tr><td style="padding:14px 0;border-top:1px solid ${LINE}">
<a href="${place.href}" style="display:block;color:${INK};text-decoration:none">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="88" valign="middle"><img src="${picture(place.file)}" width="72" height="72" alt="" style="display:block;width:72px;height:72px;border-radius:14px"></td>
<td valign="middle"><div style="font:400 19px/1.3 ${SERIF};color:${INK}">${t[place.title]}</div>
<div style="padding-top:3px;font:400 15px/1.5 ${SANS};color:${MUTED}">${t[place.body]}</div></td>
<td width="28" align="right" valign="middle" style="font:400 18px/1 ${SANS};color:${GOLD}">&rarr;</td>
</tr></table></a></td></tr>`,
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<title>${t.subject}</title></head>
<body style="margin:0;padding:0;background:${PAGE}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${t.preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${PAGE}"><tr><td align="center" style="padding:28px 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${CARD};border-radius:24px;overflow:hidden">
<tr><td style="background:${NAVY}"><a href="${url}" style="text-decoration:none"><img src="${picture('welcome')}" width="600" alt="${t.heroAlt}" style="display:block;width:100%;height:auto;border:0;color:${CARD};font:400 24px/1.4 ${SERIF}"></a></td></tr>
<tr><td style="padding:36px 32px 8px">
<p style="margin:0 0 16px;font:400 17px/1.65 ${SANS};color:${INK}">${t.greeting}</p>
<p style="margin:0 0 16px;font:400 17px/1.65 ${SANS};color:${INK}">${t.thanks}</p>
<p style="margin:0;font:400 17px/1.65 ${SANS};color:${INK}">${t.promise}</p>
</td></tr>
<tr><td style="padding:28px 32px 0">
<h2 style="margin:0 0 14px;font:400 24px/1.25 ${SERIF};letter-spacing:-0.01em;color:${INK}">${t.startTitle}</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${rows}
</table></td></tr>
<tr><td align="center" style="padding:22px 32px 40px">
<a href="${url}/today" style="display:inline-block;padding:15px 30px;border-radius:999px;background:${NAVY};color:${PAGE};font:500 16px/1 ${SANS};text-decoration:none">${t.button}</a>
</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px"><tr><td align="center" style="padding:24px 32px 0;font:400 13px/1.65 ${SANS};color:${MUTED}">
${t.why}<br>${t.leave}<br><br>
<a href="${url}" style="color:${MUTED}">${escapeHtml(name)}</a> &nbsp;·&nbsp; <a href="${url}/privacy" style="color:${MUTED}">${t.privacy}</a>
</td></tr></table>
</td></tr></table></body></html>`;

  const text = [
    raw.greeting,
    raw.thanks,
    raw.promise,
    raw.startTitle,
    ...places.map((place) => `${raw[place.title]}: ${raw[place.body]}\n${place.href}`),
    `${raw.why} ${raw.leave}`,
  ].join('\n\n');

  return { subject: raw.subject, html, text };
}
