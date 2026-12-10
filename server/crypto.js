import crypto from 'node:crypto';

const secret = process.env.APP_SECRET || 'snag-development-only-secret';
if (!process.env.APP_SECRET) {
  console.warn('[snag] APP_SECRET is not set — API keys are encrypted with the development key.');
}
const key = crypto.createHash('sha256').update(secret).digest();

export function encryptSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return [iv.toString('base64'), cipher.getAuthTag().toString('base64'), enc.toString('base64')].join(':');
}

export function decryptSecret(payload) {
  try {
    const [iv, tag, data] = String(payload).split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export function maskSecret(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '••••';
  return `••••${trimmed.slice(-4)}`;
}
