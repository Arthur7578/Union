-- ============================================================
-- Budget: rent or buy, who handles it, ordered and received (#172)
--
-- What changes:
--   * budget_quotes.sourcing             'rent' or 'buy'; null: not said, or it
--                                        means nothing (a DJ). On the offer: the
--                                        same thing can be rented here and
--                                        bought there. Never on a home-made one.
--   * budget_lines.handled_by            who handles it, a name as typed, useful
--                                        before anything is chosen.
--   * budget_quote_lines.supply_status   'todo', 'ordered', 'received' or
--                                        'returned' (a rented thing gone back).
--                                        On the line within its offer: a package
--                                        can arrive in several goes, and choosing
--                                        another offer starts afresh.
--   * _budget_quote_lines_guard()        lets that status change on a signed
--                                        offer; what is signed stays held.
--   * save_budget_quote()                reads `sourcing`, optional: a page
--                                        loaded before this leaves it as it is.
--
-- Why: following the decor from "how do we get it" to "it is here". Received is
-- a fact of its own, never worked out from what is paid or signed, nor the
-- other way round.
--
-- Nothing main uses is dropped or renamed.
--
-- Access: unchanged, the wedding's team, through the policies already on these
-- tables. Nothing for signed-out visitors.
-- ============================================================

alter table public.budget_quotes
  add column sourcing text check (sourcing in ('rent', 'buy')),
  add constraint budget_quotes_home_no_sourcing check (not home_made or sourcing is null);

alter table public.budget_lines
  add column handled_by text check (char_length(btrim(handled_by)) between 1 and 80);

alter table public.budget_quote_lines
  add column supply_status text not null default 'todo'
    check (supply_status in ('todo', 'ordered', 'received', 'returned'));

create or replace function public._budget_quote_lines_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Following what was ordered changes nothing to what was signed.
  if tg_op = 'UPDATE' and (new.quote_id, new.line_id, new.wedding_id) is not distinct from (old.quote_id, old.line_id, old.wedding_id) then
    return new;
  end if;
  if exists (
    select 1 from public.budget_quotes q
      join public.weddings w on w.id = q.wedding_id
      where q.id = case when tg_op = 'DELETE' then old.quote_id else new.quote_id end and q.signed_at is not null
  ) then
    raise exception 'budget_quote_signed' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

-- Same function, with rent or buy.
create or replace function public.save_budget_quote(p_wedding_id uuid, p_quote jsonb, p_line_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := (p_quote ->> 'id')::uuid;
  v_price numeric := (p_quote ->> 'unit_price')::numeric;
  v_same boolean;
begin
  if coalesce(cardinality(p_line_ids), 0) = 0 or array_position(p_line_ids, null) is not null then
    raise exception 'budget_quote_without_line' using errcode = '23514';
  end if;
  v_same := (select array_agg(ql.line_id order by ql.line_id) from public.budget_quote_lines ql where ql.quote_id = v_id)
    is not distinct from (select array_agg(distinct x order by x) from unnest(p_line_ids) x);

  insert into public.budget_quotes as q
    (id, wedding_id, supplier_id, name, unit_price, is_flat, to_confirm, note, included, options, home_made, made_by, progress, sourcing)
  values (
    v_id, p_wedding_id, (p_quote ->> 'supplier_id')::uuid, p_quote ->> 'name', v_price,
    coalesce((p_quote ->> 'is_flat')::boolean, true) or cardinality(p_line_ids) > 1,
    coalesce((p_quote ->> 'to_confirm')::boolean, false), p_quote ->> 'note',
    array(select jsonb_array_elements_text(coalesce(p_quote -> 'included', '[]'))),
    array(select jsonb_array_elements_text(coalesce(p_quote -> 'options', '[]'))),
    coalesce((p_quote ->> 'home_made')::boolean, false), p_quote ->> 'made_by', coalesce(p_quote ->> 'progress', 'todo'),
    p_quote ->> 'sourcing'
  )
  on conflict (id) do update set
    supplier_id = excluded.supplier_id, name = excluded.name, unit_price = excluded.unit_price,
    is_flat = excluded.is_flat, to_confirm = excluded.to_confirm, note = excluded.note,
    included = excluded.included, options = excluded.options,
    home_made = excluded.home_made, made_by = excluded.made_by, progress = excluded.progress,
    sourcing = case when p_quote ? 'sourcing' then excluded.sourcing else q.sourcing end,
    chosen_at = case when q.signed_at is not null or (v_same and excluded.unit_price is not null) then q.chosen_at end
  where q.wedding_id = p_wedding_id;
  if not found then
    raise exception 'budget_quote_elsewhere' using errcode = '42501';
  end if;

  if not v_same then
    insert into public.budget_quote_lines (quote_id, line_id, wedding_id)
      select distinct v_id, x, p_wedding_id from unnest(p_line_ids) x
        where not exists (select 1 from public.budget_quote_lines ql where ql.quote_id = v_id and ql.line_id = x);
    delete from public.budget_quote_lines ql where ql.quote_id = v_id and ql.line_id <> all (p_line_ids);
  end if;
end;
$$;

revoke execute on function public._budget_quote_lines_guard(), public.save_budget_quote(uuid, jsonb, uuid[]) from public, anon;
grant execute on function public.save_budget_quote(uuid, jsonb, uuid[]) to authenticated;
