import { Request } from 'express';
import { env } from '../../config/env';

export function normalizeIp(raw: string | undefined): string {
  if (!raw) return '127.0.0.1';
  const first = raw.split(',')[0]?.trim() || '127.0.0.1';
  if (first.startsWith('::ffff:')) {
    return first.slice(7);
  }
  return first;
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded ?? req.ip ?? req.socket.remoteAddress;
  return normalizeIp(raw);
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    num = (num << 8) | octet;
  }
  return num >>> 0;
}

function matchesCidr(ip: string, cidr: string): boolean {
  const [rangeIp, bitsStr] = cidr.split('/');
  const bits = Number(bitsStr);
  if (!Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  const ipInt = ipv4ToInt(ip);
  const rangeInt = ipv4ToInt(rangeIp);
  if (ipInt === null || rangeInt === null) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipInt & mask) === (rangeInt & mask);
}

export function isIpAllowed(clientIp: string, allowedPatterns: string[]): boolean {
  const ip = normalizeIp(clientIp);
  for (const rawPattern of allowedPatterns) {
    const pattern = rawPattern.trim();
    if (!pattern) continue;
    if (pattern === '*' || pattern === ip) return true;
    if (pattern.includes('/') && matchesCidr(ip, pattern)) return true;
    if (pattern.endsWith('*') && ip.startsWith(pattern.slice(0, -1))) return true;
  }
  return false;
}

export function getDefaultAllowedIps(): string[] {
  return env.CAMPUS_ALLOWED_IPS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function evaluateGeoFence(
  studentLat: number,
  studentLng: number,
  accuracyMeters: number | undefined,
  campusLat: number,
  campusLng: number,
  radiusMeters: number,
) {
  const distanceMeters = Math.round(haversineMeters(studentLat, studentLng, campusLat, campusLng));
  const fairAccuracyBuffer = Math.min(accuracyMeters ?? 0, 150);
  const effectiveDistanceMeters = Math.max(0, Math.round(distanceMeters - fairAccuracyBuffer));
  const withinFence = effectiveDistanceMeters <= radiusMeters;

  return {
    withinFence,
    distanceMeters,
    effectiveDistanceMeters,
    gpsAccuracyMeters: accuracyMeters ?? null,
    radiusMeters,
  };
}
