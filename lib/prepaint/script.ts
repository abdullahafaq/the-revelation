import { ACCOUNT_PREPAINT_SCRIPT } from '../account/prepaint-script.ts';
import { DUAS_PREPAINT_SCRIPT } from '../duas/prepaint-script.ts';
import { READER_PREPAINT_SCRIPT } from '../reader/prepaint-script.ts';
import { TODAY_PREPAINT_SCRIPT } from '../today/prepaint-script.ts';
import { STALE_PAGE_SCRIPT } from './stale-page-script.ts';

/**
 * The one inline script in the root layout's <head>. It runs while the HTML is parsed, so before the
 * first paint of a full load. Each part is its own try block and checks its own path, so one returning
 * early never skips another. Constant strings we wrote; no request data is in them (D-032, D-037).
 */
export const PREPAINT_SCRIPT = `${READER_PREPAINT_SCRIPT}\n${TODAY_PREPAINT_SCRIPT}\n${DUAS_PREPAINT_SCRIPT}\n${ACCOUNT_PREPAINT_SCRIPT}\n${STALE_PAGE_SCRIPT}`;
