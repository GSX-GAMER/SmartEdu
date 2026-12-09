import crypto from 'crypto';
import QRCode from 'qrcode';
import { env } from '../../config/env';

export interface QrTokenPayload {
  sid: string;
  nonce: string;
  iat: number;
  exp: number;
}

function signData(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', env.QR_HMAC_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export async function mintQrChallenge(sessionId: string, ttlSeconds: number) {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: QrTokenPayload = {
    sid: sessionId,
    nonce: crypto.randomBytes(12).toString('hex'),
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = signData(encoded);
  const qrToken = `${encoded}.${signature}`;
  const qrCodeDataUrl = await QRCode.toDataURL(qrToken, {
    width: 300,
    margin: 2,
  });

  return {
    qrToken,
    qrCodeDataUrl,
    issuedAt: new Date(payload.iat * 1000).toISOString(),
    expiresAt: new Date(payload.exp * 1000).toISOString(),
    ttlSeconds,
  };
}

export function verifyQrToken(token: string):
  | { valid: true; payload: QrTokenPayload; isExpired: boolean }
  | { valid: false; reason: string } {
  const parts = token.trim().split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'Malformed QR code token' };
  }

  const [encoded, providedSig] = parts;
  const expectedSig = signData(encoded);

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, reason: 'Invalid QR code signature' };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as QrTokenPayload;
    if (!parsed.sid || !parsed.nonce || typeof parsed.exp !== 'number') {
      return { valid: false, reason: 'Incomplete QR payload' };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    const isExpired = nowSec > parsed.exp + env.ATTENDANCE_QR_GRACE_SECONDS;
    return { valid: true, payload: parsed, isExpired };
  } catch {
    return { valid: false, reason: 'Corrupted QR payload' };
  }
}
