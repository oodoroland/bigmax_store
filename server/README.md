# BigMax API

```bash
pnpm install
cp .env.example .env        # local defaults match docker-compose
pnpm db:up                  # PostgreSQL 18 on :5434, Redis 8 on :6380
pnpm db:migrate             # apply migrations to dev DB
pnpm db:generate            # generate Prisma client
pnpm owner:create --business "BigMax" --timezone Africa/Monrovia --email you@example.com --name "Your Name"
pnpm dev                    # http://localhost:4000/health/ready
pnpm test                   # migrates and tests against bigmax_test
```

Error body: `{ code, message, requestId, details? }` (catalog in `src/shared/errors.ts`).
State-changing requests need an allowed `Origin` (or none, for non-browser clients) and, when
signed in, `X-CSRF-Token` from the login / `GET /admin/me` response.

## Endpoints (`/api/v1`)
| Method | Path | Auth |
|---|---|---|
| POST | /admin/auth/login | public, rate limited |
| POST | /admin/auth/logout | cookie (idempotent) |
| POST | /admin/auth/logout-all | session + CSRF |
| GET | /admin/me | session |
| POST | /admin/me/password | session + CSRF, rate limited |
| GET / DELETE | /admin/me/sessions[/:id] | session (+ CSRF) |
| GET / POST | /admin/staff | staff.manage |
| GET / PATCH | /admin/staff/:id | staff.manage |
| POST | /admin/staff/:id/reset-password | staff.manage |
| POST | /admin/staff/:id/revoke-sessions | staff.manage |
