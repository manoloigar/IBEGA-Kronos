CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY,
  legal_name text NOT NULL,
  rfc text,
  breaks_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workplaces (
  id uuid PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES companies (id),
  name text NOT NULL,
  time_zone text NOT NULL DEFAULT 'America/Mexico_City'
);

CREATE TABLE IF NOT EXISTS people (
  id uuid PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES companies (id),
  full_name text NOT NULL,
  employee_code text NOT NULL,
  pin_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, employee_code)
);

CREATE TABLE IF NOT EXISTS employment_relations (
  id uuid PRIMARY KEY,
  person_id uuid NOT NULL REFERENCES people (id),
  company_id uuid NOT NULL REFERENCES companies (id),
  workplace_id uuid NOT NULL REFERENCES workplaces (id),
  journey_type text NOT NULL CHECK (journey_type IN ('diurna', 'nocturna', 'mixta')),
  break_is_effective_time boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'activa' CHECK (status IN ('activa', 'baja')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS registration_agreements (
  id uuid PRIMARY KEY,
  relation_id uuid NOT NULL REFERENCES employment_relations (id),
  version text NOT NULL,
  content_hash text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  method text NOT NULL,
  device_label text
);

CREATE TABLE IF NOT EXISTS time_events (
  id uuid PRIMARY KEY,
  relation_id uuid NOT NULL REFERENCES employment_relations (id),
  chain_seq bigint GENERATED ALWAYS AS IDENTITY,
  event_type text NOT NULL CHECK (event_type IN ('entrada', 'salida', 'descanso_inicio', 'descanso_fin')),
  device_time timestamptz NOT NULL,
  server_time timestamptz NOT NULL,
  device_time_iso text NOT NULL,
  server_time_iso text NOT NULL,
  skew_ms integer NOT NULL,
  method text NOT NULL,
  prev_hash text NOT NULL,
  hash text NOT NULL,
  device_label text,
  inserted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (relation_id, chain_seq)
);

CREATE INDEX IF NOT EXISTS time_events_relation_chain
  ON time_events (relation_id, chain_seq);

CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES companies (id),
  actor_relation_id uuid,
  action text NOT NULL,
  object_type text NOT NULL,
  object_id text,
  at timestamptz NOT NULL DEFAULT now(),
  device_label text
);

CREATE OR REPLACE FUNCTION kronos_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'kronos: % es de solo agregado', TG_TABLE_NAME
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS time_events_append_only ON time_events;
CREATE TRIGGER time_events_append_only
  BEFORE UPDATE OR DELETE ON time_events
  FOR EACH ROW
  EXECUTE FUNCTION kronos_reject_mutation();

DROP TRIGGER IF EXISTS registration_agreements_append_only ON registration_agreements;
CREATE TRIGGER registration_agreements_append_only
  BEFORE UPDATE OR DELETE ON registration_agreements
  FOR EACH ROW
  EXECUTE FUNCTION kronos_reject_mutation();

DROP TRIGGER IF EXISTS audit_log_append_only ON audit_log;
CREATE TRIGGER audit_log_append_only
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW
  EXECUTE FUNCTION kronos_reject_mutation();
