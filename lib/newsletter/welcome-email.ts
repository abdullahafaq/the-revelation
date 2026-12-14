import { copyGroup } from '../content/copy.ts';
import { getSite } from '../content/site.ts';

// Email apps read neither our stylesheet nor custom properties, so the palette is written out here: the
// landing's night, with --on-dark, --gold-300, --gold-500 and --on-gold.
const NIGHT = '#0b0d1e';
const IVORY = '#f5efe4';
const SOFT = '#b4afae';
const GOLD = '#f0c97a';
const GOLD_PILL = '#e8be6a';
const ON_GOLD = '#241604';
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const SERIF = "Fraunces,'Iowan Old Style',Georgia,'Times New Roman',serif";

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => ESCAPES[char] ?? char);

interface WelcomeParts {
  /** From Quran Foundation, word for word. Left out when it can't be loaded. */
  ayah: { translation: string; reference: string; href: string } | null;
  unsubscribeHref: string;
}

interface Email {
  subject: string;
  html: string;
  text: string;
}

/**
 * The one email a new subscriber gets: Journey's road running out of the phone, across our star wall.
 * Short on purpose: the words and the button show in Gmail's window without scrolling.
 * Tables and inline styles, because that is what email apps agree on.
 */
export function welcomeEmail({ ayah, unsubscribeHref }: WelcomeParts): Email {
  const { url } = getSite();
  const raw = copyGroup('welcomeEmail');
  const t = Object.fromEntries(
    Object.entries(raw).map(([key, text]) => [key, escapeHtml(text)]),
  ) as typeof raw;
  const picture = (file: string, alt: string) =>
    `<img src="${url}/email/${file}.jpg" width="520" alt="${alt}" style="display:block;width:100%;height:auto;border:0;color:${IVORY};font:400 28px/1.3 ${SERIF}">`;

  const ayahRow = ayah
    ? `<tr><td align="center" style="padding:20px 32px 0;text-wrap:balance">
<p style="margin:0;font:italic 400 19px/1.45 ${SERIF};color:${GOLD}">${escapeHtml(ayah.translation)}</p>
<p style="margin:6px 0 0;font:400 13px/1.4 ${SANS}"><a href="${ayah.href}" style="color:${SOFT};text-decoration:none">${escapeHtml(ayah.reference)}</a></p>
</td></tr>`
    : '';

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>${t.subject}</title></head>
<body style="margin:0;padding:0;background:${NIGHT}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${t.preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${NIGHT}" style="background:${NIGHT}"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${NIGHT}" style="max-width:520px;background:${NIGHT}">
<tr><td><a href="${url}" style="text-decoration:none">${picture('welcome-phone', t.heroAlt)}</a></td></tr>
<tr><td align="center" style="padding:6px 32px 0;text-wrap:balance">
<p style="margin:0;font:400 16px/1.55 ${SANS};color:${IVORY}">${t.promise}</p>
</td></tr>
${ayahRow}
<tr><td align="center" style="padding:22px 32px 0">
<a href="${url}/today" style="display:inline-block;padding:14px 30px;border-radius:999px;background:${GOLD_PILL};color:${ON_GOLD};font:600 15px/1 ${SANS};text-decoration:none">${t.button}</a>
</td></tr>
<tr><td align="center" style="padding:24px 32px 14px;font:400 14px/1.55 ${SANS};color:${SOFT};text-wrap:balance">${t.reply}</td></tr>
<tr><td>${picture('welcome-road', '')}</td></tr>
<tr><td align="center" style="padding:10px 32px 28px;font:400 13px/1.6 ${SANS};color:${SOFT};text-wrap:balance">
${t.why} <a href="${url}" style="color:${SOFT}">${new URL(url).host}</a><br>
<a href="${unsubscribeHref}" style="color:${SOFT}">${t.unsubscribe}</a> &nbsp;·&nbsp; <a href="${url}/privacy" style="color:${SOFT}">${t.privacy}</a>
</td></tr></table></td></tr></table></body></html>`;

  const text = [
    raw.heroAlt,
    raw.promise,
    ...(ayah ? [`${ayah.translation}\n${ayah.reference}: ${ayah.href}`] : []),
    `${raw.button}: ${url}/today`,
    raw.reply,
    `${raw.why} ${url}\n${raw.unsubscribe}: ${unsubscribeHref}`,
  ].join('\n\n');

  return { subject: raw.subject, html, text };
}
