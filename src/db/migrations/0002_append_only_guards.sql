-- Database-level guards for permanent records (CLAUDE.md, Asset IDs and History).
-- The application never updates or deletes these rows; the database refuses as well.

CREATE OR REPLACE FUNCTION ptl_reject_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% on % is not allowed: these records are append-only', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint

-- History events: never updated, deleted or truncated. Corrections are new events.
CREATE TRIGGER asset_events_append_only
  BEFORE UPDATE OR DELETE ON asset_events
  FOR EACH ROW EXECUTE FUNCTION ptl_reject_change();
--> statement-breakpoint
CREATE TRIGGER asset_events_no_truncate
  BEFORE TRUNCATE ON asset_events
  FOR EACH STATEMENT EXECUTE FUNCTION ptl_reject_change();
--> statement-breakpoint

-- Template versions: a saved version never changes, so old assets keep their shape.
CREATE TRIGGER template_versions_immutable
  BEFORE UPDATE OR DELETE ON template_versions
  FOR EACH ROW EXECUTE FUNCTION ptl_reject_change();
--> statement-breakpoint

-- Assets: never deleted; Asset ID, number and template version are permanent.
CREATE OR REPLACE FUNCTION ptl_guard_asset_identity() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Assets cannot be deleted (%)', OLD.asset_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.asset_id IS DISTINCT FROM OLD.asset_id
     OR NEW.asset_number IS DISTINCT FROM OLD.asset_number
     OR NEW.template_id IS DISTINCT FROM OLD.template_id
     OR NEW.template_version IS DISTINCT FROM OLD.template_version THEN
    RAISE EXCEPTION 'The Asset ID and template version of % are permanent', OLD.asset_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER assets_identity_guard
  BEFORE UPDATE OR DELETE ON assets
  FOR EACH ROW EXECUTE FUNCTION ptl_guard_asset_identity();
