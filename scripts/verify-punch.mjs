import pg from "pg";
import { databaseUrl, sslFor } from "./env.mjs";

const api = process.env.API_URL ?? "http://localhost:3000";

async function request(path, options = {}) {
  const response = await fetch(`${api}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(`${response.status} ${path}: ${JSON.stringify(body)}`);
  }
  return body;
}

const login = await request("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ employeeCode: "ANA-001", pin: "1234" }),
});

const headers = { authorization: `Bearer ${login.token}` };
let session = await request("/api/auth/me", { headers });

async function punch(type) {
  return request("/api/events", {
    method: "POST",
    headers,
    body: JSON.stringify({
      id: crypto.randomUUID(),
      type,
      deviceTime: new Date().toISOString(),
      deviceLabel: "verify-punch",
    }),
  });
}

if (session.state === "en_descanso") await punch("descanso_fin");
session = await request("/api/auth/me", { headers });
if (session.state === "en_jornada") await punch("salida");

const entrada = await punch("entrada");
const salida = await punch("salida");
session = await request("/api/auth/me", { headers });

if (!session.chainIntact) {
  throw new Error("La cadena de hash no verificó.");
}
if (!entrada.hash || entrada.hash.length !== 64) {
  throw new Error("La entrada no trajo hash.");
}
if (salida.prevHash) {
  throw new Error("La respuesta no debe exponer el hash previo.");
}
const todayIds = new Set(session.todayEvents.map((event) => event.id));
if (!todayIds.has(entrada.id) || !todayIds.has(salida.id)) {
  throw new Error("El día de hoy no incluye el par entrada/salida.");
}

const client = new pg.Client({
  connectionString: databaseUrl(),
  ssl: sslFor(databaseUrl()),
});
await client.connect();
let blocked = false;
try {
  await client.query("UPDATE time_events SET method = 'alterado' WHERE id = $1", [
    entrada.id,
  ]);
} catch (error) {
  blocked = /solo agregado/i.test(error.message);
}
await client.end();
if (!blocked) {
  throw new Error("El libro permitió un UPDATE.");
}

console.log(`Checado verificado. Entrada ${entrada.folio}, salida ${salida.folio}.`);
console.log("La base rechazó modificar el evento.");
