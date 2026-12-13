export type ListenerTier = 'lite' | 'full';

interface DeviceHints {
  userAgent?: string;
  maxTouchPoints?: number;
  deviceMemory?: number;
  userAgentData?: { mobile?: boolean };
}

/** Download sizes in bytes, from Tilawa's v3 registry: what `size` copy and the first progress line say. */
export const TIER_BYTES: Record<ListenerTier, number> = { lite: 24_869_045, full: 68_114_094 };

/**
 * The model this device loads, by Tilawa's own `tier: 'auto'` rule (which it doesn't export). We pass the
 * answer to Tilawa, so the size we announce is always the size that downloads.
 */
export function listenerTier(device: DeviceHints): ListenerTier {
  const ua = device.userAgent ?? '';
  if (typeof device.deviceMemory === 'number' && device.deviceMemory < 4) return 'lite';
  // iPadOS reports a desktop Mac, so a Mac with a touch screen is an iPad.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (device.maxTouchPoints ?? 0) > 1))
    return 'lite';
  return (device.userAgentData?.mobile ?? /Android|Mobile/i.test(ua)) ? 'lite' : 'full';
}
