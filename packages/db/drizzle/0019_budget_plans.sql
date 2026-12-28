CREATE TABLE "budget_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"month" date NOT NULL,
	"income" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "budget_plans_user_month_unique" UNIQUE("user_id","month"),
	CONSTRAINT "budget_plans_id_user_unique" UNIQUE("id","user_id"),
	CONSTRAINT "budget_plans_month_first_day" CHECK (extract(day from "budget_plans"."month") = 1),
	CONSTRAINT "budget_plans_income_not_negative" CHECK ("budget_plans"."income" >= 0)
);
--> statement-breakpoint
CREATE TABLE "budget_amounts" (
	"plan_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	CONSTRAINT "budget_amounts_plan_id_category_id_pk" PRIMARY KEY("plan_id","category_id"),
	CONSTRAINT "budget_amounts_amount_positive" CHECK ("budget_amounts"."amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "budget_plans" ADD CONSTRAINT "budget_plans_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_amounts" ADD CONSTRAINT "budget_amounts_plan_fk" FOREIGN KEY ("plan_id","user_id") REFERENCES "public"."budget_plans"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_amounts" ADD CONSTRAINT "budget_amounts_category_fk" FOREIGN KEY ("category_id","user_id") REFERENCES "public"."accounts"("id","user_id") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
CREATE INDEX "budget_amounts_category_id_idx" ON "budget_amounts" USING btree ("category_id");--> statement-breakpoint
INSERT INTO "budget_plans" ("user_id", "month", "income")
SELECT "user_id", date_trunc('month', min("created_at"))::date, 0 FROM "budgets" GROUP BY "user_id";--> statement-breakpoint
INSERT INTO "budget_amounts" ("plan_id", "user_id", "category_id", "amount")
SELECT p."id", b."user_id", b."category_id", b."amount"
FROM "budgets" b JOIN "budget_plans" p ON p."user_id" = b."user_id";
