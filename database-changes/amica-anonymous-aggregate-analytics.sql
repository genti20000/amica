-- Apply separately, only at approved production release. No source booking/payment changes.
BEGIN;
CREATE SCHEMA IF NOT EXISTS amica_analytics;
REVOKE ALL ON SCHEMA amica_analytics FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS amica_analytics.daily_counts (
  day date NOT NULL,
  page text NOT NULL CHECK (page IN ('/', '/tickets', '/pre-theatre', '/pre-theatre/shows',
  '/pre-theatre/hadestown', '/pre-theatre/les-miserables',
  '/pre-theatre/moulin-rouge', '/pre-theatre/harry-potter-and-the-cursed-child',
  '/pre-theatre/matilda', '/pre-theatre/beetlejuice', '/menus',
  '/menus/drinks', '/menus/pre-theatre-set-menu', '/private-hire', '/wine-bar-soho',
  '/christmas', '/whats-on-near-amica', '/near-ronnie-scotts',
  '/near-soho-theatre', '/near-outernet-london', '/jazz-night-soho',
  '/pre-show-dining', '/after-show-drinks', '/comedy-night-soho', '/radio')),
  event text NOT NULL,
  channel text NOT NULL,
  total integer NOT NULL CHECK (total >= 0 AND total <= 1000000),
  PRIMARY KEY (day,page,event,channel),
  CHECK ((event = 'page_view' AND channel IN ('google_business', 'google_search', 'other_search', 'social', 'ai',
  'email', 'internal', 'payment_return', 'other_referral', 'unknown'))
    OR (event IN ('table_start','pre_theatre_start','table_confirmed','table_requested',
  'pre_theatre_confirmed','pre_theatre_requested','nye_dinner_checkout','nye_party_checkout','phone_click','whatsapp_click') AND channel = 'none'))
);
ALTER TABLE amica_analytics.daily_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE amica_analytics.daily_counts FROM PUBLIC, anon, authenticated;
COMMIT;
