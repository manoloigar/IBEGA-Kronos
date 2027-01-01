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
  return { status: response.status, body };
}

async function login(employeeCode) {
  const result = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ employeeCode, pin: "1234" }),
  });
  if (result.status !== 201 && result.status !== 200) {
    throw new Error(`No entró ${employeeCode}: ${result.status}`);
  }
  return result.body.token;
}

const worker = await login("ANA-001");
const hr = await login("RH-001");

const current = await request("/api/rules/vigente", {
  headers: { authorization: `Bearer ${hr}` },
});
if (current.status !== 200 || !current.body?.payload) {
  throw new Error("RH no pudo leer la regla vigente.");
}

const denied = await request("/api/rules", {
  method: "POST",
  headers: { authorization: `Bearer ${worker}` },
  body: JSON.stringify({
    vigenteDesde: "2099-01-01",
    origen: "Intento de trabajadora",
    payload: current.body.payload,
  }),
});
if (denied.status !== 403) {
  throw new Error(`La trabajadora pudo publicar reglas: ${denied.status}`);
}

const invalid = await request("/api/rules", {
  method: "POST",
  headers: { authorization: `Bearer ${hr}` },
  body: JSON.stringify({
    vigenteDesde: "2099-01-01",
    origen: "Tope inválido de verificación",
    payload: { ...current.body.payload, topeSemanalHoras: -1 },
  }),
});
if (invalid.status !== 400) {
  throw new Error(`Un tope negativo se publicó: ${invalid.status}`);
}

const published = await request("/api/rules", {
  method: "POST",
  headers: { authorization: `Bearer ${hr}` },
  body: JSON.stringify({
    vigenteDesde: "2099-01-01",
    origen: "Verificación automática de RH",
    payload: current.body.payload,
  }),
});
if (published.status !== 201 && published.status !== 200) {
  throw new Error(`RH no pudo publicar: ${published.status} ${JSON.stringify(published.body)}`);
}

console.log("Reglas verificadas: solo RH publica y los topes inválidos se rechazan.");
