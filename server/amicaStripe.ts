import { createHmac, timingSafeEqual } from 'node:crypto';

export function directCheckoutMode(env = process.env): 'test' | 'live' | null {
  const mode = env.AMICA_KARAOKE_STRIPE_MODE;
  if (mode !== 'test' && mode !== 'live') return null;
  // Preview must never create real charges; production must never take fake bookings.
  if (mode === 'live' ? env.VERCEL_ENV !== 'production' : env.VERCEL_ENV === 'production') return null;
  if (mode === 'test' && !isolatedStripeTestDatabase(env)) return null;
  if (!new RegExp('^(sk|rk)_' + mode + '_[A-Za-z0-9]+$').test(env.STRIPE_SECRET_KEY ?? '')) return null;
  return /^whsec_[A-Za-z0-9]+$/.test(env.STRIPE_WEBHOOK_SECRET ?? '') ? mode : null;
}

export function isolatedStripeTestDatabase(env = process.env) {
  if (env.VERCEL_ENV === 'production' || env.AMICA_KARAOKE_STRIPE_MODE !== 'test') return null;
  const testValue = env.AMICA_STRIPE_TEST_POSTGRES_URL;
  if (!testValue) return null;
  try {
    const test = new URL(testValue);
    if (!['postgres:', 'postgresql:'].includes(test.protocol)) return null;
    if (env.POSTGRES_URL) {
      const standard = new URL(env.POSTGRES_URL);
      if (test.hostname === standard.hostname && test.pathname === standard.pathname && test.username === standard.username) return null;
    }
    return testValue;
  } catch { return null; }
}

export function verifyStripeWebhook(raw: Buffer, header: string, secret: string, now = Date.now()) {
  const parts = header.split(',').map(p => p.trim());
  const timestamps = parts.filter(p => /^t=\d+$/.test(p));
  if (timestamps.length !== 1) return false;
  const timestamp = timestamps[0].slice(2);
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', secret).update(timestamp + '.').update(raw).digest();
  return parts.filter(p => /^v1=[0-9a-f]{64}$/i.test(p)).some(p => timingSafeEqual(expected, Buffer.from(p.slice(3), 'hex')));
}

export function amicaStripeSessionMode(id: string): 'test' | 'live' | null {
  const mode = /^cs_(test|live)_[A-Za-z0-9]+$/.exec(id)?.[1];
  return mode === 'test' || mode === 'live' ? mode : null;
}

export function validStripeCheckoutUrl(value: unknown) {
  if (typeof value !== 'string') return false;
  try { const url = new URL(value); return url.origin === 'https://checkout.stripe.com' && !url.username && !url.password; }
  catch { return false; }
}
