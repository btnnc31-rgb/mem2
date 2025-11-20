# Production Deployment Guide — MemeGrave

This document describes a production deployment for the MemeGrave project (frontend + backend + PM2), including environment variables, database migrations, security recommendations, and quick commands for VestaCP (Debian 12).

Important high-level notes
- Keep private keys, provider API keys, and DB credentials out of the repository. Use environment variables or a secrets manager.
- For on-chain verification we use an RPC provider (Alchemy/Infura or a self-hosted node). Ensure reliability and monitoring.
- Backend persists deposit records either to Postgres (recommended) or to a JSON fallback file (not recommended for production).

Environment variables
- ETH_PROVIDER_URL: RPC URL (e.g. https://eth-mainnet.alchemyapi.io/v2/<KEY>) (required)
- MEME_TOKEN_ADDRESS: ERC-20 token contract address used for deposits (recommended)
- BURN_ADDRESS: burn address to detect (default: 0x000000000000000000000000000000000000dEaD)
- MIN_CONFIRMATIONS: minimum required confirmations for accepting a deposit (default: 1)
- PORT: backend listen port (default 3000)
- DATABASE_URL: Postgres connection string (postgres://user:pass@host:5432/dbname)
- NODE_ENV: production

Database migration
- Create database and run migrations: (as DB admin)
  - psql $DATABASE_URL -f backend/migrations/001_create_deposits.sql

Server prerequisites (Debian 12)
- apt update
- apt install -y git rsync build-essential jq curl
- Install Node 18 LTS:
  - curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
  - apt install -y nodejs
- Install pm2 globally:
  - npm i -g pm2

Files and locations (VestaCP / default)
- Frontend static files should be deployed to:
  - /home/admin/web/mem.modernoa.com/public_html
- Backend app live files (source) should be placed into:
  - /home/admin/web/mem.modernoa.com/backend
- PM2 should run the backend as the `admin` user.

Deploy steps (manual)
1. On build host (CI or local), build frontend:
   - cd frontend
   - npm ci   # or npm install if no lockfile
   - npm run build
2. Transfer frontend/build/* to /home/admin/web/mem.modernoa.com/public_html (rsync recommended)
3. On server, copy backend source into /home/admin/web/mem.modernoa.com/backend, install production deps:
   - cd /home/admin/web/mem.modernoa.com/backend
   - npm ci --production
4. Start or reload pm2:
   - pm2 startOrReload ecosystem.config.js --env production
   - pm2 save
   - pm2 startup systemd
   - Run the printed command as root to register pm2 with systemd.

Security & production hardening
- Run backend behind a local firewall, and only expose the frontend via standard web server (Apache/Nginx) that serves static assets.
- Use HTTPS with a valid certificate (Let's Encrypt). VestaCP often automates cert issuance.
- Rotate provider keys periodically.
- Do not store admin private keys on the server. Use vaults or hardware signers if needed.
- Monitor pm2 process and logs (pm2 monit), and configure log rotation.
- Consider rate-limiting requests to deposit endpoint to prevent abuse.