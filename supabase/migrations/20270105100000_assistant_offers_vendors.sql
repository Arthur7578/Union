-- ============================================================
-- Union v1 · An assistant corrects an offer and looks after vendors
--
-- What:
--   * assistant_update_offer: the price, name, note or lines of an offer. What
--     is signed keeps its price and lines, as it does for people. Covering
--     other lines, or losing its price, takes the choice back, as in Union.
--   * an assistant may change a vendor's own details (PATCH budget_suppliers)
--     and remove a vendor (assistant_remove, kind 'vendor'). Refused once an
--     offer is signed or a payment noted; asks first when there are offers.
--   * both can be undone for 30 days, the lines an offer covered included.
--   * assistant_changes also gives the id of what changed (row_id), so that an
--     undone change is shown as it stands now.
--
-- Why: found by using the assistant for real. A wrong price could only be
--   corrected by deleting the offer and adding it again, and a vendor could be
--   created but neither corrected nor removed.
--
-- assistant_changes() is dropped and made again in this one transaction, since
-- a function's columns cannot change otherwise. What main reads of it is still
-- there under the same names. The rest replaces functions of 20270104100000,
-- whose comments still hold.
-- ============================================================

alter table union_private.assistant_changes
  drop constraint if exists assistant_changes_kind_check;
alter table union_private.assistant_changes
  add constraint assistant_changes_kind_check check (kind in ('task', 'guest', 'reply', 'budget_line', 'moment', 'offer', 'vendor'));

-- ---------- helpers ----------
create or replace function union_private.assistant_table(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'task' then 'tasks' when 'guest' then 'guests' when 'reply' then 'rsvps'
    when 'budget_line' then 'budget_lines' when 'moment' then 'guest_page_moments' when 'offer' then 'budget_quotes'
    when 'vendor' then 'budget_suppliers' end;
$$;

-- An offer comes with the lines it covers, and where each stands.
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
  if p_kind = 'offer' and v_row is not null then
    v_row := v_row || jsonb_build_object('lines', (
      select coalesce(jsonb_object_agg(ql.line_id, ql.supply_status), '{}'::jsonb) from public.budget_quote_lines ql where ql.quote_id = p_id));
  end if;
  return v_row;
end;
$$;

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
    when 'vendor' then p_row ->> 'name'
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

-- What others have built on it. 'signed' cannot go at all, nor a vendor with a
-- payment.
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
    when 'vendor' then array[
      case when exists (select 1 from public.budget_quotes q where q.supplier_id = p_id and q.signed_at is not null) then 'signed' end,
      case when exists (select 1 from public.budget_payments p where p.supplier_id = p_id) then 'has_payments' end,
      case when exists (select 1 from public.budget_quotes q where q.supplier_id = p_id) then 'has_offers' end,
      case when exists (select 1 from public.budget_quotes q where q.supplier_id = p_id and q.chosen_at is not null) then 'chosen' end,
      case when exists (select 1 from public.budget_supplier_contacts k where k.supplier_id = p_id) then 'has_contacts' end]
    else '{}'::text[] end, null);
$$;

-- A vendor made along with an offer is told by the offer, so only changes here.
drop trigger if exists budget_suppliers_log_assistant on public.budget_suppliers;
create trigger budget_suppliers_log_assistant after update on public.budget_suppliers
  for each row execute function union_private.log_assistant_change('vendor');

-- ---------- what is let through ----------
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
    'rpc/assistant_weddings', 'rpc/assistant_remove', 'rpc/assistant_add_offer', 'rpc/assistant_update_offer', 'rpc/assistant_changes', 'rpc/undo_assistant_changes',
    'guests', 'rsvps', 'guest_groups', 'guest_group_members', 'tasks', 'guest_page_moments', 'budget_lines'
  ) then
    return;
  end if;

  if v_method = 'PATCH' and v_path in (
    'guests', 'rsvps', 'tasks', 'guest_page_moments', 'budget_lines', 'budget_suppliers'
  ) then
    return;
  end if;

  raise exception 'An assistant cannot do this: open Union to do it yourself'
    using errcode = '42501';
end;
$$;

-- ---------- what goes with a row ----------
-- As before, plus a vendor: their offers and contacts go, a moment only
-- forgets them. It never has a payment by then.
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
  elsif p_kind in ('budget_line', 'offer', 'vendor') then
    if p_kind = 'offer' then
      v_quotes := array[p_id];
      v_more := '[]'::jsonb;
    elsif p_kind = 'vendor' then
      select coalesce(array_agg(q.id), '{}') into v_quotes from public.budget_quotes q where q.supplier_id = p_id;
      select coalesce(jsonb_agg(x), '[]'::jsonb) into v_more from (
        select jsonb_build_object('t', 'budget_quotes', 'r', to_jsonb(q)) from public.budget_quotes q where q.supplier_id = p_id
        union all select jsonb_build_object('t', 'budget_supplier_contacts', 'r', to_jsonb(k)) from public.budget_supplier_contacts k where k.supplier_id = p_id
      ) a (x);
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
      union all select jsonb_build_object('t', 'guest_page_moments', 'id', m.id, 'c', 'supplier_id', 'v', m.supplier_id) from public.guest_page_moments m
        where p_kind = 'vendor' and m.supplier_id = p_id
    ) a (x);
  end if;
  return jsonb_build_object('rows', v_rows || coalesce(v_more, '[]'::jsonb), 'links', v_links, 'packages', v_packages);
end;
$$;

