CREATE TABLE "rate_limits" (
	"bucket" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"resets_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "moderation_actions" DROP CONSTRAINT "moderation_actions_moderator_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "moderation_actions" ALTER COLUMN "moderator_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "role_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "rate_limits_resets_idx" ON "rate_limits" USING btree ("resets_at");--> statement-breakpoint
ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_moderator_id_user_id_fk" FOREIGN KEY ("moderator_id") REFERENCES "neon_auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Faculty and staff an admin already approved keep their badge.
UPDATE "profiles" SET "role_verified" = true WHERE "status" IN ('approved', 'suspended') AND "account_type" <> 'student';--> statement-breakpoint
-- Nobody waits for approval any more (DEC-007).
UPDATE "profiles" SET "status" = 'approved', "approved_at" = now() WHERE "status" = 'pending';--> statement-breakpoint
UPDATE "profiles" SET "status" = 'profile_incomplete' WHERE "status" = 'rejected';
