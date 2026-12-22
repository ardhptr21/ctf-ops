CREATE TABLE "writeup_forms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text NOT NULL,
	"opens_at" timestamp with time zone NOT NULL,
	"closes_at" timestamp with time zone NOT NULL,
	"max_file_mb" integer NOT NULL,
	CONSTRAINT "writeup_forms_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "writeup_submissions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"form_id" uuid NOT NULL,
	"team" text NOT NULL,
	"email" text NOT NULL,
	"file_size" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "writeup_submissions" ADD CONSTRAINT "writeup_submissions_form_id_writeup_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."writeup_forms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "writeup_submissions_form_id_idx" ON "writeup_submissions" USING btree ("form_id");