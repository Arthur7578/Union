-- ============================================================
-- Union v1 · An assistant knows who it acts for; the activity says what changed
--
-- What:
--   * assistant_weddings also says who the signed-in person is on each
--     wedding: their name, owner or co-organiser, and which of the couple they
--     are. Null when Union does not know: it never guesses.
--   * a line of activity about something an assistant changed keeps which
--     fields changed (their names, not their values), where someone slept
--     before and after, and a reply before and after.
--   * assistant_changes says which changes cannot be undone as things stand
--     (blocked), by the very rule undo_assistant_changes follows, now in one
--     place (union_private.assistant_blocked).
--
-- Why: trying the assistant for real (2026-12-31, #284). Asked to house "me",
--   it guessed; "changed the guest Anne" did not say what; and a change that
--   someone had overwritten was still offered.
--
-- Values stay out of the activity on purpose: what assistants replaced is
-- deleted after 30 days, the activity is not. Lines written before this
-- migration keep their shorter wording.
--
-- Two functions are dropped and made again in this one transaction, since a
-- function's columns cannot change otherwise. What main reads of them is still
-- there under the same names: main keeps working with it applied.
-- ============================================================

-- ---------- who the person is ----------
drop function public.assistant_weddings();
create function public.assistant_weddings()
returns table (
  id uuid,
  partner_one text,
  partner_two text,
  first_day date,
  last_day date,
  venue_name text,
  city text,
  default_locale text,
  guest_count_target integer,
  allow_rsvp_maybe boolean,
  my_name text,
  my_role text,
  my_partner smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.partner_one, w.partner_two, public.first_day(w), public.last_day(w),
         w.venue_name, w.address_city, w.default_locale, w.guest_count_target, w.allow_rsvp_maybe,
         -- One of the couple is called as on the wedding, as in the app (nameOnWedding).
         coalesce(
           nullif(trim(case me.partner when 1 then w.partner_one when 2 then w.partner_two end), ''),
           (select nullif(trim(p.full_name), '') from public.profiles p where p.id = auth.uid())),
         case when w.owner_id = auth.uid() then 'owner' else 'co_organiser' end,
         me.partner
  from public.weddings w
  cross join lateral (
    select (case
      when w.owner_id = auth.uid() then w.owner_partner
      when exists (
        select 1 from public.wedding_collaborators c
        where c.id = w.partner_collaborator_id and c.wedding_id = w.id
          and (c.user_id = auth.uid() or lower(c.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      ) then 3 - w.owner_partner
    end)::smallint as partner
  ) me
  where w.id in (
      select o.id from public.weddings o where o.owner_id = auth.uid()
      union
      select c.wedding_id from public.wedding_collaborators c
      where c.user_id = auth.uid() or lower(c.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
    and union_private.can_access_wedding(w.id)
  order by w.created_at, w.id;
$$;
revoke execute on function public.assistant_weddings() from public, anon;
grant execute on function public.assistant_weddings() to authenticated;

-- ---------- what changed, for the activity ----------
-- Where a guest or one of the couple sleeps, by name. A bed has a number when
-- its room has several alike, counted as the Stays page does (bedNumbers).
create function union_private.lodging_words(p_row jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'own', case when (p_row ->> 'own_lodging')::boolean then true end,
    'place', (select b.name from public.room_blocks b where b.id = (p_row ->> 'room_block_id')::uuid),
    'room', (select r.name from public.stay_rooms r where r.id = (p_row ->> 'stay_room_id')::uuid),
    'bed', bed.kind, 'bed_number', case when bed.alike > 1 then bed.n end))
  from (select 1) one
  left join lateral (
    select x.kind, x.n, x.alike from (
      select b.id, b.kind, row_number() over (partition by b.kind order by b.sort_order, b.created_at) as n, count(*) over (partition by b.kind) as alike
      from public.stay_beds b
      where b.room_id = (p_row ->> 'stay_room_id')::uuid
    ) x where x.id = (p_row ->> 'stay_bed_id')::uuid
  ) bed on true;
$$;

create function union_private.assistant_detail(p_kind text, p_before jsonb, p_after jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with changed as (
    select a.key from jsonb_each(p_after) a
    where a.value is distinct from p_before -> a.key and (p_before is not null or a.key in ('status', 'dietary_notes'))
  ), lodging as (
    select p_kind in ('guest', 'couple_stay') and exists (
      select 1 from changed where key in ('room_block_id', 'stay_room_id', 'stay_bed_id', 'own_lodging')) as moved
  )
  select jsonb_build_object('fields', (select coalesce(jsonb_agg(key order by key), '[]'::jsonb) from changed))
    || case when moved then jsonb_build_object('from', union_private.lodging_words(p_before), 'to', union_private.lodging_words(p_after)) else '{}'::jsonb end
    || case when p_kind = 'reply' and exists (select 1 from changed where key = 'status')
         then jsonb_build_object('reply_from', coalesce(p_before ->> 'status', 'pending'), 'reply_to', p_after ->> 'status') else '{}'::jsonb end
  from lodging;
$$;

-- On the change itself, so that every way of making one is covered: the
-- logging trigger and assistant_update_offer.
create function union_private.tell_assistant_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.activity_log l
     set action_data = l.action_data || union_private.assistant_detail(new.kind, new.before, new.after)
   where l.id = new.activity_id;
  return null;
end;
$$;
create trigger assistant_changes_tell after insert on union_private.assistant_changes
  for each row when (new.action = 'changed') execute function union_private.tell_assistant_change();

-- ---------- what can no longer be undone ----------
-- Null: it can. For what was added or changed; a removal is only known by trying.
create function union_private.assistant_blocked(p_change union_private.assistant_changes, p_now jsonb)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_last jsonb;
  v_built text[];
  v_lodging constant text[] := array['room_block_id', 'stay_room_id', 'stay_bed_id', 'own_lodging'];
begin
  if p_now is null then
    return 'gone';
  end if;
  if p_change.action = 'added' or p_change.before is null then
    v_built := union_private.assistant_built_on(p_change.kind, p_change.row_id);
    if cardinality(v_built) > 0 then
      return v_built[1];
    end if;
    -- As the assistant last left it, or someone has worked on it since.
    select c.after into v_last from union_private.assistant_changes c
      where c.row_id = p_change.row_id and c.kind = p_change.kind and c.undone_at is null and c.after is not null order by c.seq desc limit 1;
    -- What an offer covers is only kept once it was corrected.
    if (case when v_last ? 'lines' then p_now else p_now - case when p_change.kind = 'offer' then 'lines' else '' end end) is distinct from v_last then
      return 'changed_since';
    end if;
    return null;
  end if;
  if exists (
    select 1 from jsonb_each(p_change.after) a
    where a.value is distinct from p_now -> a.key
      and (a.value is distinct from p_change.before -> a.key
        -- Where someone sleeps is one fact in four columns: putting the place
        -- back would empty a room and a bed chosen since.
        or (p_change.kind in ('guest', 'couple_stay') and a.key = any (v_lodging) and exists (
          select 1 from unnest(v_lodging) k where p_change.after -> k is distinct from p_change.before -> k)))
  ) then
    return 'changed_since';
  end if;
  return null;
end;
$$;

revoke all on function union_private.lodging_words(jsonb) from public, anon, authenticated;
revoke all on function union_private.assistant_detail(text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function union_private.tell_assistant_change() from public, anon, authenticated;
revoke all on function union_private.assistant_blocked(union_private.assistant_changes, jsonb) from public, anon, authenticated;

drop function public.assistant_changes(uuid);
create function public.assistant_changes(p_wedding_id uuid)
returns table (activity_id uuid, batch text, action text, kind text, name text, via text, made_at timestamptz, was jsonb, became jsonb, row_id uuid, blocked text)
language sql
stable
security definer
set search_path = ''
set timezone = 'UTC'
as $$
  select c.activity_id, c.batch, c.action, c.kind, l.action_data ->> 'name', l.action_data ->> 'via', c.made_at, d.was, d.became, c.row_id,
    case when c.action <> 'removed' then union_private.assistant_blocked(c, union_private.assistant_row(c.kind, c.row_id)) end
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

-- As in 20270107100000, whose comments still hold, with its rule now above.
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
  v_columns text;
  v_item jsonb;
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

        elsif union_private.assistant_blocked(v_change, v_now) is not null then
          reason := union_private.assistant_blocked(v_change, v_now);

        elsif v_change.action = 'added' or v_change.before is null then
          execute format('delete from public.%I t where t.id = $1', v_table) using v_change.row_id;
          if v_change.supplier_id is not null then
            delete from public.budget_suppliers s where s.id = v_change.supplier_id
              and (s.delivery_fee, s.place, s.website, s.note) is not distinct from (null::numeric, null::text, null::text, null::text)
              and not exists (select 1 from public.budget_quotes q where q.supplier_id = s.id)
              and not exists (select 1 from public.budget_payments p where p.supplier_id = s.id)
              and not exists (select 1 from public.budget_supplier_contacts k where k.supplier_id = s.id)
              and not exists (select 1 from public.guest_page_moments m where m.supplier_id = s.id);
          end if;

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
