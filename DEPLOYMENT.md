# ChatCRM Automated Deployment & Operations Manual

This guide describes the separate deployment workflows for **Development** (`chatcrmtest.hokoriam.com`) and **Production** (`chatcrm.hokoriam.com`).

---

## 1. Environments & Access Separation

| Environment | Target Domain | Deploy Script (Ignored by Git) | Access Control |
| :--- | :--- | :--- | :--- |
| **Development** | [https://chatcrmtest.hokoriam.com](https://chatcrmtest.hokoriam.com) | [`deploy-dev.py`](deploy-dev.py) / [`deploy-dev.ps1`](deploy-dev.ps1) | Shared with **Developers** |
| **Production** | [https://chatcrm.hokoriam.com](https://chatcrm.hokoriam.com) | [`deploy-prod.py`](deploy-prod.py) / [`deploy-prod.ps1`](deploy-prod.ps1) | Kept **Admin / Owner Only** |

---

## 2. 👨‍💻 Developer Workflow (Development Deployment)

Share **[`deploy-dev.py`](deploy-dev.py)** (or `deploy-dev.ps1`) and **`frontend/.env.local`** with developers. They can only deploy to the Development environment and cannot touch Production.

### Step 1: Push Code to Git
```powershell
git add .
git commit -m "feat: your new feature"
git push origin dev
```

### Step 2: Deploy to Development VPS
```powershell
# Using Python:
python deploy-dev.py

# Or on PowerShell:
.\deploy-dev.ps1
```

### Step 3: Test on Development Domain
Open [https://chatcrmtest.hokoriam.com](https://chatcrmtest.hokoriam.com) to test your changes.

---

## 3. 👑 Administrator Workflow (Production Deployment)

Keep **[`deploy-prod.py`](deploy-prod.py)** (or `deploy-prod.ps1`) private. Only the administrator executes production releases.

Once changes are tested and verified on the Development domain:

```powershell
# Using Python:
python deploy-prod.py

# Or on PowerShell:
.\deploy-prod.ps1
```

---

## 4. What the Deploy Scripts Execute Automatically:

1. **Packages Codebase**: Bundles the repository (excluding local caches, `.venv`, `node_modules`, `.env`).
2. **Authenticates via SSH Password**: Connects securely to the VPS (`129.121.116.254`).
3. **Installs Backend Dependencies**: Updates Python virtual environment packages (`.venv`).
4. **Compiles Next.js Build**: Builds the production React/Next.js frontend with the environment's specific API URL.
5. **Restarts Services with Zero Downtime**:
   * Dev: `chatcrm-backend-dev` (Systemd) + `chatcrm-frontend-dev` (PM2)
   * Prod: `chatcrm-backend-prod` (Systemd) + `chatcrm-frontend-prod` (PM2)
6. **Live Health Check**: Automatically tests the HTTPS API endpoint and confirms status in the terminal.

---

## 5. Server Management Cheat Sheet (SSH Root)

Access the server directly if needed:
```bash
ssh root@129.121.116.254
# Password: Hokoriam&0
```

### PM2 (Frontend Process Management)
```bash
# Check status of both frontends
pm2 status

# View live streaming logs
pm2 logs chatcrm-frontend-dev
pm2 logs chatcrm-frontend-prod

# Restart frontend
pm2 restart chatcrm-frontend-dev
pm2 restart chatcrm-frontend-prod
```

### Systemd (Backend FastAPI Management)
```bash
# Check service health
systemctl status chatcrm-backend-dev
systemctl status chatcrm-backend-prod

# View live streaming logs
journalctl -u chatcrm-backend-dev -f
journalctl -u chatcrm-backend-prod -f

# Restart backend
systemctl restart chatcrm-backend-dev
systemctl restart chatcrm-backend-prod
```

### PostgreSQL Database
```bash
# Access Development Database
sudo -u postgres psql -d chatcrm_dev

# Access Production Database
sudo -u postgres psql -d chatcrm_prod
```

### Nginx & SSL
```bash
# Test syntax & reload Nginx
nginx -t
systemctl reload nginx

# Check SSL certificates
certbot certificates
```
