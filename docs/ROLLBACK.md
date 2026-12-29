# NEXO Rollback

Keep immutable releases under `/opt/nexo/releases`. Stop only the NEXO worker, switch `/opt/nexo/current` to the previous verified release, restart only `nexo-api` and `nexo-worker`, then run the health check. Destructive database restore requires separate approval.
