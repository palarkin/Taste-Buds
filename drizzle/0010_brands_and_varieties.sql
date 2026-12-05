CREATE TABLE "brands" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"brewing_company" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brands_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "data_migrations" (
	"id" text PRIMARY KEY NOT NULL,
	"done_at" timestamp with time zone DEFAULT now() NOT NULL,
	"summary" jsonb
);
--> statement-breakpoint
ALTER TABLE "root_beers" ALTER COLUMN "name" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "root_beers" ALTER COLUMN "style" SET DEFAULT 'Original';--> statement-breakpoint
-- Old rows may have no style; the backfill (scripts/backfill.mjs) reads the old values as hints, then rewrites them.
UPDATE "root_beers" SET "style" = 'Original' WHERE "style" IS NULL;--> statement-breakpoint
ALTER TABLE "root_beers" ALTER COLUMN "style" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "root_beers" ADD COLUMN "brand_id" uuid;--> statement-breakpoint
ALTER TABLE "root_beers" ADD COLUMN "type" text DEFAULT 'Root Beer' NOT NULL;--> statement-breakpoint
ALTER TABLE "root_beers" ADD CONSTRAINT "root_beers_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "root_beers_brand_id" ON "root_beers" USING btree ("brand_id");