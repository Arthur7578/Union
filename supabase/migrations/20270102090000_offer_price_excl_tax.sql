-- ============================================================
-- Budget: a price typed excluding tax (#172)
--
-- What changes:
--   * budget_quotes.price_excl_tax   the price as the vendor quotes it, without
--                                    tax; null: the price was typed tax
--                                    included, the usual case.
--   * budget_quotes.tax_rate         the rate it was typed with, in percent.
--                                    Both are there or neither is, and never on
--                                    a home-made offer.
--   * _budget_quote_guard()          holds them too once an offer is signed.
--   * save_budget_quote()            reads both, optional: a page loaded before
--                                    this leaves them, unless it changes the
--                                    price, which it types tax included.
--
-- Why: some vendors quote without tax. unit_price stays tax included, so what
-- reads it does not change meaning; what was typed is kept beside it, to be
-- found again and never converted twice. A constraint keeps the two in step.
--
-- Nothing main uses is dropped or renamed.
--
-- Access: unchanged, the wedding's team, through the policies already on the
-- table. Nothing for signed-out visitors.
-- ============================================================

alter table public.budget_quotes
  add column price_excl_tax numeric(10, 2) check (price_excl_tax >= 0),
  add column tax_rate numeric(5, 2) check (tax_rate between 0 and 100),
  add constraint budget_quotes_excl_tax_whole check ((price_excl_tax is null) = (tax_rate is null)),
  add constraint budget_quotes_excl_tax_in_step check (
    price_excl_tax is null or unit_price is not distinct from round(price_excl_tax * (100 + tax_rate) / 100, 2)
  ),
  add constraint budget_quotes_home_no_tax check (not home_made or price_excl_tax is null);

create or replace function public._budget_quote_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.signed_at is not null and exists (select 1 from public.weddings w where w.id = old.wedding_id) then
      raise exception 'budget_quote_signed' using errcode = '23514';
    end if;
    return old;
  end if;
  if old.signed_at is not null and new.signed_at is not null
    and (new.unit_price, new.price_excl_tax, new.tax_rate, new.is_flat, new.supplier_id, new.chosen_at)
      is distinct from (old.unit_price, old.price_excl_tax, old.tax_rate, old.is_flat, old.supplier_id, old.chosen_at) then
    raise exception 'budget_quote_signed' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Same function, with the price excluding tax.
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
    (id, wedding_id, supplier_id, name, unit_price, is_flat, to_confirm, note, included, options, home_made, made_by, progress, sourcing,
     price_excl_tax, tax_rate)
  values (
    v_id, p_wedding_id, (p_quote ->> 'supplier_id')::uuid, p_quote ->> 'name', v_price,
    coalesce((p_quote ->> 'is_flat')::boolean, true) or cardinality(p_line_ids) > 1,
    coalesce((p_quote ->> 'to_confirm')::boolean, false), p_quote ->> 'note',
    array(select jsonb_array_elements_text(coalesce(p_quote -> 'included', '[]'))),
    array(select jsonb_array_elements_text(coalesce(p_quote -> 'options', '[]'))),
    coalesce((p_quote ->> 'home_made')::boolean, false), p_quote ->> 'made_by', coalesce(p_quote ->> 'progress', 'todo'),
    p_quote ->> 'sourcing', (p_quote ->> 'price_excl_tax')::numeric, (p_quote ->> 'tax_rate')::numeric
  )
  on conflict (id) do update set
    supplier_id = excluded.supplier_id, name = excluded.name, unit_price = excluded.unit_price,
    is_flat = excluded.is_flat, to_confirm = excluded.to_confirm, note = excluded.note,
    included = excluded.included, options = excluded.options,
    home_made = excluded.home_made, made_by = excluded.made_by, progress = excluded.progress,
    sourcing = case when p_quote ? 'sourcing' then excluded.sourcing else q.sourcing end,
    price_excl_tax = case
      when p_quote ? 'price_excl_tax' then excluded.price_excl_tax
      when excluded.unit_price is not distinct from q.unit_price then q.price_excl_tax end,
    tax_rate = case
      when p_quote ? 'price_excl_tax' then excluded.tax_rate
      when excluded.unit_price is not distinct from q.unit_price then q.tax_rate end,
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

revoke execute on function public._budget_quote_guard(), public.save_budget_quote(uuid, jsonb, uuid[]) from public, anon;
grant execute on function public.save_budget_quote(uuid, jsonb, uuid[]) to authenticated;
