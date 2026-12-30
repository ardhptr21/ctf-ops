CREATE TABLE "pending_uploads" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"purpose" text NOT NULL,
	"owner_key" text NOT NULL,
	"file_name" text NOT NULL,
	"content_type" text NOT NULL,
	"expected_size" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pending_uploads_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE INDEX "pending_uploads_expires_at_idx" ON "pending_uploads" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "pending_uploads_owner_key_idx" ON "pending_uploads" USING btree ("owner_key");