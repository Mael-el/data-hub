CREATE TABLE "data_sources" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(140) NOT NULL,
	"organization" varchar(140) NOT NULL,
	"url" text NOT NULL,
	"format" varchar(40) NOT NULL,
	"category" varchar(64) NOT NULL,
	"reliability" integer NOT NULL,
	"frequency" varchar(80) NOT NULL,
	"last_collected" timestamp with time zone,
	"status" varchar(24) NOT NULL,
	"records_count" integer DEFAULT 0 NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "data_sources_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(80) NOT NULL,
	"capital" varchar(80) NOT NULL,
	"population" integer NOT NULL,
	"area_km2" double precision NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"region" varchar(40) NOT NULL,
	CONSTRAINT "departments_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "etl_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(160) NOT NULL,
	"status" varchar(24) NOT NULL,
	"trigger_type" varchar(24) NOT NULL,
	"rows_extracted" integer DEFAULT 0 NOT NULL,
	"rows_cleaned" integer DEFAULT 0 NOT NULL,
	"rows_rejected" integer DEFAULT 0 NOT NULL,
	"rows_loaded" integer DEFAULT 0 NOT NULL,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"log" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "indicators" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(64) NOT NULL,
	"name" varchar(160) NOT NULL,
	"category" varchar(64) NOT NULL,
	"unit" varchar(80) NOT NULL,
	"description" text NOT NULL,
	"source_name" varchar(120) NOT NULL,
	"format" varchar(24) NOT NULL,
	CONSTRAINT "indicators_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "observations" (
	"id" serial PRIMARY KEY NOT NULL,
	"indicator_id" integer NOT NULL,
	"department_id" integer,
	"year" integer NOT NULL,
	"value" double precision NOT NULL,
	"is_manual" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "observations" ADD CONSTRAINT "observations_indicator_id_indicators_id_fk" FOREIGN KEY ("indicator_id") REFERENCES "public"."indicators"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observations" ADD CONSTRAINT "observations_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "observations_natural_key" ON "observations" USING btree ("indicator_id",coalesce("department_id", 0),"year");--> statement-breakpoint
CREATE INDEX "observations_department_year_idx" ON "observations" USING btree ("department_id","year");--> statement-breakpoint
CREATE INDEX "observations_indicator_year_idx" ON "observations" USING btree ("indicator_id","year");