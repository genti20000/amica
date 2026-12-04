-- Apply only to an isolated test database until release is approved.
BEGIN;
ALTER TABLE public.blocked_dates DROP CONSTRAINT IF EXISTS blocked_dates_scope_check;
ALTER TABLE public.blocked_dates ADD CONSTRAINT blocked_dates_scope_check CHECK (scope IN ('all','main','karaoke'));
COMMIT;
