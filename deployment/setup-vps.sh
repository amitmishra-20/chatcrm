#!/bin/bash
set -e

echo "=========================================================="
echo "      ChatCRM Master VPS Multi-Environment Installer       "
echo "=========================================================="
echo ""

if [ "$EUID" -ne 0 ]; then
  echo "Error: Please run as root."
  exit 1
fi

ADMIN_EMAIL="gauravvspandey@gmail.com"
DEV_DOMAIN="chatcrmtest.hokoriam.com"
PROD_DOMAIN="chatcrm.hokoriam.com"

echo "1. Installing System Packages (PostgreSQL, Nginx, Certbot, Python3, Node.js)..."
apt-get update -y
apt-get install -y postgresql postgresql-contrib libpq-dev nginx certbot python3-certbot-nginx \
    python3-venv python3-pip python3-dev build-essential curl git rsync ufw

# Ensure Node.js 20+ is installed
if ! command -v node &> /dev/null; then
    echo "Installing Node.js v22..."
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt-get install -y nodejs
fi

# Ensure PM2 is installed
if ! command -v pm2 &> /dev/null; then
    echo "Installing PM2 globally..."
    npm install -g pm2
fi

echo "2. Setting up PostgreSQL Databases..."
systemctl enable postgresql
systemctl start postgresql

DEV_DB_PASS="ChatCRM_Dev_Pass_2026!"
PROD_DB_PASS="ChatCRM_Prod_Pass_2026!"

sudo -u postgres psql <<EOF
-- Development Database
DO \$\$
BEGIN
   IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'chatcrm_dev_user') THEN
      CREATE ROLE chatcrm_dev_user WITH LOGIN PASSWORD '$DEV_DB_PASS';
   ELSE
      ALTER ROLE chatcrm_dev_user WITH PASSWORD '$DEV_DB_PASS';
   END IF;
END
\$\$;

SELECT 'CREATE DATABASE chatcrm_dev OWNER chatcrm_dev_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'chatcrm_dev')\gexec

GRANT ALL PRIVILEGES ON DATABASE chatcrm_dev TO chatcrm_dev_user;

-- Production Database
DO \$\$
BEGIN
   IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'chatcrm_prod_user') THEN
      CREATE ROLE chatcrm_prod_user WITH LOGIN PASSWORD '$PROD_DB_PASS';
   ELSE
      ALTER ROLE chatcrm_prod_user WITH PASSWORD '$PROD_DB_PASS';
   END IF;
END
\$\$;

SELECT 'CREATE DATABASE chatcrm_prod OWNER chatcrm_prod_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'chatcrm_prod')\gexec

GRANT ALL PRIVILEGES ON DATABASE chatcrm_prod TO chatcrm_prod_user;
EOF

echo "PostgreSQL databases & users created successfully."

echo "3. Creating Directory Layout..."
mkdir -p /var/www/chatcrm-dev
mkdir -p /var/www/chatcrm-prod

echo "4. Deploying Development Environment..."
cd /var/www/chatcrm-dev/backend
if [ ! -d ".venv" ]; then
    python3 -m venv .venv
fi
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

DEV_SECRET=$(python3 -c "import secrets; print(secrets.token_hex(32))")
cat <<EOF > /var/www/chatcrm-dev/backend/.env
CHATCRM_SECRET_KEY=$DEV_SECRET
CHATCRM_ALLOWED_ORIGIN=https://$DEV_DOMAIN,http://$DEV_DOMAIN,http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001
DATABASE_URL=postgresql://chatcrm_dev_user:$DEV_DB_PASS@localhost:5432/chatcrm_dev
PORT=8001
CHATCRM_PORT=8001
CHATCRM_ADMIN_PASSWORD=admin123
EOF
mkdir -p storage/pdfs storage/backups

cd /var/www/chatcrm-dev/frontend
cat <<EOF > .env.local
NEXT_PUBLIC_API_URL=https://$DEV_DOMAIN/api
PORT=3001
EOF
npm install
npm run build

echo "5. Deploying Production Environment..."
cd /var/www/chatcrm-prod/backend
if [ ! -d ".venv" ]; then
    python3 -m venv .venv
