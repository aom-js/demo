/* pm2: каждая служба — свой процесс. Запуск: pm2 start ecosystem.config.cjs */
const service = (name, instances = 1) => ({
  name: `aom-demo-${name}`,
  script: "scripts/service.ts",
  args: name,
  interpreter: "bun",
  exec_mode: "fork",
  instances,
  // остановка служб занимает до 10 секунд, раньше pm2 убивать не должен
  kill_timeout: 12_000,
  env: { NODE_ENV: "production" },
});

module.exports = {
  apps: [
    service("auth"),
    service("admin"),
    service("public"),
    service("files"),
    // сообщение берёт один из работников, поэтому их может быть несколько
    service("worker", 2),
  ],
};
