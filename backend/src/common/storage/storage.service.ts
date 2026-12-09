import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { env } from '../../config/env';
import { Errors } from '../errors/app-error';

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

ensureDir(uploadRoot);

export function createUploadMiddleware(subfolder: string, maxFileSizeMb = env.MAX_FILE_SIZE_MB) {
  const targetDir = path.join(uploadRoot, subfolder);
  ensureDir(targetDir);

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureDir(targetDir);
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
      const uniqueName = `${crypto.randomUUID()}${ext}`;
      cb(null, uniqueName);
    },
  });

  return multer({
    storage,
    limits: {
      fileSize: maxFileSizeMb * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        cb(
          Errors.badRequest(
            `Unsupported file type "${file.mimetype}". Allowed: PDF, PNG, JPG, WEBP, TXT, DOC, DOCX, PPT, PPTX.`,
          ),
        );
        return;
      }
      cb(null, true);
    },
  });
}

export function buildStorageKey(subfolder: string, filename: string): string {
  return path.posix.join(subfolder, filename);
}

export function resolveStoragePath(storageKey: string): string {
  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(uploadRoot, normalized);
  if (!fullPath.startsWith(uploadRoot)) {
    throw Errors.forbidden('Invalid file path');
  }
  return fullPath;
}

export function deleteStoredFile(storageKey: string | null | undefined): void {
  if (!storageKey) return;
  try {
    const fullPath = resolveStoragePath(storageKey);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Best-effort cleanup
  }
}

export function writeSampleFileIfMissing(storageKey: string, content: string): number {
  const fullPath = resolveStoragePath(storageKey);
  ensureDir(path.dirname(fullPath));
  if (!fs.existsSync(fullPath)) {
    fs.writeFileSync(fullPath, content, 'utf-8');
  }
  return fs.statSync(fullPath).size;
}
