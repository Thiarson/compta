CREATE TYPE "public"."account_type" AS ENUM('asset', 'liability', 'equity', 'income', 'expense');--> statement-breakpoint
CREATE TABLE "journal_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "journal_entries_id_user_unique" UNIQUE("id","user_id")
);
--> statement-breakpoint
CREATE TABLE "entry_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"entry_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	CONSTRAINT "entry_lines_amount_not_zero" CHECK ("entry_lines"."amount" <> 0)
);
--> statement-breakpoint
ALTER TABLE "accounts" RENAME COLUMN "category" TO "name";--> statement-breakpoint
ALTER TABLE "accounts" ALTER COLUMN "name" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "key" text;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "type" "account_type" DEFAULT 'asset' NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "purpose" text DEFAULT 'wallet' NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ALTER COLUMN "type" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "accounts" ALTER COLUMN "purpose" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_lines" ADD CONSTRAINT "entry_lines_entry_fk" FOREIGN KEY ("entry_id","user_id") REFERENCES "public"."journal_entries"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_id_user_unique" UNIQUE("id","user_id");--> statement-breakpoint
ALTER TABLE "entry_lines" ADD CONSTRAINT "entry_lines_account_fk" FOREIGN KEY ("account_id","user_id") REFERENCES "public"."accounts"("id","user_id") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
CREATE INDEX "journal_entries_user_date_idx" ON "journal_entries" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "entry_lines_entry_id_idx" ON "entry_lines" USING btree ("entry_id");--> statement-breakpoint
CREATE INDEX "entry_lines_account_id_idx" ON "entry_lines" USING btree ("account_id");--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_key_unique" UNIQUE("user_id","key");--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_name_or_key" CHECK (num_nonnulls("accounts"."name", "accounts"."key") = 1);--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_type_fits_purpose" CHECK (("accounts"."purpose" = 'wallet' AND "accounts"."type" = 'asset')
        OR ("accounts"."purpose" = 'category' AND "accounts"."type" IN ('income', 'expense'))
        OR ("accounts"."purpose" = 'opening' AND "accounts"."type" = 'equity'));