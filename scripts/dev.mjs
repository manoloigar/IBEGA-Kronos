import { spawn, spawnSync } from "node:child_process";
import { ensureDatabase } from "./db-up.mjs";
import { repoRoot } from "./env.mjs";

const children = [];

function run(command) {
  const child = spawn(command, [], {
    cwd: repoRoot,
    stdio: "inherit",
    shell: true,
  });
  children.push(child);
  return child;
}

function killChild(child) {
  if (!child.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
    return;
  }
  child.kill("SIGTERM");
}

const database = await ensureDatabase();
run("npm run build -w @kronos/domain");
const build = children.at(-1);
await new Promise((resolvePromise, reject) => {
  build.on("exit", (code) => {
    if (code === 0) resolvePromise();
    else reject(new Error("No se pudo compilar @kronos/domain"));
  });
});

run("npm run dev -w @kronos/api");
run("npm run dev -w @kronos/web");

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  for (const child of children) killChild(child);
  await database.stop();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
