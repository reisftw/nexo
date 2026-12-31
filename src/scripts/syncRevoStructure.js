import { syncRevoStructure } from '../api/revoStructureSync.js';

try {
  const result = await syncRevoStructure();
  console.log(JSON.stringify(result));
} catch (error) {
  console.error(`NEXO REVO structure sync failed: ${error.message}`);
  process.exitCode = 1;
}
