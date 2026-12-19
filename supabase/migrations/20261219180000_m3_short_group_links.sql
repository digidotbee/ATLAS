-- M3 real-phone check (Dot, December 19, 2026): the 64-character group link was "a lot" in a text.
--
-- New Ventures get a 16-character group link token made of letters and digits, about 95 random
-- bits: still far beyond guessing, and letters and digits only, so no chat app cuts the link short
-- at a trailing "-" or "_". Tokens already made keep working unchanged, because links that were
-- shared stay valid; every function looks a token up by exact match, whatever its length.

create function public.new_group_token() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  token text := '';
  bytes bytea;
  b int;
begin
  while length(token) < 16 loop
    bytes := uuid_send(gen_random_uuid());
    for i in 0..15 loop
      -- Bytes 6 and 8 carry the UUID's version and variant bits, so they aren't fully random.
      continue when i in (6, 8);
      b := get_byte(bytes, i);
      -- Use only 0-247 (4 x 62), so every character is equally likely.
      continue when b >= 248;
      token := token || substr(alphabet, b % 62 + 1, 1);
      exit when length(token) = 16;
    end loop;
  end loop;
  return token;
end;
$$;

comment on function public.new_group_token() is
  'A 16-character group link token: letters and digits, about 95 random bits.';

-- The column default runs as the role that creates the Venture, so signed-in Planners need it.
revoke execute on function public.new_group_token() from public, anon;
grant execute on function public.new_group_token() to authenticated;

alter table public.ventures alter column group_token set default public.new_group_token();
