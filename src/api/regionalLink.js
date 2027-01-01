import {query} from './db.js';

// Reassocia ordens às cidades oficiais importadas do Retiradas, sem alterar a origem do HubSoft.
export async function relinkOrdersToOfficialCities(){
  await query(`
    UPDATE service_orders so
    SET city_id = c.id,
        source_regional = r.name,
        updated_at = now()
    FROM cities c
    JOIN regionals r ON r.id = c.regional_id
    WHERE so.source_city <> ''
      AND upper(trim(c.name)) = upper(trim(so.source_city))
  `);
}
