# MemeGrave — Full Project Package

This repository contains a full-stack MemeGrave project:

- Smart contracts + Hardhat (contracts/ and scripts/) — compile/test with `npx hardhat`
- Backend (`backend/`) — Express server for on-chain processing, deposit verification and REST endpoints
- Frontend (`frontend/`) — React app that shows pool winners and lets users deposit (burn) MEME tokens via MetaMask
- Deploy scripts and CI — `deploy.sh`, `.github/workflows/deploy.yml`
- PM2 ecosystem config for production backend
- Database migration for recording deposits

Quick start (development)
1. Frontend:
   - cd frontend
   - npm install
   - copy `.env.example` to `.env` and adjust env vars
   - npm start

2. Backend:
   - cd backend
   - npm install
   - copy `.env.example` to `.env` and set `ETH_PROVIDER_URL` and optional `DATABASE_URL`
   - node index.js
   - or for development: npm run dev

3. To build frontend for production
   - cd frontend
   - npm install
   - npm run build

Deployment
- See `PRODUCTION.md` for step-by-step production deployment, environment variables, PM2/systemd instructions and security notes.
- Use `deploy.sh` on your server or adapt the provided GitHub Actions workflow to automate deployments.

Notes
- The backend stores token amounts in raw units (strings). Frontend must know token decimals to render human-readable amounts.
- Always keep provider keys and DB credentials secret (use environment variables or a vault).