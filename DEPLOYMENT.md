# Hosting ChatCRM on a Bluehost VPS (Or Any Linux VPS)

This guide provides step-by-step instructions to host the ChatCRM full-stack application (FastAPI backend + Next.js frontend + SQLite database) on a Linux VPS (Virtual Private Server) from Bluehost.

---

## Architecture Overview
* **Frontend**: Next.js (runs on port `3000`, managed by **PM2**)
* **Backend**: FastAPI (runs on port `8000`, managed by **Systemd**)
* **Database**: SQLite (local database file: `backend/chatcrm.db`)
* **Reverse Proxy**: Nginx (listens on ports `80`/`443`, routes requests to the appropriate service, handles WebSockets and SSL)

---

## Prerequisites
Before you start, make sure you have:
1. A **Bluehost VPS** running a Linux distribution (Ubuntu 22.04+ or AlmaLinux/CentOS is highly recommended).
2. **SSH Root Access** or a user with `sudo` privileges.
3. A **Domain Name** (e.g., `chatcrm.hokoriam.com`) pointing to your VPS public IP. 
   * *Note: Go to your domain registrar (e.g., GoDaddy, Namecheap, Bluehost DNS) and create an **A Record** pointing to your VPS IP address.*

---

## Automated Deployment (Recommended)

The project includes an automated deployment script that installs system dependencies (Python, Node.js, Nginx, PM2), configures environment variables, builds the frontend, and registers processes as services.

### Step 1: SSH into your VPS
Open a terminal (PowerShell, Command Prompt, or Terminal on macOS/Linux) and log in to your VPS:
```bash
ssh root@YOUR_VPS_IP
```
*(If you have a non-root sudo user, replace `root` with your username).*

### Step 2: Clone or Copy the Codebase
Clone the project onto your VPS under `/var/www/`:
```bash
mkdir -p /var/www
cd /var/www
git clone https://github.com/YOUR_USERNAME/ChatCRM.git chatcrm
cd chatcrm
```
*(Alternatively, you can upload the zip of the project files to the VPS via SFTP/FileZilla).*

### Step 3: Run the Installer Script
Execute the installer with root/sudo privileges:
```bash
# Make the script executable
chmod +x deployment/deploy.sh

# Run the deployment script
sudo ./deployment/deploy.sh
```

