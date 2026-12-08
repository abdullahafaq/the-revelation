import { READER_PREPAINT_SCRIPT } from '../reader/prepaint-script.ts';
import { TODAY_PREPAINT_SCRIPT } from '../today/prepaint-script.ts';

/**
 * The one inline script in the root layout's <head>. It runs while the HTML is parsed, so before the
 * first paint of a full load. Each part is its own try block and checks its own path, so one returning
 * early never skips the other. Constant strings we wrote; no request data is in them (D-032, D-037).
 */
export const PREPAINT_SCRIPT = `${READER_PREPAINT_SCRIPT}\n${TODAY_PREPAINT_SCRIPT}`;
