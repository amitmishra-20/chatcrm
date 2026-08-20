module.exports = {
  apps: [
    {
      name: "chatcrm-frontend-dev",
      cwd: "/var/www/chatcrm-dev/frontend",
      script: "npm",
      args: "start",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "1000M",
      env: {
        PORT: 3001,
        NODE_ENV: "production"
      }
    },
    {
      name: "chatcrm-frontend-prod",
      cwd: "/var/www/chatcrm-prod/frontend",
      script: "npm",
      args: "start",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "1500M",
      env: {
        PORT: 3000,
        NODE_ENV: "production"
      }
    }
  ]
};
