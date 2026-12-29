CREATE TABLE "external_auth" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"provider" text DEFAULT 'rctf' NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"base_url" text,
	"client_id" text,
	"client_secret_encrypted" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "external_auth_single_row" CHECK ("external_auth"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "participant_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"provider" text DEFAULT 'rctf' NOT NULL,
	"external_user_id" text NOT NULL,
	"team_name" text NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"division" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "participant_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE INDEX "participant_sessions_expires_at_idx" ON "participant_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "participant_sessions_external_user_idx" ON "participant_sessions" USING btree ("external_user_id");