begin;

-- Defense in depth for the private throttling table. No client policy is
-- intentionally defined: only trusted SECURITY DEFINER code and service_role
-- may access these records.
alter table private.invite_join_attempts enable row level security;

commit;
