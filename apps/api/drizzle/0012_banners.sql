CREATE TABLE "banners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"image_file_id" text NOT NULL,
	"image_path" text NOT NULL,
	"link_url" text,
	"language" text DEFAULT 'all' NOT NULL,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "banners_language_check" CHECK ("banners"."language" in ('all', 'ar', 'fr', 'en')),
	CONSTRAINT "banners_dates_check" CHECK ("banners"."ends_at" is null or "banners"."ends_at" > "banners"."starts_at")
);
--> statement-breakpoint
CREATE INDEX "banners_live_idx" ON "banners" USING btree ("active","sort_order");