-- Closes Delete account and Delete my answer to everyone again. Deletions already accepted still finish.
begin;
revoke execute on function public.start_deletion(), public.delete_account(text, text[]), public.deletion_status(text), public.delete_answer(text)
  from anon, authenticated;
drop function public.deletion_summary(text[]);
commit;

notify pgrst, 'reload schema';
