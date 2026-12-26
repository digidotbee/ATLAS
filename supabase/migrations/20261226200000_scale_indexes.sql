-- Indexes for the lookups that grow with the number of accounts (scale review, December 26, 2026).
--
-- Postgres indexes a foreign key's target, never the referring column. Without these, my_notices()
-- (asked for by every signed-in tab, each minute) reads the whole memberships table, and removing
-- someone from the Crew, deleting a Venture or deleting an account reads all of private_access.
-- Nothing else changes: no rule, column or answer. Undo by dropping the five indexes.
-- Building an index holds back writes to its table while it runs, so on a table that is already
-- large, create it by hand with `create index concurrently` first; `if not exists` then skips it.

create index if not exists memberships_account on public.memberships (account_id) where account_id is not null;
create index if not exists private_access_membership on public.private_access (membership_id);
create index if not exists private_access_venture on public.private_access (venture_id);
create index if not exists spot_requests_account on public.spot_requests (account_id);
create index if not exists spot_requests_membership on public.spot_requests (membership_id) where membership_id is not null;
