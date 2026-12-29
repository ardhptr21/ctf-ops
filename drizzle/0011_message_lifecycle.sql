ALTER TABLE "scheduled_messages" ADD COLUMN "state" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "scheduled_messages" ADD COLUMN "send_now_at" timestamp with time zone;