CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"craftsman_profile_id" uuid NOT NULL,
	"client_user_id" uuid,
	"rating" smallint NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reviews_offer_id_unique" UNIQUE("offer_id"),
	CONSTRAINT "reviews_rating_range" CHECK ("reviews"."rating" between 1 and 5),
	CONSTRAINT "reviews_comment_length" CHECK ("reviews"."comment" is null or char_length("reviews"."comment") between 1 and 1000)
);
--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD COLUMN "rating_sum" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD COLUMN "rating_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ADD COLUMN "done_requested_by" text;--> statement-breakpoint
ALTER TABLE "offers" ADD COLUMN "done_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "offers" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_craftsman_profile_id_craftsman_profiles_id_fk" FOREIGN KEY ("craftsman_profile_id") REFERENCES "public"."craftsman_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_client_user_id_users_id_fk" FOREIGN KEY ("client_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reviews_craftsman_idx" ON "reviews" USING btree ("craftsman_profile_id","created_at");--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_done_requested_by" CHECK ("offers"."done_requested_by" is null or "offers"."done_requested_by" in ('client', 'craftsman'));--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_done_pair" CHECK (("offers"."done_requested_by" is null) = ("offers"."done_requested_at" is null));--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_completed_accepted" CHECK ("offers"."completed_at" is null or ("offers"."status" = 'accepted' and "offers"."done_requested_by" is not null));