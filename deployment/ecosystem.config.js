module.exports = {
  apps: [
    {
      name: "chatcrm-frontend",
      cwd: "{{WORKDIR}}/frontend",
      script: "npm",
      args: "start",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env: {
        PORT: 3000,
        NODE_ENV: "production"
      }
    }
  ]
};
