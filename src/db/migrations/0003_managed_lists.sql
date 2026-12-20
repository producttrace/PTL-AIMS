-- Managed lists for departments and locations.
-- Hand-edited from the generated migration so it backfills existing assets
-- instead of adding NOT NULL columns to a table that already has rows.
CREATE TABLE "departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "locations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "departments_name_lower_key" ON "departments" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "locations_name_lower_key" ON "locations" USING btree (lower("name"));--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "department_id" uuid;--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "home_location_id" uuid;--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "current_location_id" uuid;--> statement-breakpoint
-- Backfill: one list entry per distinct existing name (case-insensitive).
INSERT INTO "departments" ("name")
SELECT DISTINCT ON (lower(trim("department"))) trim("department")
FROM "assets"
ORDER BY lower(trim("department")), trim("department");--> statement-breakpoint
INSERT INTO "locations" ("name")
SELECT DISTINCT ON (lower(n)) n
FROM (
	SELECT trim("home_location") AS n FROM "assets"
	UNION ALL
	SELECT trim("current_location") AS n FROM "assets"
) names
ORDER BY lower(n), n;--> statement-breakpoint
UPDATE "assets" a SET
	"department_id" = d."id",
	"home_location_id" = h."id",
	"current_location_id" = c."id"
FROM "departments" d, "locations" h, "locations" c
WHERE lower(d."name") = lower(trim(a."department"))
	AND lower(h."name") = lower(trim(a."home_location"))
	AND lower(c."name") = lower(trim(a."current_location"));--> statement-breakpoint
ALTER TABLE "assets" ALTER COLUMN "department_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "assets" ALTER COLUMN "home_location_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "assets" ALTER COLUMN "current_location_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_home_location_id_locations_id_fk" FOREIGN KEY ("home_location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_current_location_id_locations_id_fk" FOREIGN KEY ("current_location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" DROP COLUMN "department";--> statement-breakpoint
ALTER TABLE "assets" DROP COLUMN "home_location";--> statement-breakpoint
ALTER TABLE "assets" DROP COLUMN "current_location";
