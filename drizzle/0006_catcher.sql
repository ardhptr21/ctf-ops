CREATE TABLE "catcher_hits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"catcher_id" uuid NOT NULL,
	"method" text NOT NULL,
	"ip" text NOT NULL,
	"path" text DEFAULT '' NOT NULL,
	"query" text DEFAULT '' NOT NULL,
	"user_agent" text DEFAULT '' NOT NULL,
	"headers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"body_truncated" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catchers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"token" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"response_status" integer DEFAULT 200 NOT NULL,
	"response_content_type" text DEFAULT 'text/plain' NOT NULL,
	"response_body" text DEFAULT '' NOT NULL,
	CONSTRAINT "catchers_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "catcher_hits" ADD CONSTRAINT "catcher_hits_catcher_id_catchers_id_fk" FOREIGN KEY ("catcher_id") REFERENCES "public"."catchers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "catcher_hits_catcher_created_idx" ON "catcher_hits" USING btree ("catcher_id","created_at");