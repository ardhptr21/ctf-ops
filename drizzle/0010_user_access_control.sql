ALTER TABLE "users" ADD COLUMN "role" text DEFAULT 'member' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "features" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
UPDATE "users" SET "role" = 'admin';