-- ---------- removing ----------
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
  if p_kind is null or p_kind not in ('task', 'guest', 'budget_line', 'moment', 'offer', 'vendor') then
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
      where (c.row_id = v_id or (p_kind = 'vendor' and c.supplier_id = v_id)) and c.action = 'added' and c.user_id = auth.uid() and c.made_at > now() - interval '30 days'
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
        when 'offer' then jsonb_build_object('unit_price', v_row -> 'unit_price', 'note', v_row -> 'note')
        when 'vendor' then jsonb_build_object('place', v_row -> 'place', 'note', v_row -> 'note',
          'offers', (select count(*) from public.budget_quotes q where q.supplier_id = v_id),
          'contacts', (select count(*) from public.budget_supplier_contacts k where k.supplier_id = v_id)) end),
      'cautions', to_jsonb(array_remove(v_cautions, 'signed')),
      'refused', case when 'signed' = any (v_cautions) then 'signed' when p_kind = 'vendor' and 'has_payments' = any (v_cautions) then 'has_payments' end);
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

-- ---------- correcting an offer ----------
-- Only what p_offer names changes; the price goes with its tax, as one. Null
-- p_line_ids: the same lines. p_chosen: whether it was the choice when the
-- person was asked, so that nobody's choice made since is changed or undone.
create or replace function public.assistant_update_offer(p_wedding_id uuid, p_offer_id uuid, p_offer jsonb, p_line_ids uuid[] default null, p_chosen boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_quote public.budget_quotes;
  v_before jsonb;
  v_after jsonb;
  v_given jsonb;
  v_name text;
  v_via text;
  v_activity uuid;
begin
  if api_gate.assistant_client_id() is null or auth.uid() is null or not coalesce(union_private.can_access_wedding(p_wedding_id), false) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_quote from public.budget_quotes q where q.id = p_offer_id and q.wedding_id = p_wedding_id for update;
  if not found then
    raise exception 'No such offer' using errcode = '22023';
  end if;
  if (v_quote.chosen_at is not null) is distinct from p_chosen then
    raise exception 'Someone just changed which offer is chosen: look again' using errcode = 'P0001';
  end if;

  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_given from jsonb_each(p_offer) e
    where e.key in ('name', 'note', 'is_flat') or (p_offer ? 'unit_price' and e.key in ('unit_price', 'price_excl_tax', 'tax_rate'));
  if v_given ? 'unit_price' then
    v_given := '{"price_excl_tax": null, "tax_rate": null}'::jsonb || v_given;
  end if;

  v_before := union_private.assistant_row('offer', p_offer_id);
  perform set_config('union.quiet', 'on', true);
  -- It writes every column: what is not given is what is there.
  perform public.save_budget_quote(p_wedding_id, to_jsonb(v_quote) || v_given,
    coalesce(p_line_ids, array(select ql.line_id from public.budget_quote_lines ql where ql.quote_id = p_offer_id)));
  perform set_config('union.quiet', '', true);
  v_after := union_private.assistant_row('offer', p_offer_id);
  if v_after is not distinct from v_before then
    return;
  end if;

  v_name := union_private.assistant_row_name('offer', v_after);
  v_via := union_private.assistant_name();
  v_activity := union_private.log_assistant(p_wedding_id, 'assistant_changed',
    jsonb_build_object('kind', 'offer', 'name', v_name, 'via', v_via), 'changed ' || coalesce(v_name, '') || ' with ' || v_via);
  insert into union_private.assistant_changes (activity_id, wedding_id, user_id, action, kind, row_id, before, after)
  values (v_activity, p_wedding_id, auth.uid(), 'changed', 'offer', p_offer_id, v_before, v_after);
end;
$$;

comment on function public.assistant_update_offer(uuid, uuid, jsonb, uuid[], boolean) is
  'For an organiser''s assistant only: corrects an offer, never chooses nor signs it. Can be undone for 30 days.';
revoke execute on function public.assistant_update_offer(uuid, uuid, jsonb, uuid[], boolean) from public, anon;
grant execute on function public.assistant_update_offer(uuid, uuid, jsonb, uuid[], boolean) to authenticated;

-- ---------- what can be undone ----------
drop function if exists public.assistant_changes(uuid);
create or replace function public.assistant_changes(p_wedding_id uuid)
returns table (activity_id uuid, batch text, action text, kind text, name text, via text, made_at timestamptz, was jsonb, became jsonb, row_id uuid)
language sql
stable
security definer
set search_path = ''
set timezone = 'UTC'
as $$
  select c.activity_id, c.batch, c.action, c.kind, l.action_data ->> 'name', l.action_data ->> 'via', c.made_at, d.was, d.became, c.row_id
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
          -- What an offer covers is only kept once it was corrected.
          elsif (case when v_last ? 'lines' then v_now else v_now - case when v_change.kind = 'offer' then 'lines' else '' end end) is distinct from v_last then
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
          -- The lines first: a choice given back is checked against them.
          if v_change.kind = 'offer' and v_change.after -> 'lines' is distinct from v_change.before -> 'lines' then
            insert into public.budget_quote_lines (quote_id, line_id, wedding_id, supply_status)
              select v_change.row_id, e.key::uuid, p_wedding_id, e.value from jsonb_each_text(v_change.before -> 'lines') e
              where not exists (select 1 from public.budget_quote_lines ql where ql.quote_id = v_change.row_id and ql.line_id = e.key::uuid);
            delete from public.budget_quote_lines ql where ql.quote_id = v_change.row_id and not (v_change.before -> 'lines') ? ql.line_id::text;
          end if;
          if v_columns is not null then
            execute format('update public.%1$I t set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) where t.id = $2', v_table, v_columns)
              using v_change.before, v_change.row_id;
          end if;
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
          reason := case when sqlerrm = 'budget_quote_signed' then 'signed' else 'changed_since' end;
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
