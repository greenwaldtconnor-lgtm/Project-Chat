# ProjectChat

ProjectChat is a lightweight Discord-style chat app built for easy deployment on beginner-friendly hosts like Render and Replit.

## Stack

- Frontend: React + TypeScript + Vite
- Backend: Node.js + TypeScript + Express
- Realtime: Socket.IO
- Database: Prisma with SQLite by default
- Auth: JWT + bcrypt password hashing

## Quick Start

1. Copy `.env.example` to `server/.env`.
2. Run `npm install`.
3. Run `npm run prisma:generate`.
4. Create `server/prisma/dev.db` if it does not exist yet.
5. Run `npm run prisma:push`.
6. In one terminal, run `npm run dev:server`.
7. In another terminal, run `npm run dev:client`.

Full setup and deployment notes are included in the app code comments and in the final response summary.

## ngrok Dev Preview

When tunneling the app in development, expose the frontend Vite server on `5173`.
Vite already proxies `/api` and `/socket.io` to the backend on `4000`, so you should not expose the backend as the main public app URL.

## Cloudflare Tunnel Dev Preview

For the quickest public testing setup, tunnel the frontend Vite dev server on `5173`.
Do not tunnel the backend root directly.

Run order:

1. `npm run dev:server`
2. `npm run dev:client`
3. `npm run tunnel:cloudflare`

Exact tunnel command:

`cloudflared tunnel --url http://localhost:5173`

Why this works:

- the public URL reaches the Vite frontend
- Vite proxies `/api` and `/socket.io` to the backend on `4000`
- API and Socket.IO keep working without exposing the backend root as the main entry point

## Cloudflare Pages Frontend

ProjectChat's frontend can be deployed to Cloudflare Pages as a static Vite app.

Frontend env var:

- `VITE_API_URL=https://your-backend-url/api`

Cloudflare Pages settings:

- Build command: `npm run build --workspace client`
- Output directory: `client/dist`

SPA refresh support is handled with `client/public/_redirects`, which sends all routes back to `index.html`.

Recommended setup:

- Cloudflare Pages hosts the frontend
- Render hosts the backend API

Exact values to paste:

Cloudflare Pages

- Build command: `npm run build --workspace client`
- Build output directory: `client/dist`
- Environment variable:
  - `VITE_API_URL=https://your-render-service.onrender.com/api`

Render Web Service

- Build command: `npm install && npm run prisma:generate && npm run build --workspace server`
- Start command: `npm run start --workspace server`
- Environment variables:
  - `NODE_ENV=production`
  - `CLIENT_URL=https://your-projectchat.pages.dev`
  - `DATABASE_URL=file:./prisma/dev.db`
  - `JWT_SECRET=<generate a long random secret>`
  - `TOXICITY_ENABLED=false`
  - `AI_HELPER_ENABLED=false`

Notes:

- The frontend no longer falls back to localhost in production.
- Socket.IO uses the same backend base URL as the API URL.
- Vite's proxy remains development-only for local work.
- Render's filesystem is ephemeral by default, so SQLite data can reset on redeploy or restart unless you later move to a persistent database.
