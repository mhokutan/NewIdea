-- Store state and version of our apps, one row per app and store (admin panel). Filled by services/api/src/store-info.js.
create table if not exists store_info (
  product_id text not null,
  store text not null check (store in ('app_store', 'google_play')),
  live_version text,            -- the version people can download now, null when there is none
  next_version text,            -- a newer version that is not out yet
  next_state text,              -- its state in the store's own word, for example WAITING_FOR_REVIEW
  checked_at text not null,
  primary key (product_id, store)
);
