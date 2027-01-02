ALTER TABLE "entry_lines" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "entry_lines" ADD COLUMN "position" smallint DEFAULT 0 NOT NULL;