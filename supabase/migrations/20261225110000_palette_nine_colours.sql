-- The dress code's palette goes from six colours to nine.
--
-- The Carton look paints the palette as one row of brush dabs, and the
-- artwork it comes from has nine: ivory, sand, sage, olive, lavender, lilac,
-- powder pink, terracotta, brown. Every palette saved so far stays valid.
--
-- Only the limit changes. `create or replace` keeps the grants set in
-- 20261103120000 (authenticated yes, public and anon no) and the check
-- constraint guest_pages_palette_valid, which calls this function.

create or replace function public._palette_valid(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'array'
     and jsonb_array_length(p) <= 9
     and not exists (
       select 1
       from jsonb_array_elements(p) as s
       where jsonb_typeof(s) <> 'object'
          or coalesce(s ->> 'color', '') !~ '^#[0-9A-Fa-f]{6}$'
          or not public._localized_text_valid(s -> 'name')
          or exists (
            select 1 from jsonb_object_keys(s) as k
            where k not in ('color', 'name')
          )
     );
$$;

comment on function public._palette_valid(jsonb) is
  'True when a palette is an array of at most 9 {color: "#RRGGBB", name?: locale map} objects.';

revoke execute on function public._palette_valid(jsonb) from public, anon;
grant execute on function public._palette_valid(jsonb) to authenticated;
