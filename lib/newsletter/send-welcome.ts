import 'server-only';
import { copy } from '../content/copy.ts';
import { getLegal } from '../content/legal.ts';
import { getSite } from '../content/site.ts';
import { getChapter, getVerse } from '../qf/content.ts';
import { parseVerseKey } from '../quran/verse-key.ts';
import { sendEmail } from './resend.ts';
import { unsubscribeToken } from './unsubscribe-token.ts';
import { welcomeEmail } from './welcome-email.ts';

/** The ayah named in site.json, from Quran Foundation. The welcome goes out without it if they can't answer. */
async function loadAyah() {
  const { url, welcomeAyah, quran } = getSite();
  const range = parseVerseKey(welcomeAyah);
  if (!range) return null;
  try {
    const [verse, chapter] = await Promise.all([
      getVerse(welcomeAyah, { translationId: quran.translationId, words: false }),
      getChapter(range.surah),
    ]);
    if (!verse.translation) return null;
    return {
      translation: verse.translation,
      reference: copy('welcomeEmail.ayahReference', { surah: chapter.nameSimple, key: welcomeAyah }),
      href: `${url}/quran/${range.surah}`,
    };
  } catch {
    return null;
  }
}

/** Sends the welcome to someone who has just joined the list. */
export async function sendWelcome(email: string, apiKey: string, secret: string): Promise<void> {
  const { url, emailFrom } = getSite();
  const [ayah, token] = await Promise.all([loadAyah(), unsubscribeToken(email, secret)]);
  await sendEmail(
    email,
    {
      ...welcomeEmail({ ayah, unsubscribeHref: `${url}/unsubscribe?t=${token}` }),
      from: `${copy('welcomeEmail.from')} <${emailFrom}>`,
      // A real inbox: the email asks people to reply.
      replyTo: getLegal().contactEmail,
      // The unsubscribe button Gmail and Apple Mail show beside the sender.
      headers: {
        'List-Unsubscribe': `<${url}/api/newsletter/unsubscribe?t=${token}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    },
    apiKey,
  );
}
