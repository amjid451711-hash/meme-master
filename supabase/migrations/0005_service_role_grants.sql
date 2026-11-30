-- ============================================================================
-- MEME MASTER — migration 0005: explicit table grants for service_role
-- -----------------------------------------------------------------------------
-- Found live 2026-11-30: the deployed Edge Functions failed with
-- "permission denied for table game_modes". Bypassing RLS (which the
-- service role does) is NOT a table-level grant — migration 0001 never
-- granted anything to service_role, and migration 0004 only covered
-- anon/authenticated. These grants are what let the service-role Edge
-- Functions read/write tables through PostgREST.
--
-- The ALTER DEFAULT PRIVILEGES lines cover tables created by FUTURE
-- migrations (the SQL Editor runs as postgres), so this gap cannot
-- silently come back. Re-run this file after any migration that creates
-- a new table if the defaults were ever reset.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO service_role;
