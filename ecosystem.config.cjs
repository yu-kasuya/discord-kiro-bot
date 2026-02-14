module.exports = {
  apps: [
    {
      name: "kiro-bot",
      script: "dist/index.js",
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000,
    },
  ],
};
