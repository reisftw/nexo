# NEXO Discovery

NEXO is independent and does not import the Retiradas runtime, database, cookies, sessions, migrations, deployment artifacts or production environment.

`reisftw/clusterMG` was inspected read-only using a blob-filtered clone. Reference SHA: `2d410700827424da8ecad24b3b845239321301dc` (`origin/master`, inspected 2026-12-29). React/Vite layout, auth boundaries, HubSoft service boundaries and tests were used as patterns only. No Retiradas file was copied.

The supplied kit assets are local under `public/` and tokens under `src/web/`. No external asset host is required. NEXO owns its schema, session cookie, API port, worker, migrations and service templates. HubSoft is read-only. No real credentials or operational data are committed.

Publication is pending independent GitHub write access, dedicated database/role, encrypted secret provider, DNS/TLS confirmation and protected release approval.
