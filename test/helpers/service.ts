/** Служба отдельным процессом — как на сервере: `scripts/service.ts <имя>`. */
import { APP_ROOT } from "@/config/config";

export type Service = {
  /** посылает SIGTERM и ждёт выхода */
  stop(): Promise<number>;
  log(): string;
};

export async function startService(name: string, env: Record<string, string> = {}): Promise<Service> {
  const child = Bun.spawn(["bun", "scripts/service.ts", name], {
    cwd: APP_ROOT,
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "inherit",
  });
  let log = "";
  let started = () => {};
  const ready = new Promise<void>((resolve) => (started = resolve));
  void (async () => {
    for await (const chunk of child.stdout.pipeThrough(new TextDecoderStream())) {
      log += chunk;
      if (/Server started|жду сообщений/.test(log)) started();
    }
  })();
  const failed = child.exited.then((code) => {
    throw new Error(`служба ${name} не запустилась, код ${code}:\n${log}`);
  });
  failed.catch(() => {});
  await Promise.race([ready, failed]);
  // «Server started» движок пишет до того, как порт открыт
  const url = process.env[`${name.toUpperCase()}_API_HOST`];
  while (url && !(await fetch(url).catch(() => null))) await Promise.race([Bun.sleep(20), failed]);
  return {
    log: () => log,
    async stop() {
      child.kill("SIGTERM");
      return child.exited;
    },
  };
}
