-- ============================================================
-- Union v1 · An assistant says which room and bed, and where the couple sleep
--
-- What:
--   * couple_stays.id: a row now has an id, which follows the person. When the
--     partners' names are exchanged, each keeps their bed (20261230110000) and
--     now their id too.
--   * assistant_set_stay: one destination (a place, maybe a room, maybe a bed;
--     their own bed; or to house) for guests and the couple alike, all or
--     nothing. Union's server decides who moves; row-level security still
--     applies, as the function runs as the caller.
--   * what it changes for one of the couple is logged and can be undone like
--     the rest, under the new kind 'couple_stay'.
--
-- Why: an assistant could only name the place of a guest (#284). The couple
--   sleep in another table, so moving them along with guests took two requests,
--   and the second could fail alone. The log and the undo find a row by its
--   id: by partner number, an undo made after the names were exchanged would
--   have moved the wrong one of the two.
--
-- Writing to couple_stays directly, and to places, rooms and beds, stays closed
-- to assistants. The functions rewritten here are those of 20270105100000 and
-- 20270106100000, whose comments still hold.
-- Additive only: main keeps working with it applied.
-- ============================================================

-- ---------- an id that follows the person ----------
alter table public.couple_stays
  add column id uuid not null default gen_random_uuid();
alter table public.couple_stays
  add constraint couple_stays_id_key unique (id);

create or replace function public._couple_stays_follow_names()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_rows public.couple_stays[];
begin
  -- Out, then back in: one row per partner holds throughout.
  select array_agg(c) into v_rows from public.couple_stays c where c.wedding_id = new.id;
  delete from public.couple_stays c where c.wedding_id = new.id;
  insert into public.couple_stays (id, wedding_id, partner, room_block_id, stay_room_id, stay_bed_id, own_lodging)
  select r.id, r.wedding_id, 3 - r.partner, r.room_block_id, r.stay_room_id, r.stay_bed_id, r.own_lodging
    from unnest(v_rows) r;
  return null;
end;
$$;
revoke execute on function public._couple_stays_follow_names() from public, anon, authenticated;

-- ---------- the trace ----------
alter table union_private.assistant_changes
  drop constraint if exists assistant_changes_kind_check;
alter table union_private.assistant_changes
  add constraint assistant_changes_kind_check check (kind in ('task', 'guest', 'reply', 'budget_line', 'moment', 'offer', 'vendor', 'couple_stay'));

create or replace function union_private.assistant_table(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'task' then 'tasks' when 'guest' then 'guests' when 'reply' then 'rsvps'
    when 'budget_line' then 'budget_lines' when 'moment' then 'guest_page_moments' when 'offer' then 'budget_quotes'
    when 'vendor' then 'budget_suppliers' when 'couple_stay' then 'couple_stays' end;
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
    when 'couple_stay' then (select case p_row ->> 'partner' when '1' then w.partner_one else w.partner_two end
                             from public.weddings w where w.id = (p_row ->> 'wedding_id')::uuid)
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

-- Updates only: the function below first makes sure the row is there, so that
-- undoing gives back "to house" instead of deleting a row.
create trigger couple_stays_log_assistant after update on public.couple_stays
  for each row execute function union_private.log_assistant_change('couple_stay');

-- ---------- one destination, for guests and the couple ----------
create function public.assistant_set_stay(
  p_wedding_id uuid,
  p_guest_ids uuid[],
  p_partners smallint[],
  p_place_id uuid default null,
  p_room_id uuid default null,
  p_bed_id uuid default null,
  p_own_lodging boolean default false
)
-- The guests stored: one deleted in the meantime is not among them.
returns setof uuid
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(union_private.can_access_wedding(p_wedding_id), false) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  -- guests.room_block_id would take the place of any wedding. The room and the
  -- bed are held to their place by the foreign keys.
  if p_place_id is not null and not exists (
    select 1 from public.room_blocks b where b.id = p_place_id and b.wedding_id = p_wedding_id
  ) then
    raise exception 'stay_gone' using errcode = '23503';
  end if;

  insert into public.couple_stays (wedding_id, partner)
    select p_wedding_id, p from unnest(p_partners) p
    on conflict (wedding_id, partner) do nothing;
  update public.couple_stays c
     set room_block_id = p_place_id, stay_room_id = p_room_id, stay_bed_id = p_bed_id, own_lodging = p_own_lodging
   where c.wedding_id = p_wedding_id and c.partner = any (p_partners);

  return query
    update public.guests g
       set room_block_id = p_place_id, stay_room_id = p_room_id, stay_bed_id = p_bed_id, own_lodging = p_own_lodging
     where g.wedding_id = p_wedding_id and g.id = any (p_guest_ids)
    returning g.id;
end;
$$;
comment on function public.assistant_set_stay(uuid, uuid[], smallint[], uuid, uuid, uuid, boolean) is
  'Where guests and the couple sleep, one destination for all of them, all or nothing.';
revoke execute on function public.assistant_set_stay(uuid, uuid[], smallint[], uuid, uuid, uuid, boolean) from public, anon;
grant execute on function public.assistant_set_stay(uuid, uuid[], smallint[], uuid, uuid, uuid, boolean) to authenticated;

-- ---------- what is let through: as before, plus the function above ----------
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
    'rpc/assistant_weddings', 'rpc/assistant_remove', 'rpc/assistant_add_offer', 'rpc/assistant_update_offer', 'rpc/assistant_set_stay', 'rpc/assistant_changes', 'rpc/undo_assistant_changes',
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

-- ---------- undoing: where one of the couple sleeps is one fact too ----------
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
  v_lodging constant text[] := array['room_block_id', 'stay_room_id', 'stay_bed_id', 'own_lodging'];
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
          where a.value is distinct from v_now -> a.key
            and (a.value is distinct from v_change.before -> a.key
              -- Where someone sleeps is one fact in four columns: putting the
              -- place back would empty a room and a bed chosen since.
              or (v_change.kind in ('guest', 'couple_stay') and a.key = any (v_lodging) and exists (
                select 1 from unnest(v_lodging) k where v_change.after -> k is distinct from v_change.before -> k)))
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
revoke execute on function public.undo_assistant_changes(uuid, uuid[]) from public, anon;
grant execute on function public.undo_assistant_changes(uuid, uuid[]) to authenticated;
