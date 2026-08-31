begin;

-- Give each throttling record a stable identifier for maintenance and advisor
-- compatibility. The table remains private and inaccessible from the Data API.
alter table private.invite_join_attempts
add column id bigint generated always as identity primary key;

-- Supports owner-scoped circle lookups used by management RPCs.
create index circles_owner_id_idx on public.circles(owner_id);

commit;
