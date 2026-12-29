# NEXO Architecture

Standalone React/Vite + Express + PostgreSQL. The API owns sessions, authorization, pagination, audit boundaries and regional scoping. A separate worker is gated by `NEXO_HUBSOFT_ENABLED` and only reads HubSoft. External order identity is designed to be idempotent. The database migration is isolated in `migrations/001_initial.sql`.
