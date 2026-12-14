CREATE TYPE "public"."auto_curation_status" AS ENUM('queued', 'running', 'published', 'failed', 'revoked');--> statement-breakpoint
ALTER TYPE "public"."source_type" ADD VALUE 'ai_extracted';--> statement-breakpoint
CREATE TABLE "auto_curation_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dedupe_key" text NOT NULL,
	"make" text NOT NULL,
	"model" text NOT NULL,
	"year" integer NOT NULL,
	"engine_displacement" text NOT NULL,
	"fuel" "fuel_type" NOT NULL,
	"turbo" boolean DEFAULT false NOT NULL,
	"versions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "auto_curation_status" DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_run_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text,
	"engine_code" text,
	"layout_code" text,
	"sources" jsonb,
	"log" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auto_curation_jobs_dedupe_key_unique" UNIQUE("dedupe_key")
);
--> statement-breakpoint
CREATE INDEX "auto_curation_jobs_status_idx" ON "auto_curation_jobs" USING btree ("status","next_run_at");