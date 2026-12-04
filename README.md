# IBEGA Kronos

Registro electrónico de jornada para el art. 132 fr. XXXIV de la LFT. Este corte cubre el checado de entrada, salida y descanso: la hora se guarda aunque no haya red, y el servidor la agrega a un libro que no se puede editar ni borrar.

Las horas que se muestran son las reales. Lo que rebasa la jornada ordinaria se desglosa como tiempo extra.

## Arranque

```bash
npm install
npm run dev
```

La app queda en http://localhost:5173 y la API en http://localhost:3000.

Persona de ejemplo: código `ANA-001`, PIN `1234`.

`npm test` corre las reglas de jornada y el formato del hash. Con la API en marcha, `npm run verify` hace un par entrada/salida y comprueba que la base rechace un `UPDATE`.

## Bases de datos

Las dos rutas usan la misma `DATABASE_URL` y el mismo `db/schema.sql`.

- Local con Docker: `docker compose up -d` (o `npm run dev`, que lo intenta si `docker` está en el PATH).
- Local sin Docker: `npm run dev` descarga un PostgreSQL embebido en `.data/pg` y lo deja en `localhost:5432`.
- Supabase o Neon: copia `.env.supabase.example` sobre `.env`, pega la cadena de conexión y arranca. No se levanta un Postgres local si el host no es `localhost`.

## Lo que todavía no está

Panel de supervisor y RH, correcciones con doble firma, motor completo de reglas por año, exportación PDF/CSV, ancla diaria y nómina. La revisión de un abogado laboral sigue pendiente antes de tratar esto como MVP cerrado.
