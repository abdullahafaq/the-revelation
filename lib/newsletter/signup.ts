import { z } from 'zod';

/** What the footer form posts. `website` is a trap: people never see the field, bots fill it in. */
export const signupBody = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  website: z.string().max(200).default(''),
});
