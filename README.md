# CollabSpace

Team collaboration and project management platform. See [docs/PRD.md](./docs/PRD.md) for the full blueprint.

## Stack (Milestone 1)

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Zustand, Lucide icons
- **Backend:** Node.js, Express, TypeScript, MongoDB (Mongoose), Zod, JWT + rotating `httpOnly` refresh sessions, Google OAuth 2.0 (PKCE + state), Nodemailer
- **Tooling & Tests:** ESLint, Prettier, Jest + Supertest + `mongodb-memory-server` (backend), Vitest + Testing Library (frontend)

## Local Setup

### 1. Backend

```bash
cd backend
cp .env.example .env   # Fill in MONGODB_URI and a 32+ char JWT_ACCESS_SECRET
npm install
npm run dev
```

Optional environment variables in `backend/.env`:
- **Google OAuth:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
- **SMTP Email:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (when `SMTP_HOST` is omitted in development, verification and password-reset links are logged to the backend console)

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

## Scripts

Run inside `backend/` or `frontend/`:

- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint
- `npm run format:check` / `npm run format` — Prettier check / write
- `npm run build` — Production build
- `npm test` — Run unit and integration tests
