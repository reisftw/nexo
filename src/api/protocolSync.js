import {query} from './db.js';

const closedForAttention=`so.status='open' OR (so.status='done' AND lower(coalesce(so.close_reason,'')) NOT LIKE '%conclu%')`;

export async function createProtocolsFromServiceOrders(){
  const {rows}=await query(`
    INSERT INTO protocols(protocol_number,title,description,status,priority,regional_id,source,created_by,service_order_id,client_code,customer_name,city_id,source_close_reason)
    SELECT 'NEX-'||to_char(now(),'YYYY')||'-'||lpad(nextval('nexo_protocol_seq')::text,6,'0'),
      'Tratativa da O.S. '||so.external_id,
      coalesce(so.payload->>'observacao',''),
      CASE WHEN so.status='open' THEN 'new' ELSE 'triage' END,
      'normal',c.regional_id,'hubsoft',NULL,so.id,coalesce(so.client_code,''),coalesce(so.customer_name,''),so.city_id,coalesce(so.close_reason,'')
    FROM service_orders so
    LEFT JOIN cities c ON c.id=so.city_id
    WHERE so.operation IN ('installation','address_change') AND (${closedForAttention})
    ON CONFLICT(service_order_id) DO NOTHING
    RETURNING id`);
  return rows.length;
}
