ALTER TABLE "writeup_forms" ADD COLUMN "require_auth" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "writeup_submissions" ADD COLUMN "external_user_id" text;