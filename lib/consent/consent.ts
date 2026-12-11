/**
 * Analytics consent (D-128). Visitors whose device is set to a European time zone (EU, EEA, UK,
 * Switzerland and neighbours) are asked before Google Analytics loads; everyone else is counted as
 * before. The choice stays on this device and can be changed from Privacy → Cookie settings.
 */
export const CONSENT_KEY = 'rv:v1:consent';
export const CONSENT_EVENT = 'rv:consent';

export type ConsentChoice = 'granted' | 'denied';
export type ConsentEventDetail = ConsentChoice | 'reset';

const ASK_ZONES = /^(Europe\/|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe))/;

export function asksForConsent(timeZone: string | undefined): boolean {
  return timeZone !== undefined && ASK_ZONES.test(timeZone);
}

export function analyticsAllowed(choice: ConsentChoice | null, timeZone: string | undefined): boolean {
  if (choice !== null) return choice === 'granted';
  return !asksForConsent(timeZone);
}

export function currentTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

export function readConsent(storage: Storage | null): ConsentChoice | null {
  try {
    const value = storage?.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

function announce(detail: ConsentEventDetail): void {
  window.dispatchEvent(new CustomEvent<ConsentEventDetail>(CONSENT_EVENT, { detail }));
}

export function saveConsent(storage: Storage | null, choice: ConsentChoice): void {
  try {
    storage?.setItem(CONSENT_KEY, choice);
  } catch {
    // Not kept: the banner asks again next visit, which is harmless.
  }
  announce(choice);
}

/** Forgets the choice and asks again, wherever the visitor is (Privacy → Cookie settings). */
export function resetConsent(storage: Storage | null): void {
  try {
    storage?.removeItem(CONSENT_KEY);
  } catch {
    // Nothing stored to forget.
  }
  announce('reset');
}
