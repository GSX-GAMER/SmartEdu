# Security & Privacy Policy

## Privacy-First Design Commitments

SmartEdu handles sensitive student and institutional academic workflows. All contributors must preserve these guarantees:

1. **No Central Storage of Raw Biometrics:** Face images, fingerprint templates, and biometric samples must never be collected, transmitted, or stored by the backend. Device authentication uses standard **WebAuthn / Passkeys** where only public keys and credential metadata are stored.
2. **Fairness in Attendance Signals:** GPS coordinates and observed network IP addresses are supporting contextual evidence, never automatic proof of misconduct. Mismatches must route fairly to human review (`PENDING_REVIEW`) with transparent explanations.
3. **Private Calendar Isolation:** Personal student calendar events (`PersonalEvent`) must remain strictly owner-isolated (`ownerUserId = req.user.id`) with no teacher or administrator read endpoints.
4. **Immutable Auditability:** Manual attendance edits, timetable substitutions, device credential revocations, and account status changes must be recorded in `AuditLog`.

---

## Environment Secrets

Never commit `.env` files, JWT secrets, HMAC keys, database credentials, or uploaded student files. Always use `.env.example` for template keys and rotate secrets before deploying to production:

- `JWT_ACCESS_SECRET` (minimum 32 random bytes in production)
- `JWT_REFRESH_SECRET` (minimum 32 random bytes in production)
- `QR_HMAC_SECRET` (minimum 32 random bytes in production)

---

## Reporting a Vulnerability

If you discover a security vulnerability (such as an RBAC bypass, IDOR, token replay issue, or file-upload traversal bug):

1. **Do not** open a public GitHub issue with exploit details.
2. Contact the repository maintainers privately with steps to reproduce, affected endpoints/files, and potential impact.
3. Maintainers will acknowledge the report, develop a fix, and add regression coverage to `backend/tests/smoke.ts`.
