-- Map credit on Hauling Empire promos (CEO 2026-12-22). The credit line inside the videos sits at the very bottom, under
-- our buttons, so the description says it too. NOT a migration: run once with the D1 tool after the owner's yes.
-- Running it again changes nothing. Undo: osm-credit-undo.sql.
update promos set
  i18n = case when json_valid(i18n) and json_type(i18n, '$.desc') = 'object' then json_set(i18n, '$.desc', json((
    select json_group_object(key, case when value like '%OpenStreetMap%' then value else
      (case when length(value) > 240 then replace(value, ' Search Hauling Empire on the App Store.', '') else value end) || ' Map data © OpenStreetMap contributors.' end)
    from json_each(promos.i18n, '$.desc')))) else i18n end,
  description = case when description is null or description like '%OpenStreetMap%' then description else
    (case when length(description) > 240 then replace(description, ' Search Hauling Empire on the App Store.', '') else description end) || ' Map data © OpenStreetMap contributors.' end
where creator_profile_id = (select id from profiles where handle = 'haulingempire') and status = 'live';
