CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"amount" bigint NOT NULL,
	"target_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "projects_id_user_unique" UNIQUE("id","user_id"),
	CONSTRAINT "projects_kind_known" CHECK ("projects"."kind" IN ('target', 'monthly')),
	CONSTRAINT "projects_amount_positive" CHECK ("projects"."amount" > 0),
	CONSTRAINT "projects_date_fits_kind" CHECK ("projects"."kind" = 'target' OR "projects"."target_date" IS NULL)
);
--> statement-breakpoint
CREATE TABLE "project_moves" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_moves_amount_not_zero" CHECK ("project_moves"."amount" <> 0)
);
--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_moves" ADD CONSTRAINT "project_moves_project_fk" FOREIGN KEY ("project_id","user_id") REFERENCES "public"."projects"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "projects_user_id_idx" ON "projects" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "project_moves_project_id_idx" ON "project_moves" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "project_moves_user_id_idx" ON "project_moves" USING btree ("user_id");