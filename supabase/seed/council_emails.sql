create table if not exists council_emails (
  id           uuid primary key default gen_random_uuid(),
  city         text unique not null,
  council_name text not null,
  email        text not null,
  created_at   timestamptz default now()
);

alter table council_emails enable row level security;

create policy "Public read council_emails"
  on council_emails for select using (true);

insert into council_emails (city, council_name, email)
values ('Berkeley', 'Berkeley City Council', 'council@berkeleyca.gov')
on conflict (city) do nothing;
