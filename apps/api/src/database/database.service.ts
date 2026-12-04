import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";
import { seedDemo } from "./seed";

function sslFor(url: string): { rejectUnauthorized: false } | undefined {
  const local = /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
  return local ? undefined : { rejectUnauthorized: false };
}

function schemaPath(): string {
  const candidates = [
    resolve(process.cwd(), "db/schema.sql"),
    resolve(process.cwd(), "../../db/schema.sql"),
    resolve(__dirname, "../../../../db/schema.sql"),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("No se encontró db/schema.sql");
  return found;
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  readonly pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("Falta DATABASE_URL");
    this.pool = new Pool({
      connectionString,
      ssl: sslFor(connectionString),
    });
  }

  async onModuleInit() {
    await this.query(readFileSync(schemaPath(), "utf8"));
    await seedDemo(this);
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values: unknown[] = [],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, values);
  }

  async withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // La conexión ya está abortada; el release la saca del pool.
      }
      throw error;
    } finally {
      client.release();
    }
  }
}
