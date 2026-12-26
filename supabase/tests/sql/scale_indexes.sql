-- Every foreign key in public has an index that starts with its column, so a cascade, a policy or a
-- lookup by account never reads a whole table. A new table that forgets one fails here.
begin;

do $$
declare
  missing text;
begin
  select string_agg(c.conrelid::regclass || '.' || a.attname, ', ') into missing
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.connamespace = 'public'::regnamespace
      and not exists (
        select 1 from pg_index i
          where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]
            -- A partial index counts only when all it leaves out is the empty values.
            and (i.indpred is null
              or pg_get_expr(i.indpred, i.indrelid) = format('(%I IS NOT NULL)', a.attname)));
  if missing is not null then
    raise exception 'Foreign keys without an index: %', missing;
  end if;
  raise notice 'ok - scale: every foreign key has an index';
end;
$$;

rollback;
