CREATE TABLE "craftsman_certificates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"file_id" text NOT NULL,
	"file_path" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "craftsman_certificates_file_id_unique" UNIQUE("file_id")
);
--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD COLUMN "verification_status" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD COLUMN "verification_note" text;--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD COLUMN "verification_submitted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD COLUMN "verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "craftsman_certificates" ADD CONSTRAINT "craftsman_certificates_profile_id_craftsman_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."craftsman_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD CONSTRAINT "craftsman_profiles_verification_status" CHECK ("craftsman_profiles"."verification_status" in ('none', 'pending', 'verified', 'rejected'));