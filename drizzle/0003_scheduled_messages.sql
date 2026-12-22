CREATE TABLE "scheduled_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"guild_id" text NOT NULL,
	"channel_id" text NOT NULL,
	"channel_name" text NOT NULL,
	"category_name" text,
	"content" text NOT NULL,
	"embed" jsonb,
	"allow_mentions" boolean DEFAULT false NOT NULL,
	"date" text NOT NULL,
	"time" text NOT NULL,
	"repeat" text NOT NULL,
	"weekdays" integer[] NOT NULL,
	"next_run_at" timestamp with time zone,
	"last_run_at" timestamp with time zone,
	"last_result" text,
	"last_error" text
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"guild_id" text,
	CONSTRAINT "settings_single_row" CHECK ("settings"."id" = 1)
);
