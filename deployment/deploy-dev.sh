#!/bin/bash
set -e

echo "=========================================================="
echo "      Deploying / Updating Development Environment        "
echo "=========================================================="

DEV_DIR="/var/www/chatcrm-dev"

if [ ! -d "$DEV_DIR" ]; then
    echo "Error: Development directory $DEV_DIR does not exist."
    exit 1
fi

cd "$DEV_DIR"

echo "1. Updating backend dependencies..."
cd "$DEV_DIR/backend"
if [ ! -d ".venv" ]; then
    python3 -m venv .venv
fi
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

echo "2. Building frontend..."
cd "$DEV_DIR/frontend"
npm install
npm run build

echo "3. Restarting Development Services..."
systemctl restart chatcrm-backend-dev
pm2 restart chatcrm-frontend-dev || pm2 start /var/www/ecosystem.config.js --only chatcrm-frontend-dev
pm2 save

echo ""
echo "Development deployment completed successfully!"
echo "URL: https://chatcrmtest.hokoriam.com"
