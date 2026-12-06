CREATE TABLE "brand_cleanup_dismissals" (
	"key" text PRIMARY KEY NOT NULL,
	"dismissed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "brand_cleanup_dismissals" ADD CONSTRAINT "brand_cleanup_dismissals_dismissed_by_users_id_fk" FOREIGN KEY ("dismissed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;