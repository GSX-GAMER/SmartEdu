import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const boolFromEnv = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    return val.toLowerCase() === 'true' || val === '1';
  });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().min(1).default('file:./dev.db'),
  JWT_ACCESS_SECRET: z.string().min(16).default('smartedu-dev-access-secret-change-in-prod-32chars'),
  JWT_REFRESH_SECRET: z.string().min(16).default('smartedu-dev-refresh-secret-change-in-prod-32chars'),
  QR_HMAC_SECRET: z.string().min(16).default('smartedu-dev-qr-hmac-secret-change-in-prod-32chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('2h'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(14),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173,http://localhost:8081'),
  ATTENDANCE_QR_TTL_SECONDS: z.coerce.number().int().min(5).max(300).default(30),
  ATTENDANCE_QR_GRACE_SECONDS: z.coerce.number().int().min(0).max(30).default(4),
  LOW_ATTENDANCE_THRESHOLD: z.coerce.number().min(0).max(100).default(75),
  REQUIRE_PRIMARY_DEVICE: boolFromEnv.default(false),
  ENABLE_GEO_SIGNALS: boolFromEnv.default(false),
  ENABLE_IP_LOCK: boolFromEnv.default(false),
  CAMPUS_ALLOWED_IPS: z
    .string()
    .default('127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16'),
  CAMPUS_LAT: z.coerce.number().default(28.6139),
  CAMPUS_LNG: z.coerce.number().default(77.209),
  CAMPUS_RADIUS_METERS: z.coerce.number().positive().default(500),
  WEBAUTHN_RP_NAME: z.string().default('SmartEdu Campus'),
  WEBAUTHN_RP_ID: z.string().default('localhost'),
  WEBAUTHN_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173'),
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_FILE_SIZE_MB: z.coerce.number().positive().default(15),
  REQUIRE_SHARED_NOTE_MODERATION: boolFromEnv.default(false),
});

export const env = envSchema.parse(process.env);

export const corsOriginList = env.CORS_ORIGINS.split(',')
  .map((s) => s.trim())
  .filter(Boolean);
