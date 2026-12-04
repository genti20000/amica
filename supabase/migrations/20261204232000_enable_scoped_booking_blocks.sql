-- Widen the allowed scopes without rewriting existing closures.
ALTER TABLE public.blocked_dates DROP CONSTRAINT blocked_dates_scope_check;
ALTER TABLE public.blocked_dates ADD CONSTRAINT blocked_dates_scope_check CHECK (scope IN ('all','main','karaoke')) NOT VALID;
