# Deployment Guide

## Step 0: Push Local Changes to GitHub
On your local computer, push the changes to both `child-branch` and `main` branches:
```bash
# Push the active child-branch
git checkout child-branch
git push origin child-branch

# Merge changes to main and push
git checkout main
git merge child-branch
git push origin main
```

## Step 1: Access your VPS via SSH
Open your terminal and log in to your server:

bash
ssh root@129.121.86.90

Step 2: Navigate to the Project Root
Once logged in, go to the application directory:

bash
cd /var/www/chatcrm


Step 3: Pull the Latest Commits
Fetch the updates you just pushed to the main branch:
bash
git pull origin main

Step 4: Run the Redeployment Script
Make the script executable (first time only) and run the updater:

bash
chmod +x deployment/redeploy.sh
sudo ./deployment/redeploy.sh