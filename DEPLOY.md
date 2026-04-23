# ProjectChat Deploy

ProjectChat is split into:

- Frontend: GitHub Pages
- Backend: Render

## 1. GitHub Pages

This repo includes a GitHub Actions workflow at `.github/workflows/deploy-pages.yml`.

What it does:

- installs dependencies
- builds the Vite frontend
- sets the GitHub Pages project-site base path automatically
- uploads `client/dist`
- deploys to GitHub Pages

GitHub Pages URL pattern:

- `https://<your-github-username>.github.io/<your-repo-name>/`

Manual GitHub setup you still need:

1. Push this repo to GitHub
2. In the repo, open `Settings -> Pages`
3. Set Source to `GitHub Actions`
4. In `Settings -> Secrets and variables -> Actions -> Variables`, add:
   - `VITE_API_URL=https://your-render-service.onrender.com/api`

Build behavior:

- build command inside Actions: `npm run build --workspace client`
- output directory: `client/dist`

## 2. Render Backend

Recommended service type:

- Web Service

Root directory:

- repository root

Build command:

- `npm install && npm run prisma:generate && npm run build --workspace server`

Start command:

- `npm run start --workspace server`

Environment variables to set in Render:

- `NODE_ENV=production`
- `CLIENT_URL=https://<your-github-username>.github.io/<your-repo-name>`
- `DATABASE_URL=file:./prisma/dev.db`
- `JWT_SECRET=<generate a long random secret>`

Optional moderation/AI variables:

- `TOXICITY_ENABLED=false`
- `TOXICITY_API_URL=`
- `TOXICITY_API_KEY=`
- `TOXICITY_THRESHOLD=0.7`
- `AI_HELPER_ENABLED=false`
- `AI_HELPER_API_URL=`
- `AI_HELPER_API_KEY=`
- `AI_HELPER_MODEL=gpt-5-mini`

## 3. Important Notes

- GitHub Pages only hosts the frontend.
- The frontend uses `VITE_API_URL` for both HTTP API calls and Socket.IO host derivation.
- Local development still works with Vite proxying `/api` and `/socket.io` to `localhost:4000`.
- Render SQLite storage is not durable by default. The app will deploy, but your production data can reset on restart or redeploy until you move to persistent storage or a hosted database.
