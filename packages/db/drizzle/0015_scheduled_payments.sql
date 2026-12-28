CREATE TABLE "scheduled_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid,
	"activity_id" uuid,
	"name" text NOT NULL,
	"amount" bigint NOT NULL,
	"is_approximate" boolean NOT NULL,
	"repeat" text NOT NULL,
	"due_date" date NOT NULL,
	"due_day" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scheduled_payments_amount_positive" CHECK ("scheduled_payments"."amount" > 0),
	CONSTRAINT "scheduled_payments_repeat_known" CHECK ("scheduled_payments"."repeat" IN ('once', 'monthly', 'quarterly', 'yearly')),
	CONSTRAINT "scheduled_payments_due_day_in_month" CHECK ("scheduled_payments"."due_day" BETWEEN 1 AND 31)
);
--> statement-breakpoint
ALTER TABLE "scheduled_payments" ADD CONSTRAINT "scheduled_payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scheduled_payments" ADD CONSTRAINT "scheduled_payments_category_fk" FOREIGN KEY ("category_id","user_id") REFERENCES "public"."accounts"("id","user_id") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
ALTER TABLE "scheduled_payments" ADD CONSTRAINT "scheduled_payments_activity_fk" FOREIGN KEY ("activity_id","user_id") REFERENCES "public"."activities"("id","user_id") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
CREATE INDEX "scheduled_payments_user_id_idx" ON "scheduled_payments" USING btree ("user_id");