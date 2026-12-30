-- ============================================================
-- Union v1 · Undoing where an assistant housed someone
--
-- What: undo_assistant_changes() compares the whole of where a guest sleeps
--   (place, room, bed, own bed) as soon as the assistant changed any of it.
--
-- Why: an assistant may now say where guests sleep (#284). It put someone in a
--   place, an organiser then chose their room and bed, and the undo only
--   looked at the place, which had not moved. Emptying it also emptied the room
--   and the bed (trigger guests_leave_bed): the organiser's choice was lost
--   without a word. It is now left as is, and said ("changed_since").
--
-- The rest of the function is that of 20270105100000, whose comments still
-- hold. Same signature, no table changes: main keeps working with it applied.
-- ============================================================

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
              or (v_change.kind = 'guest' and a.key = any (v_lodging) and exists (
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
