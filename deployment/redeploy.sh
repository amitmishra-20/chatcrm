#!/bin/bash
set -e

clear
echo "=========================================================="
echo "          ChatCRM Redeployment / Update Script            "
echo "=========================================================="
echo ""

# Check if running with sudo/root privileges
if [ "$EUID" -ne 0 ]; then
  echo "Error: Please run this script with sudo or as root."
  echo "Usage: sudo ./deployment/redeploy.sh"
  exit 1
fi

# Detect absolute path of project root
WORKDIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CURRENT_USER="${SUDO_USER:-$USER}"

echo "Project directory: $WORKDIR"
echo "Running updates for user: $CURRENT_USER"
echo ""

# 1. Pull latest code from GitHub
echo "Step 1: Pulling latest changes from Git..."
cd "$WORKDIR"
git pull

# 2. Update Backend
echo ""
echo "Step 2: Updating Python Backend..."
cd "$WORKDIR/backend"
# Install dependencies in venv
if [ -d ".venv" ]; then
  .venv/bin/pip install -r requirements.txt
elif [ -d "venv" ]; then
  venv/bin/pip install -r requirements.txt
else
  pip install -r requirements.txt
fi

# Restart backend service
echo "Restarting FastAPI Backend service..."
systemctl restart chatcrm-backend

# 3. Update Frontend
echo ""
echo "Step 3: Updating Next.js Frontend..."
cd "$WORKDIR/frontend"
# Install any new packages
npm install
# Rebuild the app
npm run build

# Restart PM2 process (run as the non-root user who owns PM2)
echo "Restarting Next.js Frontend in PM2..."
sudo -u $CURRENT_USER pm2 restart chatcrm-frontend

# 4. Reload Nginx
echo ""
echo "Step 4: Reloading Nginx..."
systemctl reload nginx

echo ""
echo "=========================================================="
echo "          Redeployment Completed Successfully!            "
echo "=========================================================="
echo "Your changes are now live at your domain!"
echo "=========================================================="
