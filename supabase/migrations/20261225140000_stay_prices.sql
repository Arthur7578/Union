-- What a place to stay costs, and whether guests see it.
--
--   * room_blocks.guest_price             euros per person per night. 0 is
--                                         free, null is not known yet.
--   * room_blocks.guest_price_visibility  'hidden' (the default: a price never
--                                         reaches guests by accident),
--                                         'average' (only through the average
--                                         of the places so marked) or 'shown'.
--   * get_guest_page                      a place's price only when 'shown';
--                                         for the 'average' places, only that
--                                         they count, and the average itself.
--
-- The average is worked out here, never by the browser, and only from two
-- paid places or more: with one, it would be that place's price. A hidden
-- price never leaves the server, neither as such nor through the average.
--
-- Access is unchanged: the columns fall under room_blocks' existing policies,
-- and get_guest_page keeps its token check and its grants.

alter table public.room_blocks
  add column if not exists guest_price numeric(10, 2),
  add column if not exists guest_price_visibility text not null default 'hidden';
alter table public.room_blocks drop constraint if exists room_blocks_guest_price_valid;
alter table public.room_blocks drop constraint if exists room_blocks_guest_price_visibility_valid;
alter table public.room_blocks
  add constraint room_blocks_guest_price_valid check (guest_price >= 0),
  add constraint room_blocks_guest_price_visibility_valid
    check (guest_price_visibility in ('hidden', 'average', 'shown'));

comment on column public.room_blocks.guest_price is
  'Euros per person per night. 0: free. Null: not known.';
comment on column public.room_blocks.guest_price_visibility is
  'What guests see of guest_price: hidden, average (through the average of these places only) or shown.';

do $migration$
declare
  d text := pg_get_functiondef('public.get_guest_page(uuid)'::regprocedure);
  o text;
begin
  o := d;
  d := replace(d, '''stays_intro'', p.stays_intro,',
    $new$'stays_intro', p.stays_intro,
        'stays_average', (
          select case when count(*) >= 2 then round(avg(r.guest_price)) end
            from public.room_blocks r
           where r.wedding_id = p.wedding_id
             and r.guest_price_visibility = 'average'
             and r.guest_price > 0
        ),$new$);
  if d = o then
    raise exception 'get_guest_page no longer has the expected intro line; patch this migration';
  end if;

  o := d;
  d := replace(d,
    'jsonb_build_object(''guest_name'', b.guest_name, ''guest_text'', b.guest_text)',
    $new$jsonb_build_object(
            'guest_name', b.guest_name,
            'guest_text', b.guest_text,
            'price', case when b.guest_price_visibility = 'shown' then b.guest_price end,
            'averaged', case when b.guest_price_visibility = 'average' and b.guest_price > 0 then true end
          )$new$);
  if d = o then
    raise exception 'get_guest_page no longer has the expected stays block; patch this migration';
  end if;

  execute d;
end
$migration$;
