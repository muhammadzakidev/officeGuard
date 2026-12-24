# OfficeGuard — Setup, Code-Signing & Production Deploy Guide

## 1. Windows Agent (`.exe`) Build & Code-Signing
```powershell
cd agent
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pyinstaller --onefile --noconsole --name OfficeGuardAgent agent.py
```

- **Pilot / internal test:** Unsigned `.exe` ko Windows Defender flag kar sakta hai. Pilot laptops par Windows Security → Virus & threat protection → Exclusions mein `C:\Users\<user>\AppData\Local\OfficeGuard` aur `OfficeGuardAgent.exe` add karein.
- **Commercial release (Phase 4 blocker):** External companies ko dene se pehle EV / Code-Signing certificate se `signtool sign /fd SHA256 ... OfficeGuardAgent.exe` karein.

## 2. Transactional Email (Phase 4 Blocker)
Pehli paying company se pehle `web/.env` mein:
- `EMAIL_PROVIDER=resend`
- `RESEND_API_KEY=...`
- `EMAIL_FROM=alerts@yourdomain.com`
Aur apne domain par SPF, DKIM, DMARC records verify karein.

## 3. Worker VPS Hardening (PRD 7.4 #30c)
1. Linux VPS (2 vCPU / 4GB RAM) par Docker install karein.
2. SSH sirf key se rakhein (`PasswordAuthentication no`).
3. Firewall (`ufw`): sirf SSH (apne IP tak) allow karein — koi aur inbound port nahi.
4. `docker build -f Dockerfile.worker -t officeguard-worker .`
5. `docker run -d --restart unless-stopped --env-file .env officeguard-worker`

## 4. Vercel + Neon + Supabase
- `vercel.json` mein `/api/cron/retention` (03:00 UTC) aur `/api/cron/daily-report` (14:00 UTC) configured hain.
- Vercel env vars mein `CRON_SECRET` set karein.
- Neon par deploy ke baad `prisma/sql/grants.sql` run karke `officeguard_app` user ko least-privilege aur `audit_logs` par `REVOKE UPDATE, DELETE` lagayein.
