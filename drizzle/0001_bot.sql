CREATE TABLE "bot" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"token_encrypted" text,
	"application_id" text,
	"name" text,
	"enabled" boolean DEFAULT false NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'offline' NOT NULL,
	"error" text,
	"applied_revision" integer DEFAULT 0 NOT NULL,
	"heartbeat_at" timestamp with time zone,
	CONSTRAINT "bot_single_row" CHECK ("bot"."id" = 1)
);
