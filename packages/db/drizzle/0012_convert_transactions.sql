INSERT INTO accounts (user_id, key, type, purpose)
SELECT u.id, k.key, k.type::account_type, k.purpose
FROM users u
CROSS JOIN (VALUES
  ('opening_balance', 'equity', 'opening'),
  ('uncategorized_income', 'income', 'category'),
  ('uncategorized_expense', 'expense', 'category')
) AS k (key, type, purpose);
--> statement-breakpoint
INSERT INTO journal_entries (id, user_id, date, description, created_at, updated_at, deleted_at)
SELECT t.id, a.user_id, t.date, t.description, t.created_at, t.updated_at, t.deleted_at
FROM transactions t JOIN accounts a ON a.id = t.account_id;
--> statement-breakpoint
INSERT INTO entry_lines (user_id, entry_id, account_id, amount)
SELECT a.user_id, t.id, t.account_id,
  CASE t.type WHEN 'income' THEN t.amount ELSE -t.amount END
FROM transactions t JOIN accounts a ON a.id = t.account_id;
--> statement-breakpoint
INSERT INTO entry_lines (user_id, entry_id, account_id, amount)
SELECT a.user_id, t.id, c.id,
  CASE t.type WHEN 'income' THEN -t.amount ELSE t.amount END
FROM transactions t
JOIN accounts a ON a.id = t.account_id
JOIN accounts c ON c.user_id = a.user_id AND c.key = 'uncategorized_' || t.type;
--> statement-breakpoint
-- Pending checks would block a later ALTER TABLE in the same transaction
SET CONSTRAINTS ALL IMMEDIATE;
--> statement-breakpoint
SET CONSTRAINTS ALL DEFERRED;
