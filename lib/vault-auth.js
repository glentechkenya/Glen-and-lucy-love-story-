import crypto from 'crypto';

export function makeToken() {
  const exp = Date.now() + 2 * 60 * 60 * 1000;
  const sig = crypto.createHmac('sha256', process.env.VAULT_SECRET || '')
    .update(String(exp)).digest('hex');
  return `${exp}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', process.env.VAULT_SECRET || '')
    .update(payload).digest('hex');
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'))) return false;
  } catch { return false; }
  return Date.now() <= parseInt(payload, 10);
}
