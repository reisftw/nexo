# NEXO

NEXO is the standalone implementation platform for deployment management: **Da demanda à conexão.**

## Local verification

```bash
npm ci
npm run typecheck
npm test
npm run build
```

## TypeScript migration

The migration is staged so the existing JavaScript runtime remains available
while modules are converted. TypeScript uses strict compiler settings in the
separate web, server and test projects. The current compatibility window keeps
legacy JavaScript enabled without type-checking it; it must be removed as each
module is converted.

```bash
npm run typecheck:web
npm run typecheck:server
npm run typecheck:tests
npm run build:web
npm run build:server
```

The compiled server and worker are published from `dist/server`. Persistent
configuration, storage, logs and backups remain outside release directories.

### Migration backlog

- Convert API routes, integrations, authentication and database access to
  typed TypeScript modules.
- Convert the worker, migration and synchronization scripts.
- Convert the React entrypoint, pages and shared components to TSX with typed
  API contracts.
- Migrate tests to TypeScript and remove the temporary JavaScript compatibility
  settings.

The application requires `DATABASE_URL` and the NEXO-specific environment file for authenticated operation. HubSoft remains disabled until `NEXO_HUBSOFT_ENABLED=1` and the approved encrypted credential provider are configured.

See `docs/DEPLOY.md`, `docs/ROLLBACK.md`, `docs/RBAC.md` and `docs/DISCOVERY.md` before any release.
