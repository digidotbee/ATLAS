-- Undoes 20261231170000_ifcancan_emails.sql: the app's emails come from mail.orivoir.com again and link there.
-- Resend must still show mail.orivoir.com as verified.

create or replace function public.send_email(account uuid, subject text, line text, button text, path text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  api_key text;
  address text;
  link text := 'https://orivoir.com' || path;
  -- Names and titles are people's own words, so they are escaped.
  safe text := replace(replace(replace(replace(line, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
begin
  select s.decrypted_secret into api_key from vault.decrypted_secrets s where s.name = 'resend_api_key';
  select u.email into address from auth.users u where u.id = send_email.account;
  if coalesce(api_key, '') = '' or coalesce(address, '') = '' then
    return false;
  end if;
  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
    body := jsonb_build_object(
      'from', 'ORIVOIR <greetings@mail.orivoir.com>',
      'to', jsonb_build_array(address),
      'subject', regexp_replace(subject, '\s+', ' ', 'g'),
      'text', line || E'\n\n' || button || ': ' || link,
      'html', '<div style="font-family:sans-serif;font-size:16px;line-height:24px;color:#1c202c"><p>' || safe
        || '</p><p><a href="' || link || '" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#1c202c;color:#ffffff;text-decoration:none">'
        || button || '</a></p></div>'));
  return true;
exception when others then
  raise warning 'Email not sent: %', sqlstate;
  return false;
end;
$$;
