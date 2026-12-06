DROP INDEX "observations_natural_key";--> statement-breakpoint
ALTER TABLE "observations" ADD CONSTRAINT "observations_natural_key" UNIQUE NULLS NOT DISTINCT("indicator_id","department_id","year");