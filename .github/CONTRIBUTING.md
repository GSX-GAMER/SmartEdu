# Contributing to SmartEdu

Thank you for contributing to **SmartEdu**! This repository is organized into three primary workstreams: **Frontend**, **Backend**, and **Database**.

---

## Branching Workflow

1. Always branch from an up-to-date `main` branch:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/<short-description>
   ```
2. Use clear branch prefixes:
   - `feat/` — new features or screens
   - `fix/` — bug fixes
   - `docs/` — documentation updates
   - `refactor/` — internal improvements without behavior change

---

## Local Development Standards

### Frontend (`frontend/`)
- Keep all styling synced with the semantic theme tokens in `frontend/src/index.css` (`bg-surface`, `bg-surface-container`, `text-on-surface`, `text-accent`, etc.) so both **Dark Mode** and **Light Mode** stay consistent.
- Never hardcode hex colors inside components when a semantic CSS token exists.
- Verify before opening a PR:
  ```bash
  cd frontend
  npm run lint
  npm run build
  ```

### Backend (`backend/`)
- Enforce authentication, RBAC (`STUDENT`, `TEACHER`, `ADMIN`), and ownership checks on the server—never trust frontend validation alone.
- Validate all incoming payloads with **Zod**.
- Log sensitive mutations (attendance edits, disputes, substitutions, device recoveries, user status changes) via `appendAuditLog()`.
- Verify before opening a PR:
  ```bash
  cd backend
  npm run build
  npm run test:smoke
  ```

### Database (`backend/prisma/schema.prisma`)
- Coordinate schema changes with both Backend and Frontend contributors.
- Keep `backend/prisma/seed.ts` deterministic and safe (synthetic demo names only—no real student data).

---

## Commit Message Convention

Use concise, imperative commit messages:
- `feat(attendance): add campus IP CIDR lock validation`
- `fix(study-hub): prevent duplicate report submissions`
- `docs(readme): update local setup instructions`

---

## Pull Request Checklist

- All backend and frontend builds pass with zero TypeScript errors.
- `npm run test:smoke` passes cleanly.
- No secrets (`.env`, private keys, local `dev.db`, or uploaded files) are included in the diff.
- UI changes have been checked in both **Dark Mode** and **Light Mode** across mobile and desktop widths.
