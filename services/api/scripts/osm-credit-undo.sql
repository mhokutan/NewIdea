-- Takes the map credit off again. The one long text that lost "Search Hauling Empire on the App Store." does not get it back.
update promos set i18n = replace(i18n, ' Map data © OpenStreetMap contributors.', ''), description = replace(description, ' Map data © OpenStreetMap contributors.', '')
where creator_profile_id = (select id from profiles where handle = 'haulingempire');
