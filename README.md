# Dearly ♡

> **"Your life, beautifully remembered."**  
> *"Every little moment deserves a place to stay."*

Dearly is a full-stack personal digital sanctuary and memory archive built with React, Vite, Tailwind CSS, Framer Motion, Express.js, and MongoDB Atlas. It brings together a rich-text diary, Polaroid photo & video gallery, reading & cinema trackers, milestones, Memory Jar, On This Day rediscovery, Open When & Future Self Time Capsules, Life Chapters, Dearly Wrapped, Digital Yearbooks (PDF export), Vision Board, Self-Care Habits, Bucket List, Little Things I Love, Soundtrack of My Life, Letters, Lumi AI Companion, Storage & Recycle Bin, and PWA support.

---

## Tech Stack

- **Frontend:** React 18, Vite, React Router DOM, Tailwind CSS, Framer Motion, Axios, React Hook Form, Lucide React, Recharts, date-fns
- **Backend:** Node.js, Express.js, MongoDB Atlas & Mongoose, JWT + Refresh Token Rotation, `bcrypt`, Multer, Cloudinary (with local `/uploads` fallback), Nodemailer, `node-cron` + persistent `ScheduledJob` logs, PDFKit, Helmet, CORS, Express Rate Limit, Express Validator, RFC 6238 TOTP 2FA

---

## Environment Configuration

Copy the example environment files:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### Required & Optional Variables (`server/.env`)

- `PORT=5000`
- `NODE_ENV=development`
- `CLIENT_URL=http://localhost:5173`
- `MONGODB_URI=` — Your MongoDB Atlas connection string
- `JWT_SECRET=` — Long random secret for signing JWT access tokens
- `COOKIE_SECRET=` — Secret for signing HTTP cookies
- `GOOGLE_CLIENT_ID=` *(Optional — enables Google Sign-In)*
- `GOOGLE_CLIENT_SECRET=` *(Optional — Google OAuth secret)*
- `CLOUDINARY_CLOUD_NAME=`, `CLOUDINARY_API_KEY=`, `CLOUDINARY_API_SECRET=` *(Optional — falls back to `server/uploads/` locally)*
- `SMTP_HOST=`, `SMTP_PORT=`, `SMTP_USER=`, `SMTP_PASS=`, `EMAIL_FROM=` *(Optional — logs email previews in development if omitted)*

### Client Variables (`client/.env`)
- `VITE_API_URL=http://localhost:5000/api`
- `VITE_GOOGLE_CLIENT_ID=` *(Optional — same Google OAuth Web Client ID for Google Identity Services button)*

### Setting Up Google OAuth (Optional)
1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Credentials**.
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Add `http://localhost:5173` to **Authorized JavaScript origins** and `http://localhost:5173` to **Authorized redirect URIs**.
4. Copy the Client ID into both `GOOGLE_CLIENT_ID` (`server/.env`) and `VITE_GOOGLE_CLIENT_ID` (`client/.env`).

---

## Running Locally

```bash
npm run install:all
npm run dev:server
npm run dev:client
```

For quick local preview without configuring Atlas yet:

```bash
node server/utils/previewServer.js
npm run dev:client
```

---

## Data Consolidation Migration

Run the repeatable, idempotent migration script to assign initial Lumi companion personalities to existing users and remap any legacy `/app/map` notification links cleanly without altering user memories or stored location coordinates:

```bash
node server/scripts/migrateConsolidation.js
```

## Testing & Production Build

Run the full backend integration test suite (`node:test` + `supertest` + `mongodb-memory-server`):

```bash
npm test
```

Build the production frontend & PWA bundle:

```bash
npm run build
```

---

## New & Enhanced API Modules

- **Auth (`/api/auth`):** `GET /google/config`, `POST /google` (primary new-user registration + login), `POST /login` (legacy password accounts), `POST /link-google` (password-verified Google linking), `POST /2fa/verify-login`, `POST /refresh`, `POST /logout`, `POST /link-password`, `POST /2fa/setup`, `POST /2fa/enable`, `POST /2fa/disable`, `GET /export-data`, `DELETE /account`
- **Lumi AI Companion (`/api/ai`):** `GET /faqs`, `GET /search`, `POST /chat`, `GET /companion`, `PATCH /companion`, `POST /attachments`, `DELETE /attachments/:id`, `POST /actions/prepare`, `POST /actions/confirm`
- **Memory Jar (`/api/memory-jar`):** `GET /`, `GET /random`, `POST /`, `PUT /:id`, `DELETE /:id`
- **Rediscovery & Explore (`/api`):** `GET /on-this-day`, `GET /time-machine`, `GET /birthday`, `GET /dashboard`, `GET /calendar`, `GET /search`
- **Time Capsules & Open When (`/api/future-letters`):** `GET /`, `POST /`, `POST /:id/open`, `GET /:id`, `PUT /:id`, `DELETE /:id`
- **Life Chapters (`/api/chapters`):** `GET /`, `POST /`, `PUT /reorder`, `GET /:id`, `PUT /:id`, `DELETE /:id`
- **Dearly Wrapped (`/api/wrapped`):** `GET /`, `GET /export`
- **Diary (`/api/journal`):** `POST /pin`, `POST /:id/unlock`, plus streaks & mood calendar
- **Reading & Cinema (`/api/books`, `/api/media`):** `POST /books/:id/session`, `POST /media/:id/episodes`, `PATCH /media/:id/episodes/:episodeId/toggle`
- **Personalization & Lifestyle:** `/api/vision-boards`, `/api/habits`, `/api/bucket-list`, `/api/favorites`, `/api/soundtrack`, `/api/letters`
- **Storage & Recycle Bin (`/api/storage`):** `GET /`, `POST /restore`, `DELETE /permanent`, `POST /purge-expired`, `GET /export/:kind`
