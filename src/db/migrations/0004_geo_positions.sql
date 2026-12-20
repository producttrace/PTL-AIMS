ALTER TABLE "assets" ADD COLUMN "latitude" double precision;--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "longitude" double precision;--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "position_accuracy_m" real;--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "position_source" text;--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "position_recorded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "latitude" double precision;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "longitude" double precision;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_position_pair" CHECK (("assets"."latitude" is null) = ("assets"."longitude" is null));--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_position_range" CHECK ("assets"."latitude" between -90 and 90 and "assets"."longitude" between -180 and 180);--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_coordinates_pair" CHECK (("locations"."latitude" is null) = ("locations"."longitude" is null));--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_coordinates_range" CHECK ("locations"."latitude" between -90 and 90 and "locations"."longitude" between -180 and 180);