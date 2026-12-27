CREATE FUNCTION assert_entry_balanced(target uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  line_count bigint;
  total numeric;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM journal_entries WHERE id = target) THEN
    RETURN;
  END IF;
  SELECT count(*), coalesce(sum(amount), 0) INTO line_count, total
  FROM entry_lines WHERE entry_id = target;
  IF line_count < 2 OR total <> 0 THEN
    RAISE EXCEPTION 'Entry % is not balanced (% lines, total %)', target, line_count, total
      USING ERRCODE = 'check_violation';
  END IF;
END $$;
--> statement-breakpoint
CREATE FUNCTION check_entry() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM assert_entry_balanced(NEW.id);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE FUNCTION check_entry_line() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM assert_entry_balanced(OLD.entry_id); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM assert_entry_balanced(NEW.entry_id); END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER journal_entries_balanced AFTER INSERT ON journal_entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_entry();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER entry_lines_balanced AFTER INSERT OR UPDATE OR DELETE ON entry_lines
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_entry_line();
