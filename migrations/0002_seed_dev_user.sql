-- Development user for local testing (ALLOW_DEV_AUTH=true). Remove or deactivate in production.
INSERT OR IGNORE INTO users (email, display_name, role) VALUES ('dev.surgeon@example.org', 'Dev Surgeon', 'admin');
