-- pgTAP-style RLS verification. Run with: supabase db test
-- (or paste into the SQL editor of a disposable project).
-- It creates two temporary users, proves they cannot read or mutate each
-- other's rows, then rolls everything back.

begin;

select plan(6);

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'teacher-a@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'teacher-b@example.test');

insert into public.profiles (id, display_name)
values
  ('11111111-1111-4111-8111-111111111111', 'Teacher A'),
  ('22222222-2222-4222-8222-222222222222', 'Teacher B');

insert into public.evaluations (id, user_id, title, page_count)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'A private evaluation', 1);

insert into public.evaluation_pages (evaluation_id, page_index, kind, storage_path, llm_storage_path)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 0, 'marksheet',
   'users/11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/pages/marksheet-0.jpg',
   'users/11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/llm/marksheet-0.jpg');

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';

select is(
  (select count(*)::int from public.evaluations where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0,
  'teacher B cannot see teacher A evaluation'
);

select is(
  (select count(*)::int from public.evaluation_pages where evaluation_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0,
  'teacher B cannot see teacher A pages'
);

select is(
  (select count(*)::int from public.llm_usage where evaluation_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0,
  'teacher B cannot see teacher A usage'
);

select is(
  (select count(*)::int from public.profiles where id = '11111111-1111-4111-8111-111111111111'),
  0,
  'teacher B cannot see teacher A profile'
);

select is(
  (with changed as (
    update public.evaluations
    set title = 'hacked by teacher B'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    returning 1
  ) select count(*)::int from changed),
  0,
  'teacher B update affects 0 rows'
);

select lives_ok(
  $$insert into public.evaluations (id, user_id, title, page_count)
    values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'B own evaluation', 1)$$,
  'teacher B can insert its own evaluation'
);

select * from finish();
rollback;
