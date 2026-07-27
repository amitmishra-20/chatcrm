#!/bin/bash

# Exit immediately if a command exits with a non-zero status
set -e

# Clear screen
clear
echo "=========================================================="
echo "          ChatCRM VPS Automated Deployer                  "
echo "=========================================================="
echo ""

# Check if running with sudo/root privileges
if [ "$EUID" -ne 0 ]; then
  echo "Error: Please run this script with sudo or as root."
  echo "Usage: sudo ./deployment/deploy.sh"
  exit 1
fi

# Detect absolute path of project root
WORKDIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CURRENT_USER="${SUDO_USER:-$USER}"

echo "Installation directory detected: $WORKDIR"
echo "Deploying for user: $CURRENT_USER"
echo ""

# Read options from arguments if provided
DOMAIN="${1}"
USE_SSL="${2}"

# Ask for domain name if not provided
if [ -z "$DOMAIN" ]; then
  read -p "Enter your domain name or VPS public IP for Nginx [chatcrm.hokoriam.com]: " DOMAIN
  DOMAIN=${DOMAIN:-chatcrm.hokoriam.com}
fi

# Ask for SSL choice if not provided
if [ -z "$USE_SSL" ]; then
  read -p "Will you use SSL/HTTPS? (y/n) [n]: " USE_SSL
fi

if [[ "$USE_SSL" =~ ^[Yy]$ ]]; then
  API_URL="https://$DOMAIN/api"
else
  API_URL="http://$DOMAIN/api"
fi

echo ""
echo "Configuring with:"
echo "  - Domain/IP: $DOMAIN"
echo "  - API URL: $API_URL"
echo ""

# 1. Install System Dependencies
echo "Step 1: Installing system dependencies..."
if [ -f /etc/debian_version ]; then
    # Debian/Ubuntu
    apt-get update
    apt-get install -y curl git python3 python3-venv python3-pip nginx
    
    # Install Node.js (v20) if not installed
    if ! command -v node &> /dev/null; then
        echo "Installing Node.js..."
        curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
        apt-get install -y nodejs
    fi
elif [ -f /etc/redhat-release ] || [ -f /etc/system-release ] || [ -f /etc/almalinux-release ]; then
    # AlmaLinux/Rocky Linux/CentOS
    dnf update -y
    dnf install -y curl git python3 python3-pip nginx
    
    # Install Node.js if not installed
    if ! command -v node &> /dev/null; then
        echo "Installing Node.js..."
        dnf module enable nodejs:20 -y
        dnf install -y nodejs
    fi
else
    echo "Unsupported OS distribution. Please install Node.js, Python, Git, and Nginx manually."
    exit 1
fi

# Install PM2 globally
if ! command -v pm2 &> /dev/null; then
    echo "Installing PM2 globally..."
    npm install -g pm2
fi

# 2. Setup Backend env and requirements
echo ""
echo "Step 2: Setting up Python Backend..."
cd "$WORKDIR/backend"

if [ ! -d ".venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv .venv
fi

echo "Installing backend dependencies..."
.venv/bin/pip install -r requirements.txt

# Create .env if not exists
if [ ! -f ".env" ]; then
    echo "Creating .env file..."
    SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_hex(32))")
    echo "CHATCRM_SECRET_KEY=$SECRET_KEY" > .env
    echo "CHATCRM_ALLOWED_ORIGIN=$API_URL" >> .env
fi

# Ensure storage directory has correct permissions
mkdir -p storage/pdfs
chown -R $CURRENT_USER:$CURRENT_USER "$WORKDIR/backend"

# 3. Setup Frontend env and build
echo ""
echo "Step 3: Building Next.js Frontend..."
cd "$WORKDIR/frontend"

# Create .env.local with build API URL
echo "NEXT_PUBLIC_API_URL=$API_URL" > .env.local

echo "Installing frontend dependencies..."
npm install

echo "Building Next.js app (this may take a few minutes)..."
npm run build
chown -R $CURRENT_USER:$CURRENT_USER "$WORKDIR/frontend"

# 4. Configure Systemd for Backend
echo ""
echo "Step 4: Setting up Systemd Service for Backend..."
# Replace placeholders in template
SED_USER=$(echo $CURRENT_USER | sed 's/\//\\\//g')
SED_WORKDIR=$(echo $WORKDIR | sed 's/\//\\\//g')

sed -e "s/{{USER}}/$SED_USER/g" -e "s/{{WORKDIR}}/$SED_WORKDIR/g" \
    "$WORKDIR/deployment/chatcrm-backend.service" > /etc/systemd/system/chatcrm-backend.service

systemctl daemon-reload
systemctl enable chatcrm-backend
systemctl restart chatcrm-backend

# 5. Configure PM2 for Frontend
echo ""
echo "Step 5: Setting up PM2 for Frontend..."
cd "$WORKDIR"
sed -e "s/{{WORKDIR}}/$SED_WORKDIR/g" \
    "$WORKDIR/deployment/ecosystem.config.js" > "$WORKDIR/ecosystem.config.js"

# Run PM2 as the current user, not root (for security)
sudo -u $CURRENT_USER pm2 start "$WORKDIR/ecosystem.config.js"
sudo -u $CURRENT_USER pm2 save

# Setup PM2 startup script
pm2 startup | tail -n 1 | bash || true

# 6. Configure Nginx
echo ""
echo "Step 6: Configuring Nginx Reverse Proxy..."
# Make sure directory exists
mkdir -p /etc/nginx/sites-available

# Replace server_name in nginx configuration
sed "s/chatcrm.hokoriam.com/$DOMAIN/g" "$WORKDIR/deployment/nginx.conf" > /etc/nginx/sites-available/chatcrm

# Enable Nginx configuration
if [ -f /etc/debian_version ]; then
    ln -sf /etc/nginx/sites-available/chatcrm /etc/nginx/sites-enabled/
    rm -f /etc/nginx/sites-enabled/default || true
else
    # RedHat-like systems use conf.d
    cp /etc/nginx/sites-available/chatcrm /etc/nginx/conf.d/chatcrm.conf
fi

# Test Nginx and reload
nginx -t
systemctl restart nginx

echo ""
echo "=========================================================="
echo "         Deployment Completed Successfully!               "
echo "=========================================================="
echo "Your ChatCRM application is running!"
echo "Frontend URL: http://$DOMAIN"
echo "Backend API:  http://$DOMAIN/api"
echo ""
echo "Next Steps:"
echo "1. Log in at http://$DOMAIN with user ID 'admin' and password 'admin123'."
echo "2. Setup SSL with Certbot for HTTPS and Secure WebSockets (wss://):"
echo "   sudo apt install certbot python3-certbot-nginx -y"
echo "   sudo certbot --nginx -d $DOMAIN"
echo "=========================================================="
