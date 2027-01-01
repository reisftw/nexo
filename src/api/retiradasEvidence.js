import pg from 'pg';

let pool;
function getPool(){
  if(!process.env.RETIRADAS_DATABASE_URL)return null;
  pool ||= new pg.Pool({connectionString:process.env.RETIRADAS_DATABASE_URL,max:2,connectionTimeoutMillis:3000});
  return pool;
}

export async function getServiceOrderEvidence(number){
  const client=getPool();
  if(!client||!number)return [];
  try{
    const {rows}=await client.query(`SELECT number,source_id,closed,checked,attempted,failed,evidence FROM service_order_audit WHERE number=$1 ORDER BY COALESCE(closed,checked,attempted) DESC NULLS LAST`,[String(number)]);
    return rows.map(row=>({number:row.number,source_id:row.source_id,closed:row.closed,checked:row.checked,attempted:row.attempted,failed:row.failed,evidence:row.evidence||{}}));
  }catch(error){
    console.error('retiradas_evidence_read_error',error.message);
    return [];
  }
}
