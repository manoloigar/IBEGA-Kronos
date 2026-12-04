import { hash } from "bcryptjs";
import { DatabaseService } from "./database.service";

export const DEMO_IDS = {
  companyId: "11111111-1111-4111-8111-111111111111",
  workplaceId: "22222222-2222-4222-8222-222222222222",
  personId: "33333333-3333-4333-8333-333333333333",
  relationId: "44444444-4444-4444-8444-444444444444",
};

export async function seedDemo(db: DatabaseService) {
  const existing = await db.query("SELECT id FROM people WHERE id = $1", [
    DEMO_IDS.personId,
  ]);
  if (existing.rowCount) return;

  const pinHash = await hash("1234", 10);
  await db.withTransaction(async (client) => {
    await client.query(
      `INSERT INTO companies (id, legal_name, rfc, breaks_enabled)
       VALUES ($1, $2, $3, true)`,
      [DEMO_IDS.companyId, "IBEGA Demo S.A. de C.V.", "XAXX010101000"],
    );
    await client.query(
      `INSERT INTO workplaces (id, company_id, name, time_zone)
       VALUES ($1, $2, $3, $4)`,
      [
        DEMO_IDS.workplaceId,
        DEMO_IDS.companyId,
        "Matriz",
        "America/Mexico_City",
      ],
    );
    await client.query(
      `INSERT INTO people (id, company_id, full_name, employee_code, pin_hash)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        DEMO_IDS.personId,
        DEMO_IDS.companyId,
        "Ana Pérez",
        "ANA-001",
        pinHash,
      ],
    );
    await client.query(
      `INSERT INTO employment_relations (
         id, person_id, company_id, workplace_id, journey_type, break_is_effective_time
       ) VALUES ($1, $2, $3, $4, 'diurna', false)`,
      [
        DEMO_IDS.relationId,
        DEMO_IDS.personId,
        DEMO_IDS.companyId,
        DEMO_IDS.workplaceId,
      ],
    );
  });
}
