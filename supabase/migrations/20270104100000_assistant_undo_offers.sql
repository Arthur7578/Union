-- ============================================================
-- Union v1 · Undo what an assistant did, remove through it, add offers
--
-- What:
--   * every change made through an assistant can be undone for 30 days, from
--     the activity by any organiser, or by the assistant of the person it
--     acted for (undo_assistant_changes). Issue #270.
--   * an assistant can remove a task, guest, budget line, moment or offer
--     (assistant_remove). What this person added through it goes at once; for
--     anything else, or once others have built on it, the server first asks
--     the person. A signed offer never goes: Union refuses that to people too.
--   * it can add a vendor's offer, never chosen nor signed
--     (assistant_add_offer), and read where people sleep and sit.
--
-- Why: trying the assistant left entries it could not clean up, and one
-- marked a test task as done, probably for want of a way to remove it.
--
--   * union_private.assistant_changes keeps what each change replaced. It is
--     written by the trigger that writes the activity, so an assistant can
--     neither skip it nor claim a change it did not make. It holds personal
--     data (contacts, diets): no role reads it, and rows older than 30 days
--     are deleted every day by keepalive_ping(), which the GitHub keepalive
--     job calls (its failure sends an email), and as new ones come in.
--     Changes made before this migration cannot be undone.
--   * A removal keeps the row and everything the database deletes or empties
--     with it, so undoing it gives all of it back, a guest's link included.
--   * DELETE, and writing to budget_quotes, stay closed to assistants in
--     api_gate.check_request().
-- ============================================================

create table if not exists union_private.assistant_changes (
  activity_id uuid primary key references public.activity_log (id) on delete cascade,
  seq bigint generated always as identity,
  -- What one call did, so that a list added at once is undone at once.
  batch text not null default pg_current_xact_id()::text,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null check (action in ('added', 'changed', 'removed')),
  kind text not null check (kind in ('task', 'guest', 'reply', 'budget_line', 'moment', 'offer')),
  row_id uuid not null,
  -- The row as it was and as it became; for a removal, everything that went.
  before jsonb,
  after jsonb,
  -- The vendor created along with an offer.
  supplier_id uuid,
  made_at timestamptz not null default now(),
  undone_at timestamptz
);
create index if not exists assistant_changes_wedding_idx on union_private.assistant_changes (wedding_id, seq desc);
create index if not exists assistant_changes_row_idx on union_private.assistant_changes (row_id, seq desc);
create index if not exists assistant_changes_user_idx on union_private.assistant_changes (user_id);
create index if not exists assistant_changes_made_idx on union_private.assistant_changes (made_at);
alter table union_private.assistant_changes enable row level security;
-- No policy on purpose: only the functions below read or write it.
revoke all on union_private.assistant_changes from public, anon, authenticated;

comment on table union_private.assistant_changes is
  'What each change made through an assistant replaced, for 30 days, so that it can be undone (undo_assistant_changes).';

