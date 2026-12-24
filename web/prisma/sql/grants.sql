-- OfficeGuard: Least-privilege DB user setup (PRD 7.4 #26, 7.5 #35)
-- Deploy ke baad migration user se chalayein; `officeguard_app` ko sirf zaroori ikhtiyar dein.

-- Example:
-- CREATE ROLE officeguard_app WITH LOGIN PASSWORD '...';
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM officeguard_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO officeguard_app;

-- Audit logs kabhi update ya delete nahi ho sakte (sirf INSERT + SELECT)
REVOKE UPDATE, DELETE ON TABLE audit_logs FROM officeguard_app;