During execution, the script will:
* Ask for your **domain name** (or VPS IP if you don't have a domain yet).
* Ask if you plan to use **SSL/HTTPS** (if yes, it configures `https://` URLs for API endpoints).
* Setup all required software, build the React/Next.js frontend, and start both servers.

---

## Manual Deployment Steps
If you prefer to set up the system manually (or if you encounter issues with the installer), follow these steps:

### 1. Install System Requirements
**For Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install -y curl git python3 python3-venv python3-pip nginx
# Install Node.js v20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt install -y nodejs
```

**For AlmaLinux/CentOS:**
```bash
sudo dnf update -y
sudo dnf install -y curl git python3 python3-pip nginx
# Install Node.js v20
sudo dnf module enable nodejs:20 -y
sudo dnf install -y nodejs
```

Install **PM2** globally:
```bash
sudo npm install -g pm2
```

### 2. Configure the Backend (FastAPI)
```bash
cd /var/www/chatcrm/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Setup production environment
cp .env.example .env
# Edit .env and replace CHATCRM_SECRET_KEY with a secure random key
# and CHATCRM_ALLOWED_ORIGIN with your domain (e.g., https://chatcrm.hokoriam.com)
```

Create the Backend Service file `/etc/systemd/system/chatcrm-backend.service`:
```ini
[Unit]
Description=ChatCRM FastAPI Backend
After=network.target

[Service]
User=root # Or your VPS username
WorkingDirectory=/var/www/chatcrm/backend
ExecStart=/var/www/chatcrm/backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --root-path /api
Restart=always
RestartSec=5
Environment=PYTHONUNBUFFERED=1
EnvironmentFile=/var/www/chatcrm/backend/.env

[Install]
WantedBy=multi-user.target
```
Enable and start the service:
```bash
sudo systemctl daemon-reload
sudo systemctl enable chatcrm-backend
sudo systemctl start chatcrm-backend
```

### 3. Build & Run the Frontend (Next.js)
```bash
cd /var/www/chatcrm/frontend
# Configure build time API URL (Set to http://your-domain/api or https://your-domain/api)
echo "NEXT_PUBLIC_API_URL=https://chatcrm.hokoriam.com/api" > .env.local

npm install
npm run build
```

Start Next.js using PM2. Create `ecosystem.config.js` in `/var/www/chatcrm/`:
```javascript
module.exports = {
  apps: [
    {
      name: "chatcrm-frontend",
      cwd: "/var/www/chatcrm/frontend",
      script: "npm",
      args: "start",
      instances: 1,
      autorestart: true,
      env: {
        PORT: 3000,
        NODE_ENV: "production"
      }
    }
  ]
};
```
Start the frontend:
```bash
pm2 start /var/www/chatcrm/ecosystem.config.js
pm2 save
pm2 startup
```

### 4. Configure Nginx Reverse Proxy
Copy [deployment/nginx.conf](file:///var/www/chatcrm/deployment/nginx.conf) to your Nginx configuration directory:
* **Ubuntu/Debian**: `/etc/nginx/sites-available/chatcrm` and link it to `/etc/nginx/sites-enabled/`:
  ```bash
  sudo ln -sf /etc/nginx/sites-available/chatcrm /etc/nginx/sites-enabled/
  sudo rm -f /etc/nginx/sites-enabled/default
  ```
* **AlmaLinux/CentOS**: Copy to `/etc/nginx/conf.d/chatcrm.conf`

Edit the file to replace `chatcrm.example.com` with your real domain.
Test and reload Nginx:
```bash
sudo nginx -t
sudo systemctl restart nginx
```

---

## SSL Configuration (Highly Recommended)
To enable HTTPS and secure WebSockets (`wss://`), generate a certificate using Let's Encrypt Certbot:

**For Ubuntu/Debian:**
```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d chatcrm.hokoriam.com
```

**For AlmaLinux/CentOS:**
```bash
sudo dnf install epel-release -y
sudo dnf install certbot python3-certbot-nginx -y
sudo certbot --nginx -d chatcrm.hokoriam.com
```
Follow the interactive prompts. Certbot will automatically edit your Nginx configuration to enable SSL, bind port 443, and set up automatic renewal cron jobs.

---

## Management & Commands

### Checking Service Logs
If things aren't working as expected, inspect the logs of your frontend and backend:

* **Backend Logs (FastAPI)**:
  ```bash
  sudo journalctl -u chatcrm-backend -f
  ```
* **Frontend Logs (Next.js)**:
  ```bash
  pm2 logs chatcrm-frontend
  ```
* **Nginx Error Logs**:
  ```bash
  sudo tail -f /var/log/nginx/error.log
  ```

### Restarting Services
* **Restart Backend**:
  ```bash
  sudo systemctl restart chatcrm-backend
  ```
* **Restart Frontend**:
  ```bash
  pm2 restart chatcrm-frontend
  ```
* **Restart Nginx**:
  ```bash
  sudo systemctl restart nginx
  ```

## Redeploying Updates

To update your live website after making changes to the codebase, follow this two-step workflow:

### Step 1: On your Local Computer (Push Changes)
Whenever you modify files or add features on your local computer, open a terminal on your computer and run:
```bash
# 1. Stage all your changes
git add .

# 2. Commit the changes
git commit -m "Describe what changes you made"

# 3. Push to GitHub
git push origin main
```

# 1. Run git pull to get the newly added redeploy.sh file
git pull origin main

# 2. Make the script executable
chmod +x deployment/redeploy.sh

# 3. Run the redeployment script
sudo ./deployment/redeploy.sh


### Step 2: On your VPS Server (Pull and Make Live)
Log into your VPS via SSH, go to the project directory, and run the redeployment script:
```bash
# 1. Navigate to the project directory
cd /var/www/chatcrm

# 2. Make the script executable (first time only)
chmod +x deployment/redeploy.sh

# 3. Run the update script with sudo
sudo ./deployment/redeploy.sh
```

The script automatically pulls the latest changes from GitHub, updates any Python and npm dependencies, rebuilds the Next.js frontend, and restarts both services.

---

## Troubleshooting

### 1. WebSockets Connect Fails
* **Symptom**: Chat does not load or you see "Chat socket connection failed" errors.
* **Solution**: Ensure your reverse proxy configuration for `/api/chat/ws/` is exact and sets `Connection "upgrade"` and `Upgrade $http_upgrade` headers. If using HTTPS, ensure you connect to `wss://` and not `ws://` (our frontend does this automatically if `NEXT_PUBLIC_API_URL` starts with `https://`).

### 2. 502 Bad Gateway
* **Symptom**: Nginx shows 502 error when accessing frontend or API.
* **Solution**: Check if the services are actually running:
  * Check backend: `sudo systemctl status chatcrm-backend`
  * Check frontend: `pm2 status`
  * If they are dead, check the logs above to identify the runtime error (missing environment variables, port conflicts, etc.).

### 3. File Permissions / PDF Generation Error
* **Symptom**: PDF generation fails when download invoice is requested.
* **Solution**: Ensure the backend systemd user (e.g. `root` or `deploy`) has write access to the `/var/www/chatcrm/backend/storage` directory:
  ```bash
  sudo chmod -R 775 /var/www/chatcrm/backend/storage
  ```