-- ---------- helpers ----------
create or replace function union_private.assistant_table(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'task' then 'tasks' when 'guest' then 'guests' when 'reply' then 'rsvps'
    when 'budget_line' then 'budget_lines' when 'moment' then 'guest_page_moments' when 'offer' then 'budget_quotes' end;
$$;

-- The row as it is now, or null. Times are written in UTC everywhere here, so
-- that the same moment always compares equal.
create or replace function union_private.assistant_row(p_kind text, p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_row jsonb;
begin
  execute format('select to_jsonb(t) from public.%I t where t.id = $1', union_private.assistant_table(p_kind)) into v_row using p_id;
  return v_row;
end;
$$;

-- What it is called: a moment's title in the couple's language, else any.
create or replace function union_private.assistant_row_name(p_kind text, p_row jsonb)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select left(case p_kind
    when 'task' then p_row ->> 'title'
    when 'budget_line' then p_row ->> 'name'
    when 'guest' then trim(concat_ws(' ', p_row ->> 'first_name', p_row ->> 'last_name'))
    when 'reply' then (select trim(concat_ws(' ', g.first_name, g.last_name)) from public.guests g where g.id = (p_row ->> 'guest_id')::uuid)
    when 'offer' then concat_ws(' · ', (select s.name from public.budget_suppliers s where s.id = (p_row ->> 'supplier_id')::uuid), p_row ->> 'name')
    when 'moment' then coalesce(
      case when jsonb_typeof(p_row -> 'title') = 'string' then p_row ->> 'title' end,
      p_row -> 'title' ->> (select w.default_locale from public.weddings w where w.id = (p_row ->> 'wedding_id')::uuid),
      (select t.value #>> '{}' from jsonb_each(case when jsonb_typeof(p_row -> 'title') = 'object' then p_row -> 'title' else '{}'::jsonb end) t
       where jsonb_typeof(t.value) = 'string' limit 1))
  end, 200);
$$;

-- What others have built on it, which goes with it. 'signed' cannot go at all.
create or replace function union_private.assistant_built_on(p_kind text, p_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select array_remove(case p_kind
    when 'guest' then array[
      case when exists (select 1 from public.rsvps r where r.guest_id = p_id and r.status <> 'pending')
             or exists (select 1 from public.form_responses f where f.guest_id = p_id) then 'replied' end]
    when 'moment' then array[
      case when exists (select 1 from public.guest_page_moments m where m.id = p_id and m.visibility = 'guests') then 'seen_by_guests' end]
    when 'budget_line' then array[
      case when exists (select 1 from public.budget_quote_lines ql join public.budget_quotes q on q.id = ql.quote_id
                        where ql.line_id = p_id and q.signed_at is not null) then 'signed' end,
      case when exists (select 1 from public.budget_quote_lines ql where ql.line_id = p_id) then 'has_offers' end,
      case when exists (select 1 from public.budget_payments p where p.line_id = p_id) then 'has_payments' end]
    when 'offer' then array[
      case when exists (select 1 from public.budget_quotes q where q.id = p_id and q.signed_at is not null) then 'signed' end,
      case when exists (select 1 from public.budget_quotes q where q.id = p_id and q.chosen_at is not null) then 'chosen' end,
      case when exists (select 1 from public.budget_payments p where p.quote_id = p_id) then 'has_payments' end]
    else '{}'::text[] end, null);
$$;

-- Writes one line of activity, and returns its id.
create or replace function union_private.log_assistant(p_wedding_id uuid, p_key text, p_data jsonb, p_text text)
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into public.activity_log (wedding_id, actor_kind, actor_label, action_key, action_data, action_text)
  values (p_wedding_id, 'person', public.current_actor_label(p_wedding_id), p_key, p_data, p_text)
  returning id;
$$;

revoke all on function union_private.assistant_table(text) from public, anon, authenticated;
revoke all on function union_private.assistant_row(text, uuid) from public, anon, authenticated;
revoke all on function union_private.assistant_row_name(text, jsonb) from public, anon, authenticated;
revoke all on function union_private.assistant_built_on(text, uuid) from public, anon, authenticated;
revoke all on function union_private.log_assistant(uuid, text, jsonb, text) from public, anon, authenticated;

-- ---------- the trace ----------
alter table public.activity_log
  drop constraint if exists activity_log_action_key_valid;
alter table public.activity_log
  add constraint activity_log_action_key_valid check (
    action_key in (
      'guest_added',
      'rsvp_attending',
      'rsvp_maybe',
      'rsvp_declined',
      'collaborator_invited',
      'collaborator_joined',
      'autonomy_changed',
      'assistant_added',
      'assistant_changed',
      'assistant_removed',
      'assistant_undone',
      'legacy'
    )
  );

-- As in 20270103090000, plus what the change replaced. `union.quiet` is on
-- while a removal or an undo runs: these write their own line.
create or replace function union_private.log_assistant_change()
returns trigger
language plpgsql
security definer
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_kind text := tg_argv[0];
  v_row jsonb := to_jsonb(new);
  v_wedding uuid := (to_jsonb(new) ->> 'wedding_id')::uuid;
  v_action text;
  v_name text;
  v_via text;
  v_id uuid;
begin
  if api_gate.assistant_client_id() is null or current_setting('union.quiet', true) = 'on' then
    return null;
  end if;
  if tg_op = 'UPDATE' and new is not distinct from old then
    return null;
  end if;

  begin
    if v_kind = 'reply' then
      select g.wedding_id into v_wedding from public.guests g where g.id = (v_row ->> 'guest_id')::uuid;
    end if;
    v_action := case when tg_op = 'INSERT' and v_kind <> 'reply' then 'added' else 'changed' end;
    v_name := union_private.assistant_row_name(v_kind, v_row);
    v_via := union_private.assistant_name();
    v_id := union_private.log_assistant(v_wedding, 'assistant_' || v_action,
      jsonb_build_object('kind', v_kind, 'name', v_name, 'via', v_via), v_action || ' ' || coalesce(v_name, '') || ' with ' || v_via);

    delete from union_private.assistant_changes c where c.made_at < now() - interval '30 days';
    insert into union_private.assistant_changes (activity_id, wedding_id, user_id, action, kind, row_id, before, after, supplier_id)
    values (v_id, v_wedding, auth.uid(), v_action, v_kind, (v_row ->> 'id')::uuid,
            case when tg_op = 'UPDATE' then to_jsonb(old) end, v_row,
            case when v_kind = 'offer' then nullif(current_setting('union.new_supplier', true), '')::uuid end);
  exception when others then
    -- Like the other activity triggers: the log never blocks the change.
    null;
  end;
  return null;
end;
$$;

drop trigger if exists budget_quotes_log_assistant on public.budget_quotes;
create trigger budget_quotes_log_assistant after insert or update on public.budget_quotes
  for each row execute function union_private.log_assistant_change('offer');

-- Undoing in Union is not someone adding a guest, nor the guest replying.
drop trigger if exists guests_log_activity on public.guests;
create trigger guests_log_activity
  after insert on public.guests
  for each row when (api_gate.assistant_client_id() is null and current_setting('union.quiet', true) is distinct from 'on')
  execute function public.log_guest_added();
drop trigger if exists rsvps_log_activity on public.rsvps;
create trigger rsvps_log_activity
  after insert or update on public.rsvps
  for each row when (api_gate.assistant_client_id() is null and current_setting('union.quiet', true) is distinct from 'on')
  execute function public.log_rsvp_status_change();

-- ---------- what else is let through ----------
-- As in 20270103090000, plus the four functions below, and reading stays and
-- the seating plan.
create or replace function api_gate.check_request()
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_method text;
  v_path text;
begin
  if api_gate.assistant_client_id() is null then
    return;
  end if;

  v_method := upper(coalesce(current_setting('request.method', true), ''));
  v_path := trim(both '/' from coalesce(current_setting('request.path', true), ''));

  if v_method in ('GET', 'HEAD') and v_path in (
    'guests', 'rsvps', 'guest_groups', 'guest_group_members', 'guest_relationships', 'forms', 'form_responses',
    'tasks', 'guest_page_moments',
    'budget_lines', 'budget_suppliers', 'budget_quotes', 'budget_quote_lines', 'budget_categories',
    'budget_line_moments', 'budget_targets', 'budget_supplier_contacts', 'budget_payments',
    'room_blocks', 'stay_rooms', 'stay_beds', 'couple_stays',
    'seating_tables', 'seating_plans', 'seating_wishes', 'couple_seats'
  ) then
    return;
  end if;

  if v_method = 'POST' and v_path in (
    'rpc/assistant_weddings', 'rpc/assistant_remove', 'rpc/assistant_add_offer', 'rpc/assistant_changes', 'rpc/undo_assistant_changes',
    'guests', 'rsvps', 'guest_groups', 'guest_group_members', 'tasks', 'guest_page_moments', 'budget_lines'
  ) then
    return;
  end if;

  if v_method = 'PATCH' and v_path in (
    'guests', 'rsvps', 'tasks', 'guest_page_moments', 'budget_lines'
  ) then
    return;
  end if;

  raise exception 'An assistant cannot do this: open Union to do it yourself'
    using errcode = '42501';
end;
$$;

-- ---------- what goes with a row ----------
-- `rows`: the row itself, then all the database deletes with it, in the order
-- to put them back. `links`: what it empties elsewhere. `packages`: the offers
-- that lose a line and are then marked "to confirm". A new foreign key to one
-- of these tables is added here: assistant_undo_offers.test.sql checks it.
create or replace function union_private.assistant_snapshot(p_kind text, p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_rows jsonb := jsonb_build_array(jsonb_build_object('t', union_private.assistant_table(p_kind), 'r', union_private.assistant_row(p_kind, p_id)));
  v_more jsonb;
  v_links jsonb := '[]'::jsonb;
  v_packages jsonb := '[]'::jsonb;
  v_quotes uuid[] := '{}';
begin
  if p_kind = 'guest' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v_more from (
      select jsonb_build_object('t', 'rsvps', 'r', to_jsonb(r)) from public.rsvps r where r.guest_id = p_id
      union all select jsonb_build_object('t', 'guest_group_members', 'r', to_jsonb(m)) from public.guest_group_members m where m.guest_id = p_id
      union all select jsonb_build_object('t', 'form_responses', 'r', to_jsonb(f)) from public.form_responses f where f.guest_id = p_id
      union all select jsonb_build_object('t', 'guest_relationships', 'r', to_jsonb(k)) from public.guest_relationships k where p_id in (k.from_guest, k.to_guest)
      union all select jsonb_build_object('t', 'seating_wishes', 'r', to_jsonb(s)) from public.seating_wishes s where p_id in (s.guest_a, s.guest_b)
    ) a (x);
    select coalesce(jsonb_agg(jsonb_build_object('t', 'guests', 'id', g.id, 'c', 'added_by_guest_id', 'v', p_id)), '[]'::jsonb)
      into v_links from public.guests g where g.added_by_guest_id = p_id;
  elsif p_kind = 'moment' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v_more from (
      select jsonb_build_object('t', 'moment_steps', 'r', to_jsonb(s)) from public.moment_steps s where p_id in (s.moment_id, s.step_id)
      union all select jsonb_build_object('t', 'budget_line_moments', 'r', to_jsonb(b)) from public.budget_line_moments b where b.moment_id = p_id
    ) a (x);
  elsif p_kind in ('budget_line', 'offer') then
    if p_kind = 'offer' then
      v_quotes := array[p_id];
      v_more := '[]'::jsonb;
    else
      -- As _budget_line_guard: an offer for this line alone goes, a package stays.
      select coalesce(array_agg(ql.quote_id), '{}') into v_quotes from public.budget_quote_lines ql
        where ql.line_id = p_id and not exists (select 1 from public.budget_quote_lines o where o.quote_id = ql.quote_id and o.line_id <> p_id);
      select coalesce(jsonb_agg(q.id), '[]'::jsonb) into v_packages from public.budget_quotes q
        join public.budget_quote_lines ql on ql.quote_id = q.id
        where ql.line_id = p_id and q.id <> all (v_quotes) and not q.to_confirm;
      select coalesce(jsonb_agg(jsonb_build_object('t', 'budget_quotes', 'r', to_jsonb(q))), '[]'::jsonb) into v_more
        from public.budget_quotes q where q.id = any (v_quotes);
      select v_more || coalesce(jsonb_agg(jsonb_build_object('t', 'budget_line_moments', 'r', to_jsonb(b))), '[]'::jsonb) into v_more
        from public.budget_line_moments b where b.line_id = p_id;
    end if;
    select v_more || coalesce(jsonb_agg(jsonb_build_object('t', 'budget_quote_lines', 'r', to_jsonb(ql))), '[]'::jsonb) into v_more
      from public.budget_quote_lines ql where ql.quote_id = any (v_quotes) or (p_kind = 'budget_line' and ql.line_id = p_id);
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v_links from (
      select jsonb_build_object('t', 'budget_payments', 'id', p.id, 'c', 'quote_id', 'v', p.quote_id) from public.budget_payments p where p.quote_id = any (v_quotes)
      union all select jsonb_build_object('t', 'budget_payments', 'id', p.id, 'c', 'line_id', 'v', p.line_id) from public.budget_payments p
        where p_kind = 'budget_line' and p.line_id = p_id
    ) a (x);
  end if;
  return jsonb_build_object('rows', v_rows || coalesce(v_more, '[]'::jsonb), 'links', v_links, 'packages', v_packages);
end;
$$;
revoke all on function union_private.assistant_snapshot(text, uuid) from public, anon, authenticated;

-- Inserts a row as it was, generated columns aside. False when one is there.
create or replace function union_private.put_back_row(p_table text, p_row jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_columns text;
  v_link record;
  v_there boolean;
  v_column text;
  v_count integer;
begin
  -- What it pointed at may be gone since: a place to sleep, a table, a vendor.
  for v_link in
    select k.confrelid::regclass::text as target,
           (select string_agg(format('t.%I::text = $1 ->> %L', f.attname, a.attname), ' and ')
              from unnest(k.conkey, k.confkey) x (here, far)
              join pg_catalog.pg_attribute a on a.attrelid = k.conrelid and a.attnum = x.here
              join pg_catalog.pg_attribute f on f.attrelid = k.confrelid and f.attnum = x.far) as same,
           (select bool_and(p_row ->> a.attname is not null) from pg_catalog.pg_attribute a where a.attrelid = k.conrelid and a.attnum = any (k.conkey)) as given,
           (select array_agg(a.attname::text) from pg_catalog.pg_attribute a where a.attrelid = k.conrelid and a.attnum = any (coalesce(k.confdelsetcols, k.conkey))) as emptied
    from pg_catalog.pg_constraint k
    where k.conrelid = format('public.%I', p_table)::regclass and k.contype = 'f' and k.confdeltype = 'n'
  loop
    continue when not v_link.given;
    execute format('select exists (select 1 from %s t where %s)', v_link.target, v_link.same) into v_there using p_row;
    if not v_there then
      foreach v_column in array v_link.emptied loop
        p_row := p_row || jsonb_build_object(v_column, null);
      end loop;
    end if;
  end loop;
  if p_table = 'guests' then
    -- A room needs its place, a bed its room, a chair its table; and a chair
    -- someone took in the meantime is theirs.
    if p_row ->> 'room_block_id' is null then p_row := p_row || '{"stay_room_id": null}'; end if;
    if p_row ->> 'stay_room_id' is null then p_row := p_row || '{"stay_bed_id": null}'; end if;
    if p_row ->> 'seating_table_id' is null
       or exists (select 1 from public.guests g where g.seating_table_id = (p_row ->> 'seating_table_id')::uuid and g.seat_index = (p_row ->> 'seat_index')::int)
       or exists (select 1 from public.couple_seats s where s.seating_table_id = (p_row ->> 'seating_table_id')::uuid and s.seat_index = (p_row ->> 'seat_index')::int) then
      p_row := p_row || '{"seat_index": null, "seat_locked": false}';
    end if;
  end if;

  select string_agg(quote_ident(a.attname), ', ') into v_columns from pg_catalog.pg_attribute a
    where a.attrelid = format('public.%I', p_table)::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and p_row ? a.attname;
  execute format('insert into public.%1$I (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1) on conflict do nothing', p_table, v_columns) using p_row;
  get diagnostics v_count = row_count;
  return v_count = 1;
end;
$$;
revoke all on function union_private.put_back_row(text, jsonb) from public, anon, authenticated;

-- ---------- removing ----------
-- One row per id: what it is, what the person should know before it goes
-- (cautions), and whether Union refuses. p_mode:
--   'look'       removes nothing;
--   'if_clear'   removes when there is no caution at all;
--   'confirmed'  removes, the person having said yes to the cautions.
-- All of them go, or none.
create or replace function public.assistant_remove(p_wedding_id uuid, p_kind text, p_ids uuid[], p_mode text default 'look')
returns table (id uuid, details jsonb, cautions text[], refused text)
language plpgsql
security definer
set search_path = ''
set timezone = 'UTC'
as $$
#variable_conflict use_column
declare
  v_ids uuid[];
  v_id uuid;
  v_row jsonb;
  v_cautions text[];
  v_result jsonb := '[]'::jsonb;
  v_went jsonb := '{}'::jsonb;
  v_via text;
  v_name text;
  v_activity uuid;
begin
  if api_gate.assistant_client_id() is null or auth.uid() is null or not coalesce(union_private.can_access_wedding(p_wedding_id), false) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('task', 'guest', 'budget_line', 'moment', 'offer') then
    raise exception 'Unknown kind' using errcode = '22023';
  end if;
  if p_mode is null or p_mode not in ('look', 'if_clear', 'confirmed') then
    raise exception 'Unknown mode' using errcode = '22023';
  end if;
  select array_agg(distinct i order by i) into v_ids from unnest(p_ids) i where i is not null;
  if coalesce(cardinality(v_ids), 0) not between 1 and 50 then
    raise exception 'Give 1 to 50 ids' using errcode = '22023';
  end if;

  -- Locked, so a reply or an offer cannot slip in before the removal.
  execute format('select 1 from public.%I t where t.id = any ($1) and t.wedding_id = $2 for update', union_private.assistant_table(p_kind)) using v_ids, p_wedding_id;

  foreach v_id in array v_ids loop
    v_row := union_private.assistant_row(p_kind, v_id);
    if v_row ->> 'wedding_id' is distinct from p_wedding_id::text then
      v_result := v_result || jsonb_build_object('id', v_id, 'refused', 'not_found', 'cautions', '[]'::jsonb);
      continue;
    end if;
    v_cautions := union_private.assistant_built_on(p_kind, v_id);
    if not exists (
      select 1 from union_private.assistant_changes c
      where c.row_id = v_id and c.action = 'added' and c.user_id = auth.uid() and c.made_at > now() - interval '30 days'
    ) then
      v_cautions := array_prepend('not_added_by_you', v_cautions);
    end if;
    v_result := v_result || jsonb_build_object(
      'id', v_id,
      -- Never the guest's private link.
      'details', jsonb_strip_nulls(jsonb_build_object('name', union_private.assistant_row_name(p_kind, v_row)) || case p_kind
        when 'task' then jsonb_build_object('status', v_row -> 'status', 'due_on', v_row -> 'due_on', 'owner_name', v_row -> 'owner_name', 'note', v_row -> 'note')
        when 'guest' then jsonb_build_object('email', v_row -> 'email', 'phone', v_row -> 'phone', 'group', v_row -> 'guest_group', 'notes', v_row -> 'notes',
          'reply', (select r.status from public.rsvps r where r.guest_id = v_id))
        when 'budget_line' then jsonb_build_object('category', v_row -> 'category', 'quantity', v_row -> 'quantity', 'planned_amount', v_row -> 'planned_amount',
          'offers', (select count(*) from public.budget_quote_lines ql where ql.line_id = v_id))
        when 'moment' then jsonb_build_object('day', v_row -> 'day', 'starts_at', v_row -> 'starts_at', 'day_part', v_row -> 'day_part')
        when 'offer' then jsonb_build_object('unit_price', v_row -> 'unit_price', 'note', v_row -> 'note') end),
      'cautions', to_jsonb(array_remove(v_cautions, 'signed')),
      'refused', case when 'signed' = any (v_cautions) then 'signed' end);
  end loop;

  if p_mode <> 'look'
     and not exists (select 1 from jsonb_array_elements(v_result) e where e ->> 'refused' is not null)
     and (p_mode = 'confirmed' or not exists (select 1 from jsonb_array_elements(v_result) e where e -> 'cautions' <> '[]'::jsonb)) then
    -- All kept before any goes: two of them may hold on to each other.
    foreach v_id in array v_ids loop
      v_went := v_went || jsonb_build_object(v_id::text, union_private.assistant_snapshot(p_kind, v_id));
    end loop;
    perform set_config('union.quiet', 'on', true);
    execute format('delete from public.%I t where t.id = any ($1)', union_private.assistant_table(p_kind)) using v_ids;
    perform set_config('union.quiet', '', true);
    v_via := union_private.assistant_name();
    foreach v_id in array v_ids loop
      select e -> 'details' ->> 'name' into v_name from jsonb_array_elements(v_result) e where e ->> 'id' = v_id::text;
      v_activity := union_private.log_assistant(p_wedding_id, 'assistant_removed',
        jsonb_build_object('kind', p_kind, 'name', v_name, 'via', v_via), 'removed ' || coalesce(v_name, '') || ' with ' || v_via);
      insert into union_private.assistant_changes (activity_id, wedding_id, user_id, action, kind, row_id, before)
      values (v_activity, p_wedding_id, auth.uid(), 'removed', p_kind, v_id, v_went -> v_id::text);
    end loop;
  end if;

  return query
    select (e ->> 'id')::uuid, e -> 'details', array(select jsonb_array_elements_text(e -> 'cautions')), e ->> 'refused'
    from jsonb_array_elements(v_result) e;
end;
$$;

comment on function public.assistant_remove(uuid, text, uuid[], text) is
  'For an organiser''s assistant only: removes entries, all or none, and says what the person should know first. Can be undone for 30 days.';
revoke execute on function public.assistant_remove(uuid, text, uuid[], text) from public, anon;
grant execute on function public.assistant_remove(uuid, text, uuid[], text) to authenticated;

-- ---------- a vendor's offer ----------
-- Always a new one, never chosen nor signed. The vendor is found by id or by
-- name, else created. Written with the person's own rights.
create or replace function public.assistant_add_offer(p_wedding_id uuid, p_supplier_id uuid, p_supplier_name text, p_offer jsonb, p_line_ids uuid[])
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_supplier uuid;
  v_new boolean := false;
begin
  if api_gate.assistant_client_id() is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select s.id into v_supplier from public.budget_suppliers s
    where s.wedding_id = p_wedding_id
      and case when p_supplier_id is not null then s.id = p_supplier_id else lower(btrim(s.name)) = lower(btrim(p_supplier_name)) end;
  if v_supplier is null and p_supplier_id is not null then
    raise exception 'No such vendor' using errcode = '22023';
  end if;
  if v_supplier is null then
    insert into public.budget_suppliers (wedding_id, name) values (p_wedding_id, btrim(p_supplier_name)) returning id into v_supplier;
    v_new := true;
  end if;
  -- Read by the trigger that keeps the change.
  perform set_config('union.new_supplier', case when v_new then v_supplier::text else '' end, true);
  perform public.save_budget_quote(p_wedding_id, jsonb_build_object(
      'id', v_id, 'supplier_id', v_supplier, 'name', p_offer -> 'name', 'note', p_offer -> 'note',
      'unit_price', p_offer -> 'unit_price', 'is_flat', p_offer -> 'is_flat',
      'price_excl_tax', p_offer -> 'price_excl_tax', 'tax_rate', p_offer -> 'tax_rate'), p_line_ids);
  perform set_config('union.new_supplier', '', true);
  return v_id;
end;
$$;

comment on function public.assistant_add_offer(uuid, uuid, text, jsonb, uuid[]) is
  'For an organiser''s assistant only: adds a vendor''s offer, neither chosen nor signed, and the vendor if new.';
revoke execute on function public.assistant_add_offer(uuid, uuid, text, jsonb, uuid[]) from public, anon;
grant execute on function public.assistant_add_offer(uuid, uuid, text, jsonb, uuid[]) to authenticated;

-- ---------- what can be undone ----------
-- To an organiser in Union, what any assistant did; to an assistant, only what
-- it did for the same person. Newest first.
create or replace function public.assistant_changes(p_wedding_id uuid)
returns table (activity_id uuid, batch text, action text, kind text, name text, via text, made_at timestamptz, was jsonb, became jsonb)
language sql
stable
security definer
set search_path = ''
set timezone = 'UTC'
as $$
  select c.activity_id, c.batch, c.action, c.kind, l.action_data ->> 'name', l.action_data ->> 'via', c.made_at, d.was, d.became
  from union_private.assistant_changes c
  join public.activity_log l on l.id = c.activity_id
  cross join lateral (
    select jsonb_object_agg(a.key, c.before -> a.key) as was, jsonb_object_agg(a.key, a.value) as became
    from jsonb_each(case when c.action = 'changed' then c.after end) a
    where a.value is distinct from c.before -> a.key and (c.before is not null or a.key in ('status', 'dietary_notes'))
  ) d
  where c.wedding_id = p_wedding_id
    and union_private.can_access_wedding(p_wedding_id)
    and (api_gate.assistant_client_id() is null or c.user_id = auth.uid())
    and c.undone_at is null
    and c.made_at > now() - interval '30 days'
    and (union_private.assistant_row(c.kind, c.row_id) is null) = (c.action = 'removed')
  order by c.seq desc
  limit 200;
$$;

revoke execute on function public.assistant_changes(uuid) from public, anon;
grant execute on function public.assistant_changes(uuid) to authenticated;

-- ---------- undoing ----------
-- Newest first, each on its own: one that cannot be undone leaves the others.
-- Never over what someone did since: that one is left, and `reason` says why.
create or replace function public.undo_assistant_changes(p_wedding_id uuid, p_activity_ids uuid[])
returns table (activity_id uuid, reason text)
language plpgsql
security definer
set search_path = ''
set timezone = 'UTC'
as $$
#variable_conflict use_column
declare
  v_id uuid;
  v_change union_private.assistant_changes;
  v_table text;
  v_now jsonb;
  v_last jsonb;
  v_columns text;
  v_item jsonb;
  v_built text[];
  v_data jsonb;
begin
  if auth.uid() is null or not coalesce(union_private.can_access_wedding(p_wedding_id), false) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_activity_ids), 0) not between 1 and 200 then
    raise exception 'Give 1 to 200 changes' using errcode = '22023';
  end if;

  for v_id in
    select i.id from (select distinct unnest(p_activity_ids) as id) i
      left join union_private.assistant_changes c on c.activity_id = i.id
      order by c.seq desc nulls last
  loop
    activity_id := v_id;
    reason := null;
    select * into v_change from union_private.assistant_changes c
      where c.activity_id = v_id and c.wedding_id = p_wedding_id and c.made_at > now() - interval '30 days'
        and (api_gate.assistant_client_id() is null or c.user_id = auth.uid())
      for update;
    if not found then
      reason := 'not_found';
    elsif v_change.undone_at is not null then
      reason := 'already_undone';
    else
      v_table := union_private.assistant_table(v_change.kind);
      begin
        perform set_config('union.quiet', 'on', true);
        execute format('select 1 from public.%I t where t.id = $1 for update', v_table) using v_change.row_id;
        v_now := union_private.assistant_row(v_change.kind, v_change.row_id);

        if v_change.action = 'removed' then
          for v_item in select e from jsonb_array_elements(v_change.before -> 'rows') with ordinality x (e, n) order by n loop
            if v_item -> 'r' ->> 'id' = v_change.row_id::text and v_item ->> 't' = v_table then
              if not union_private.put_back_row(v_table, v_item -> 'r') then
                raise exception 'changed_since' using errcode = 'P0001';
              end if;
              if v_table = 'guests' then
                -- Where an email came from is reset by a trigger on insert.
                update public.guests g set email_source = v_item -> 'r' ->> 'email_source', email_confirmed_at = (v_item -> 'r' ->> 'email_confirmed_at')::timestamptz
                  where g.id = v_change.row_id;
              end if;
            else
              begin
                perform union_private.put_back_row(v_item ->> 't', v_item -> 'r');
              exception when foreign_key_violation then
                null; -- it also belonged to something that is gone since
              end;
            end if;
          end loop;
          for v_item in select e from jsonb_array_elements(v_change.before -> 'links') e loop
            begin
              execute format('update public.%I t set %I = $1 where t.id = $2 and t.%I is null', v_item ->> 't', v_item ->> 'c', v_item ->> 'c')
                using (v_item ->> 'v')::uuid, (v_item ->> 'id')::uuid;
            exception when check_violation or foreign_key_violation then
              null; -- filed elsewhere since
            end;
          end loop;
          update public.budget_quotes q set to_confirm = false
            where q.id in (select e::uuid from jsonb_array_elements_text(v_change.before -> 'packages') e) and q.signed_at is null;

        elsif v_now is null then
          reason := 'gone';

        elsif v_change.action = 'added' or v_change.before is null then
          -- As the assistant last left it, or someone has worked on it since.
          select c.after into v_last from union_private.assistant_changes c
            where c.row_id = v_change.row_id and c.kind = v_change.kind and c.undone_at is null and c.after is not null order by c.seq desc limit 1;
          v_built := union_private.assistant_built_on(v_change.kind, v_change.row_id);
          if cardinality(v_built) > 0 then
            reason := v_built[1];
          elsif v_now is distinct from v_last then
            reason := 'changed_since';
          else
            execute format('delete from public.%I t where t.id = $1', v_table) using v_change.row_id;
            if v_change.supplier_id is not null then
              delete from public.budget_suppliers s where s.id = v_change.supplier_id
                and (s.delivery_fee, s.place, s.website, s.note) is not distinct from (null::numeric, null::text, null::text, null::text)
                and not exists (select 1 from public.budget_quotes q where q.supplier_id = s.id)
                and not exists (select 1 from public.budget_payments p where p.supplier_id = s.id)
                and not exists (select 1 from public.budget_supplier_contacts k where k.supplier_id = s.id)
                and not exists (select 1 from public.guest_page_moments m where m.supplier_id = s.id);
            end if;
          end if;

        elsif exists (
          select 1 from jsonb_each(v_change.after) a
          where a.value is distinct from v_change.before -> a.key and a.value is distinct from v_now -> a.key
        ) then
          reason := 'changed_since';

        else
          select string_agg(quote_ident(a.attname), ', ') into v_columns from pg_catalog.pg_attribute a
            where a.attrelid = format('public.%I', v_table)::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
              and v_change.after -> a.attname::text is distinct from v_change.before -> a.attname::text;
          execute format('update public.%1$I t set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) where t.id = $2', v_table, v_columns)
            using v_change.before, v_change.row_id;
          if v_change.kind = 'guest' then
            if v_change.after -> 'email' is distinct from v_change.before -> 'email' then
              update public.guests g set email_source = v_change.before ->> 'email_source', email_confirmed_at = (v_change.before ->> 'email_confirmed_at')::timestamptz
                where g.id = v_change.row_id;
            end if;
            if v_change.after -> 'guest_group' is distinct from v_change.before -> 'guest_group' then
              -- The assistant put them in that group just after.
              delete from public.guest_group_members m using public.guest_groups gg
                where m.guest_id = v_change.row_id and gg.id = m.group_id and gg.name = v_change.after ->> 'guest_group'
                  and m.created_at >= v_change.made_at and m.created_at < v_change.made_at + interval '1 minute';
            end if;
          end if;
        end if;
        perform set_config('union.quiet', '', true);
      exception
        -- A rule of the wedding now stands in the way (an offer signed since…).
        when integrity_constraint_violation or raise_exception then
          reason := 'changed_since';
      end;
    end if;

    if reason is null then
      update union_private.assistant_changes c set undone_at = now() where c.activity_id = v_id;
      select l.action_data into v_data from public.activity_log l where l.id = v_id;
      perform union_private.log_assistant(p_wedding_id, 'assistant_undone', v_data || jsonb_build_object('action', v_change.action),
        'undid what was ' || v_change.action || ' with ' || coalesce(v_data ->> 'via', 'AI') || ': ' || coalesce(v_data ->> 'name', ''));
    end if;
    return next;
  end loop;
end;
$$;

comment on function public.undo_assistant_changes(uuid, uuid[]) is
  'Undoes changes made through an assistant in the last 30 days, never over what someone did since. A null reason means undone.';
revoke execute on function public.undo_assistant_changes(uuid, uuid[]) from public, anon;
grant execute on function public.undo_assistant_changes(uuid, uuid[]) to authenticated;

-- ---------- what is kept goes after 30 days ----------
-- The daily job's one call, so that nothing stays when no assistant writes any
-- more. Anyone can make this call (anon): it only deletes what has expired and
-- cannot be undone any more, and says nothing about it. Grants are kept.
create or replace function public.keepalive_ping()
returns table (pinged_at timestamptz, ping_count bigint)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from union_private.assistant_changes c where c.made_at < now() - interval '30 days';
  return query
    update public.keepalive k
       set pinged_at = now(),
           ping_count = k.ping_count + 1
     where k.id = 1
 returning k.pinged_at, k.ping_count;
end;
$$;

comment on function public.keepalive_ping() is
  'Called every day by .github/workflows/supabase-keepalive.yml. Updates the single keepalive row and deletes what was kept of assistants'' changes more than 30 days ago.';
