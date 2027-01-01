import {query} from '../api/db.js';
import {syncConnection,relinkOrdersToRegionalCities} from '../api/hubsoftSync.js';
import {relinkOrdersToOfficialCities} from '../api/regionalLink.js';
import {createProtocolsFromServiceOrders} from '../api/protocolSync.js';
import {relinkOfficialRegionalization,syncRevoStructure} from '../api/revoStructureSync.js';
const interval=Math.max(300000,Number(process.env.NEXO_SYNC_INTERVAL_MS||1800000));
const revoInterval=Math.max(3600000,Number(process.env.NEXO_REVO_SYNC_INTERVAL_MS||21600000));
let running=false;
let lastRevoSync=0;
async function sync(){
  if(running)return;
  running=true;
  try{
    if(process.env.NEXO_HUBSOFT_ENABLED==='1'){
      const {rows}=await query("SELECT * FROM hubsoft_connections WHERE enabled=true AND read_only=true");
      for(const connection of rows){
        const first=!connection.initial_sync_completed_at;
        const from=first?(connection.initial_sync_from||'2020-01-01T00:00:00-03:00'):(connection.sync_cursor_at||new Date(Date.now()-48*3600000).toISOString());
        await syncConnection(connection,{mode:first?'initial':'incremental',from,to:new Date().toISOString()}).then(async()=>{await relinkOrdersToRegionalCities();await relinkOrdersToOfficialCities();await relinkOfficialRegionalization();await createProtocolsFromServiceOrders()}).catch(error=>console.error('nexo_sync_connection_error',connection.id,error.message));
      }
    }
    if(process.env.NEXO_REVO_SYNC_ENABLED==='1'&&Date.now()-lastRevoSync>=revoInterval){
      await syncRevoStructure().then(()=>{lastRevoSync=Date.now()}).catch(error=>console.error('nexo_revo_structure_sync_error',error.message));
    }
  }catch(error){console.error('nexo_sync_error',error.message)}finally{running=false}
}
sync();setInterval(sync,interval);
console.log(`NEXO worker active; interval ${interval}ms; HubSoft gate ${process.env.NEXO_HUBSOFT_ENABLED==='1'?'enabled':'disabled'}`);
