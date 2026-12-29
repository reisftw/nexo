# NEXO Discovery

NEXO is independent and does not import the Retiradas runtime, database, cookies, sessions, migrations, deployment artifacts or production environment.

`reisftw/clusterMG` was inspected read-only using a blob-filtered clone. Reference SHA: `2d410700827424da8ecad24b3b845239321301dc` (`origin/master`, inspected 2026-12-29). React/Vite layout, auth boundaries, HubSoft service boundaries and tests were used as patterns only. No Retiradas file was copied.

The supplied kit assets are local under `public/` and tokens under `src/web/`. No external asset host is required. NEXO owns its schema, session cookie, API port, worker, migrations and service templates. HubSoft is read-only. No real credentials or operational data are committed.

The private repository is `https://github.com/reisftw/nexo` and the implementation PR is `https://github.com/reisftw/nexo/pull/1`. Publication is pending a dedicated database/role, encrypted secret provider, protected release approval and the isolated Nginx/TLS configuration.

VPS read-only baseline: host responded normally, root filesystem had 57 GB available, Retiradas/Liliane services were active, localhost port `18520` was free, `nexo.retiradas.tech` resolved to the VPS, and `/opt/nexo` plus an NEXO Nginx virtual host did not yet exist. No server files or services were changed.
