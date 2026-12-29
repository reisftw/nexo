# NEXO Deployment

Release is manual and approval-gated through `workflow_dispatch` and the protected `nexo-production` environment. Before enabling a release, verify the dedicated `nexo` OS user, own database/role, local API port, isolated services, Nginx/TLS, storage permissions and rollback path. No Retiradas or REVO service is targeted.
