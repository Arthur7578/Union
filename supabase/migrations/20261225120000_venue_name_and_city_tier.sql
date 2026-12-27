-- What guests see of the venue: a tier between "city" and "full address".
--
-- 'venue' names the venue and its town (city, postal code, country) and
-- withholds the street. Until now naming the venue meant giving the street
-- too, so a couple who wanted "Domaine de la Pommé, Trets" on their page had
-- to publish the exact address. No wedding changes tier here: it is the
-- couple's choice, in Guests > Invitation.
--
-- The new value is only ever compared as text below: Postgres refuses to use
-- an enum value in the transaction that adds it, and the migrations of a
-- branch are applied in one transaction.

alter type public.address_visibility add value if not exists 'venue' before 'full';

alter table public.weddings
  drop constraint if exists weddings_address_visibility_required_fields_check;

alter table public.weddings
  add constraint weddings_address_visibility_required_fields_check
  check (
    address_visibility::text = 'hidden'
    or (
      address_visibility::text = 'area'
      and nullif(btrim(address_area), '') is not null
      and nullif(btrim(address_country), '') is not null
    )
    or (
      address_visibility::text = 'partial'
      and nullif(btrim(address_postal_code), '') is not null
      and nullif(btrim(address_city), '') is not null
    )
    or (
      address_visibility::text = 'venue'
      and nullif(btrim(venue_name), '') is not null
      and nullif(btrim(address_postal_code), '') is not null
      and nullif(btrim(address_city), '') is not null
    )
    or (
      address_visibility::text = 'full'
      and nullif(btrim(venue_name), '') is not null
      and nullif(btrim(address_line), '') is not null
      and nullif(btrim(address_postal_code), '') is not null
      and nullif(btrim(address_city), '') is not null
    )
  );

-- ---------- the tiers, stated once ----------
create or replace function public._wedding_address(w public.weddings)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when w.address_visibility::text = 'full' then jsonb_build_object(
      'line',         w.address_line,
      'postal_code',  w.address_postal_code,
      'city',         w.address_city,
      'area',         null,
      'country',      w.address_country
    )
    when w.address_visibility::text in ('partial', 'venue') then jsonb_build_object(
      'line',         null,
      'postal_code',  w.address_postal_code,
      'city',         w.address_city,
      'area',         null,
      'country',      w.address_country
    )
    when w.address_visibility::text = 'area' then jsonb_build_object(
      'line',         null,
      'postal_code',  null,
      'city',         null,
      'area',         w.address_area,
      'country',      w.address_country
    )
    else null
  end;
$$;

create or replace function public._wedding_venue_name(w public.weddings)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when w.address_visibility::text in ('venue', 'full') then w.venue_name else null end;
$$;

revoke all on function public._wedding_address(public.weddings) from public, anon, authenticated;
revoke all on function public._wedding_venue_name(public.weddings) from public, anon, authenticated;

-- ---------- get_invitation: read them instead of its own copy ----------
-- Patched in place from its live definition, as 20261004120000 did, so
-- nothing else in it is restated here. `create or replace` keeps its grants.
do $migration$
declare
  d text := pg_get_functiondef('public.get_invitation(uuid)'::regprocedure);
  v_from int;
  v_len  int;
begin
  v_from := position('v_address := case v_wedding.address_visibility' in d);
  v_len  := position('end;' in substr(d, v_from));
  if v_from = 0 or v_len = 0 then
    raise exception 'get_invitation no longer has the expected address block; patch this migration';
  end if;
  d := overlay(d placing 'v_address := public._wedding_address(v_wedding);' from v_from for v_len + 3);

  v_from := position('''venue_name'',' in d);
  v_len  := position('''address_visibility'',' in substr(d, v_from));
  if v_from = 0 or v_len = 0 or v_len > 400 then
    raise exception 'get_invitation no longer has the expected venue block; patch this migration';
  end if;
  d := overlay(d placing E'''venue_name'',         public._wedding_venue_name(v_wedding),\n      ' from v_from for v_len - 1);

  execute d;
end
$migration$;
