# 🚀 ChatCRM Deployment, DevOps & Server Operations Guide

> **Document Scope**: Complete server configurations, automated deployment scripts, Nginx reverse proxies, systemd daemons, PM2 management, and environment variables.

---

## 1. Environments & Domain Architecture

ChatCRM runs in two isolated environments on the Hostinger Linux VPS:

| Environment | Frontend URL | Backend API URL | DB Name | Systemd Service | PM2 Process |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Development** (Staging) | `https://chatcrmtest.hokoriam.com` | `https://chatcrmtest.hokoriam.com/api` | `chatcrm_dev` | `chatcrm-backend-dev.service` | `chatcrm-frontend-dev` |
| **Production** | `https://chatcrm.hokoriam.com` | `https://chatcrm.hokoriam.com/api` | `chatcrm_prod` | `chatcrm-backend-prod.service` | `chatcrm-frontend-prod` |

---

## 2. Server Architecture & Port Mapping

```mermaid
graph TD
    Internet([Internet Traffic]) --> Nginx[Nginx Reverse Proxy :80 / :443 SSL]
    
    subgraph DevStack ["Dev / Staging Environment"]
        Nginx -->|chatcrmtest.hokoriam.com/api| DevBE[FastAPI Dev Backend :8001]
        Nginx -->|chatcrmtest.hokoriam.com/ws| DevBE
        Nginx -->|chatcrmtest.hokoriam.com/| DevFE[Next.js Dev Frontend :3001]
    end

    subgraph ProdStack ["Production Environment"]
        Nginx -->|chatcrm.hokoriam.com/api| ProdBE[FastAPI Prod Backend :8000]
        Nginx -->|chatcrm.hokoriam.com/ws| ProdBE
        Nginx -->|chatcrm.hokoriam.com/| ProdFE[Next.js Prod Frontend :3000]
    end

    DevBE --> PGDev[(PostgreSQL :5432 / chatcrm_dev)]
    ProdBE --> PGProd[(PostgreSQL :5432 / chatcrm_prod)]
```

---

## 3. Automated One-Click Deployment Scripts

Deployments are executed directly from your local machine using Python SSH automation scripts with live streaming output and automatic rollback:

### 3.1 Deploying to Development
```powershell
# From project root
python deploy-dev.py
# Or via npm shortcut
npm run deploy:dev
```
**Actions Performed by `deploy-dev.py`**:
1. Connects via SSH to VPS (`153.92.223.111`).
2. Pulls latest `main` branch into `/var/www/chatcrm-dev`.
3. Installs backend dependencies in python virtualenv and runs migrations.
4. Restarts `chatcrm-backend-dev.service`.
5. Builds Next.js frontend (`npm run build`) and reloads PM2 process `chatcrm-frontend-dev`.
6. Executes health checks against `https://chatcrmtest.hokoriam.com/api/` and frontend.

### 3.2 Deploying / Promoting to Production
```powershell
# From project root
python deploy-prod.py
# Or via npm shortcut
npm run deploy:prod
```

---

## 4. System Services Configuration

### 4.1 FastAPI Backend Systemd Daemon (`/etc/systemd/system/chatcrm-backend-prod.service`)
```ini
[Unit]
Description=ChatCRM Production FastAPI Backend
After=network.target postgresql.service

[Service]
User=root
WorkingDirectory=/var/www/chatcrm/backend
ExecStart=/var/www/chatcrm/backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 4
Restart=always
RestartSec=5
EnvironmentFile=/var/www/chatcrm/backend/.env

[Install]
WantedBy=multi-user.target
```

### 4.2 Next.js Frontend PM2 Ecosystem (`deployment/ecosystem.config.js`)
```javascript
module.exports = {
  apps: [
    {
      name: "chatcrm-frontend-prod",
      cwd: "/var/www/chatcrm/frontend",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      instances: "max",
      exec_mode: "cluster",
      env: {
        NODE_ENV: "production",
        PORT: 3000
      }
    }
  ]
};
```

---

## 5. Nginx Reverse Proxy Configuration (`/etc/nginx/sites-available/`)

Handles SSL termination via Let's Encrypt Certbot, WebSocket upgrading headers (`Upgrade: websocket`), static caching, and client max body size (50M for attachments/invoices).

```nginx
server {
    server_name chatcrm.hokoriam.com;

    client_max_body_size 50M;

    # FastAPI REST & WebSocket Reverse Proxy
    location /api/ {
        proxy_pass http://127.0.0.1:8000/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Next.js Frontend Reverse Proxy
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
}
```
