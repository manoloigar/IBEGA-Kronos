# IBEGA Kronos

Registro electrónico de jornada laboral para centros de trabajo en México. Kronos guarda la hora real de entrada, descanso y salida para que el patrón pueda llevar el registro que pide el artículo 132, fracción XXXIV, de la Ley Federal del Trabajo.

Las horas que se muestran son siempre las reales. Lo que pasa de la jornada ordinaria se desglosa como tiempo extra. El sistema no oculta, no redondea a la baja y no recorta lo trabajado.

Este corte es un primer incremento revisable, no el producto cerrado. La revisión de un abogado laboral sigue pendiente.

## Qué hace este incremento

- Acceso con código de empleado y PIN
- Layout aprobado: barra lateral en escritorio y barra flotante inferior en móvil, con Checado, Mi día, Incidencias y Más
- Pantallas de Checado, Mi día, Incidencias, Supervisor, RH, Reglas LFT, Exportar y Fotos
- Checado de entrada, descanso y salida, con cola local si no hay red
- Libro `time_events` de solo agregar, con hash SHA-256 encadenado
- Reglas LFT versionadas con fecha de vigencia (48 h semanales en 2026, 46 h desde el 1 de enero de 2027, hasta 40 h en 2030)
- Resumen del día y de la semana calculado con las reglas vigentes, incluido el extra que pasa del tope semanal
- Publicación de reglas reservada a RH; los topes inválidos se rechazan
- Datos de ejemplo marcados en Supervisor, RH, Incidencias, Exportar y Fotos

## Qué no entra todavía

Correcciones con firma de ambas partes persistidas, autorización real de tiempo extra, banco de horas, exportación PDF/CSV, ancla diaria del hash y el módulo de fotos con almacenamiento. Esos puntos quedan listados en el pull request.

## Stack

El repositorio ya traía TypeScript de punta a punta. Se respeta esa base:

| Parte | Ruta | Stack |
| --- | --- | --- |
| App web | `apps/web` | React 19, TypeScript, Vite 7, PWA |
| API | `apps/api` | NestJS 11, JWT, `pg` |
| Dominio | `packages/domain` | TypeScript, pruebas de Node |
| Base | `db/schema.sql` | PostgreSQL 16 |

La app web redirige `/api` a `http://localhost:3000` en desarrollo.

## Cómo correrlo

Hace falta Node.js. Docker es opcional.

```bash
npm install
cp .env.example .env
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:3000

Personas de ejemplo (solo desarrollo): `ANA-001` (trabajadora) y `RH-001` (publica reglas). PIN `1234`.

Variables (ver `.env.example`; nunca subas `.env`):

- `DATABASE_URL`
- `JWT_SECRET`
- `PORT` (por defecto `3000`)
- `WEB_ORIGIN` (por defecto `http://localhost:5173`)

## Pruebas

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run verify   # con la API en marcha: checa y confirma que la base rechaza un UPDATE
```

## Licencia

Todavía no hay licencia declarada. © IBEGA.
