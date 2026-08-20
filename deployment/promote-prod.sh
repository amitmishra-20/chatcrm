#!/bin/bash
set -e

echo "=========================================================="
echo "    Promoting Development to Production Environment       "
echo "=========================================================="

DEV_DIR="/var/www/chatcrm-dev"
PROD_DIR="/var/www/chatcrm-prod"

if [ ! -d "$DEV_DIR" ]; then
    echo "Error: Dev directory $DEV_DIR not found."
    exit 1
fi

mkdir -p "$PROD_DIR"

echo "1. Syncing tested code to Production (preserving production configs & storage)..."
rsync -av --delete \
    --exclude='.venv' \
    --exclude='node_modules' \
    --exclude='.next' \
    --exclude='backend/.env' \
    --exclude='frontend/.env.local' \
    --exclude='backend/storage/' \
    "$DEV_DIR/" "$PROD_DIR/"

echo "2. Setting up Python backend in Production..."
cd "$PROD_DIR/backend"
if [ ! -d ".venv" ]; then
    python3 -m venv .venv
fi
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

# Ensure storage directory exists
mkdir -p storage/pdfs storage/backups

echo "3. Building Next.js Frontend in Production..."
cd "$PROD_DIR/frontend"
echo "NEXT_PUBLIC_API_URL=https://chatcrm.hokoriam.com/api" > .env.local
npm install
npm run build

echo "4. Restarting Production Services..."
systemctl restart chatcrm-backend-prod
pm2 restart chatcrm-frontend-prod || pm2 start /var/www/ecosystem.config.js --only chatcrm-frontend-prod
pm2 save

echo ""
echo "=========================================================="
echo "   Promotion to Production Completed Successfully!        "
echo "=========================================================="
echo "Production URL: https://chatcrm.hokoriam.com"
