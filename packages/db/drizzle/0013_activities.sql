CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"parent_id" uuid,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "activities_id_user_unique" UNIQUE("id","user_id"),
	CONSTRAINT "activities_parent_not_self" CHECK ("activities"."parent_id" <> "activities"."id")
);
--> statement-breakpoint
ALTER TABLE "entry_lines" ADD COLUMN "activity_id" uuid;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_parent_fk" FOREIGN KEY ("parent_id","user_id") REFERENCES "public"."activities"("id","user_id") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
CREATE INDEX "activities_user_id_idx" ON "activities" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "entry_lines" ADD CONSTRAINT "entry_lines_activity_fk" FOREIGN KEY ("activity_id","user_id") REFERENCES "public"."activities"("id","user_id") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
CREATE INDEX "entry_lines_activity_id_idx" ON "entry_lines" USING btree ("activity_id");