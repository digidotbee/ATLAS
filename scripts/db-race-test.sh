#!/usr/bin/env bash
# CREW-04: two simultaneous first answers for the last spot admit exactly one person.
# Runs against DATABASE_URL with two real connections, then deletes what it made.
# The first answer holds its transaction open for a second, so the second arrives mid-join.
set -euo pipefail

url="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:24322/postgres}"
psql_q() { psql "$url" -X -q -t -A -v ON_ERROR_STOP=1 "$@"; }

planner='00000000-0000-4000-8000-0000000000e1'
venture='30000000-0000-4000-8000-0000000000e1'
cleanup() {
  psql_q -c "delete from public.ventures where id = '${venture}'; delete from auth.users where id = '${planner}';" >/dev/null
}
cleanup
trap cleanup EXIT

token=$(psql_q <<SQL
insert into auth.users (id, email) values ('${planner}', 'race-planner@example.test');
insert into public.ventures (id, planner_id, title, time_zone, schedule_mode, status, launched_at, max_opt_ins)
  values ('${venture}', '${planner}', 'Race', 'UTC', 'decision', 'voting', now(), 6);
insert into public.candidate_windows (venture_id, slot_key, start_date, end_date)
  values ('${venture}', '2027-06-04/2027-06-08', '2027-06-04', '2027-06-08');
select group_token from public.ventures where id = '${venture}';
SQL
)
token=$(echo "$token" | tail -n 1)

# Five active members, six spots.
for i in 1 2 3 4 5; do
  psql_q -c "set role anon; select public.join_venture('${token}', 'Member ${i}', '{2027-06-05}', gen_random_uuid());" >/dev/null
done

out=$(mktemp -d)
psql_q -o "$out/first" -c "begin; set local role anon; select public.join_venture('${token}', 'First', '{2027-06-05}', gen_random_uuid()) ->> 'outcome'; select pg_sleep(1); commit;" &
sleep 0.3
psql_q -o "$out/second" -c "set role anon; select public.join_venture('${token}', 'Second', '{2027-06-06}', gen_random_uuid()) ->> 'outcome';" &
wait

outcomes=$(cat "$out/first" "$out/second" | grep -E '^(joined|full)$' | sort | tr '\n' ' ')
members=$(psql_q -c "select count(*) from public.memberships where venture_id = '${venture}' and status = 'active';")
rm -rf "$out"

if [ "$outcomes" = "full joined " ] && [ "$members" = "6" ]; then
  echo "ok - CREW-04 two simultaneous first answers for the last spot admit exactly one"
else
  echo "FAILED: CREW-04 race for the last spot (outcomes: ${outcomes}; active members: ${members})"
  exit 1
fi