fi
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

PROD_SECRET=$(python3 -c "import secrets; print(secrets.token_hex(32))")
cat <<EOF > /var/www/chatcrm-prod/backend/.env
CHATCRM_SECRET_KEY=$PROD_SECRET
CHATCRM_ALLOWED_ORIGIN=https://$PROD_DOMAIN,http://$PROD_DOMAIN
DATABASE_URL=postgresql://chatcrm_prod_user:$PROD_DB_PASS@localhost:5432/chatcrm_prod
PORT=8000
CHATCRM_PORT=8000
CHATCRM_ADMIN_PASSWORD=admin123
EOF
mkdir -p storage/pdfs storage/backups

cd /var/www/chatcrm-prod/frontend
cat <<EOF > .env.local
NEXT_PUBLIC_API_URL=https://$PROD_DOMAIN/api
PORT=3000
EOF
npm install
npm run build

echo "6. Configuring Systemd Services..."
cp /var/www/chatcrm-dev/deployment/chatcrm-backend-dev.service /etc/systemd/system/chatcrm-backend-dev.service
cp /var/www/chatcrm-prod/deployment/chatcrm-backend-prod.service /etc/systemd/system/chatcrm-backend-prod.service

systemctl daemon-reload
systemctl enable --now chatcrm-backend-dev
systemctl restart chatcrm-backend-dev
systemctl enable --now chatcrm-backend-prod
systemctl restart chatcrm-backend-prod

echo "7. Configuring PM2 for Frontends..."
cp /var/www/chatcrm-dev/deployment/ecosystem.config.js /var/www/ecosystem.config.js
cp /var/www/chatcrm-dev/deployment/deploy-dev.sh /var/www/deploy-dev.sh
cp /var/www/chatcrm-dev/deployment/promote-prod.sh /var/www/promote-prod.sh
chmod +x /var/www/deploy-dev.sh /var/www/promote-prod.sh

pm2 start /var/www/ecosystem.config.js
pm2 save
env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u root --hp /root || true

echo "8. Configuring Nginx..."
cp /var/www/chatcrm-dev/deployment/nginx-dev.conf /etc/nginx/sites-available/chatcrm-dev
cp /var/www/chatcrm-dev/deployment/nginx-prod.conf /etc/nginx/sites-available/chatcrm-prod

ln -sf /etc/nginx/sites-available/chatcrm-dev /etc/nginx/sites-enabled/
ln -sf /etc/nginx/sites-available/chatcrm-prod /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default || true

nginx -t
systemctl restart nginx

echo "9. Setting up SSL Certificates with Certbot..."
certbot --nginx -d $DEV_DOMAIN -d $PROD_DOMAIN --non-interactive --agree-tos -m $ADMIN_EMAIL --redirect || {
    echo "Warning: SSL certification encountered an issue. Falling back to HTTP while DNS settles."
}

echo "10. Configuring Firewall..."
ufw allow OpenSSH || true
ufw allow 'Nginx Full' || true
echo "y" | ufw enable || true

echo ""
echo "=========================================================="
echo "       Setup & Deployment Completed Successfully!         "
echo "=========================================================="
echo "Development:"
echo "  - URL:     https://$DEV_DOMAIN"
echo "  - API:     https://$DEV_DOMAIN/api"
echo "  - Port:    Frontend :3001 | Backend :8001"
echo "  - DB:      PostgreSQL (chatcrm_dev)"
echo ""
echo "Production:"
echo "  - URL:     https://$PROD_DOMAIN"
echo "  - API:     https://$PROD_DOMAIN/api"
echo "  - Port:    Frontend :3000 | Backend :8000"
echo "  - DB:      PostgreSQL (chatcrm_prod)"
echo ""
echo "Management Commands on Server:"
echo "  - Deploy Dev:      /var/www/deploy-dev.sh"
echo "  - Promote to Prod: /var/www/promote-prod.sh"
echo "  - PM2 Status:      pm2 status"
echo "  - Backend Logs:    journalctl -u chatcrm-backend-dev -f"
echo "                     journalctl -u chatcrm-backend-prod -f"
echo "=========================================================="
