import { hash } from "bcryptjs";
import { DatabaseService } from "./database.service";

export const DEMO_IDS = {
  companyId: "11111111-1111-4111-8111-111111111111",
  workplaceId: "22222222-2222-4222-8222-222222222222",
  personId: "33333333-3333-4333-8333-333333333333",
  relationId: "44444444-4444-4444-8444-444444444444",
  rhPersonId: "55555555-5555-4555-8555-555555555555",
  rhRelationId: "66666666-6666-4666-8666-666666666666",
};

export async function seedDemo(db: DatabaseService) {
  const pinHash = await hash("1234", 10);
  const existing = await db.query("SELECT id FROM people WHERE id = $1", [
    DEMO_IDS.personId,
  ]);

  if (!existing.rowCount) {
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
           id, person_id, company_id, workplace_id, journey_type, break_is_effective_time, role
         ) VALUES ($1, $2, $3, $4, 'diurna', false, 'trabajadora')`,
        [
          DEMO_IDS.relationId,
          DEMO_IDS.personId,
          DEMO_IDS.companyId,
          DEMO_IDS.workplaceId,
        ],
      );
    });
  }

  await db.query(
    `UPDATE employment_relations SET role = 'trabajadora' WHERE id = $1 AND role <> 'trabajadora'`,
    [DEMO_IDS.relationId],
  );

  const rh = await db.query("SELECT id FROM people WHERE id = $1", [DEMO_IDS.rhPersonId]);
  if (!rh.rowCount) {
    await db.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO people (id, company_id, full_name, employee_code, pin_hash)
         VALUES ($1, $2, $3, $4, $5)`,
        [DEMO_IDS.rhPersonId, DEMO_IDS.companyId, "Lucía Herrera", "RH-001", pinHash],
      );
      await client.query(
        `INSERT INTO employment_relations (
           id, person_id, company_id, workplace_id, journey_type, break_is_effective_time, role
         ) VALUES ($1, $2, $3, $4, 'diurna', false, 'rh')`,
        [
          DEMO_IDS.rhRelationId,
          DEMO_IDS.rhPersonId,
          DEMO_IDS.companyId,
          DEMO_IDS.workplaceId,
        ],
      );
    });
  } else {
    await db.query(`UPDATE employment_relations SET role = 'rh' WHERE id = $1`, [
      DEMO_IDS.rhRelationId,
    ]);
  }
}
