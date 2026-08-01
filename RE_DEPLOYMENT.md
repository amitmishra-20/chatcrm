# ChatCRM Redeployment Guide

Follow these steps to deploy your local updates to the production VPS server.

---

## Step 1: Push Local Changes to GitHub
Merge your active development branch (`dev`) into the production branch (`main`) and push:

```bash
# Switch to main and merge dev
git checkout main
git merge dev

# Push main to GitHub
git push origin main
```

---

## Step 2: Run the Redeployment Command on the VPS
Access your VPS via SSH and run the centralized redeployment script. This script automatically pulls the latest code, installs dependencies, builds the frontend, and restarts the backend and web server services.

Execute the following in your terminal:

```bash
# 1. SSH into the production server
ssh root@129.121.86.90

# 2. Run the redeployment script directly
sudo /var/www/chatcrm/deployment/redeploy.sh
```

---

## What the Redeployment Script Does Automatically:
1. Pulls the latest commits from the `main` branch.
2. Installs Python dependencies in the backend virtual environment.
3. Restarts the Systemd FastAPI backend service (`chatcrm-backend`).
4. Installs Next.js dependencies and runs `npm run build`.
5. Restarts the Next.js PM2 process (`chatcrm-frontend`).
6. Reloads the Nginx web server.