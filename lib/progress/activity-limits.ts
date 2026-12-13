/** The most reading time one batch may carry: usually 30 seconds, more after Quran ID was down. */
export const ACTIVITY_SECONDS_MAX = 30 * 60;

/** The most separate ayah ranges one batch may carry. */
export const ACTIVITY_RANGES_MAX = 20;

/** The answer that means Quran ID did not save the batch, so it is safe to send again. */
export const NOT_SAVED = 'not_saved';
