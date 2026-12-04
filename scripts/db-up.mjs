import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";
import { databaseUrl, isLocalDatabase, repoRoot, sslFor } from "./env.mjs";

async function canConnect(url) {
  const client = new pg.Client({ connectionString: url, ssl: sslFor(url) });
  try {
    await client.connect();
    await client.query("SELECT 1");
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

async function waitForDatabase(url) {
  for (let attempt = 1; attempt <= 40; attempt += 1) {
    if (await canConnect(url)) return;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 500));
  }
  throw new Error("PostgreSQL no aceptó conexiones a tiempo.");
}

function dockerAvailable() {
  const result = spawnSync("docker", ["version"], { stdio: "ignore", shell: true });
  return result.status === 0;
}

async function startEmbedded() {
  const imported = await import("embedded-postgres");
  const EmbeddedPostgres = imported.default;
  mkdirSync(resolve(repoRoot, ".data"), { recursive: true });
  const server = new EmbeddedPostgres({
    databaseDir: resolve(repoRoot, ".data/pg"),
    user: "kronos",
    password: "kronos",
    port: 5432,
    persistent: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
  });
  try {
    await server.initialise();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/already/i.test(message)) throw error;
  }
  await server.start();
  try {
    await server.createDatabase("kronos");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/already exists/i.test(message)) throw error;
  }
  return server;
}

export async function ensureDatabase() {
  const url = databaseUrl();
  if (!isLocalDatabase(url)) {
    console.log("DATABASE_URL apunta a un Postgres remoto (Supabase, Neon u otro).");
    await waitForDatabase(url);
    return { mode: "remote", async stop() {} };
  }
  if (await canConnect(url)) {
    console.log("PostgreSQL local ya acepta conexiones.");
    return { mode: "existing", async stop() {} };
  }
  if (dockerAvailable()) {
    console.log("Levantando PostgreSQL con Docker Compose.");
    const result = spawnSync("docker compose up -d", {
      cwd: repoRoot,
      stdio: "inherit",
      shell: true,
    });
    if (result.status !== 0) {
      throw new Error("Docker Compose no pudo levantar PostgreSQL.");
    }
    await waitForDatabase(url);
    return { mode: "docker", async stop() {} };
  }

  console.log("Docker no está en el PATH. Levantando PostgreSQL embebido en localhost:5432.");
  const server = await startEmbedded();
  await waitForDatabase(url);
  return {
    mode: "embedded",
    async stop() {
      await server.stop();
    },
  };
}

if (process.argv[1] && process.argv[1].endsWith("db-up.mjs")) {
  const running = await ensureDatabase();
  console.log(`Base lista (${running.mode}).`);
  if (running.mode === "embedded") {
    console.log("Deja esta terminal abierta. Ctrl+C detiene el Postgres embebido.");
    process.on("SIGINT", () => {
      void running.stop().finally(() => process.exit(0));
    });
  }
}
