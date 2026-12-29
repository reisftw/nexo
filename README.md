# NEXO

NEXO is the standalone implementation platform for deployment management: **Da demanda à conexão.**

## Local verification

```bash
npm ci
npm test
npm run build
```

The application requires `DATABASE_URL` and the NEXO-specific environment file for authenticated operation. HubSoft remains disabled until `NEXO_HUBSOFT_ENABLED=1` and the approved encrypted credential provider are configured.

See `docs/DEPLOY.md`, `docs/ROLLBACK.md`, `docs/RBAC.md` and `docs/DISCOVERY.md` before any release.
