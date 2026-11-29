CREATE TABLE "craftsman_portfolio_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"file_id" text NOT NULL,
	"file_path" text NOT NULL,
	"position" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "craftsman_portfolio_photos_file_id_unique" UNIQUE("file_id"),
	CONSTRAINT "craftsman_portfolio_photos_position_unique" UNIQUE("profile_id","position"),
	CONSTRAINT "craftsman_portfolio_photos_position_range" CHECK ("craftsman_portfolio_photos"."position" between 0 and 5)
);
--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD COLUMN "photo_file_id" text;--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD COLUMN "photo_path" text;--> statement-breakpoint
ALTER TABLE "craftsman_portfolio_photos" ADD CONSTRAINT "craftsman_portfolio_photos_profile_id_craftsman_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."craftsman_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD CONSTRAINT "craftsman_profiles_photo_pair" CHECK (("craftsman_profiles"."photo_file_id" is null) = ("craftsman_profiles"."photo_path" is null));