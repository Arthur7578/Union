-- The couple choose the order of the RSVP's answers (coming, not sure, not
-- coming) in the form's settings.
--
-- It is kept with the wording, in forms.rsvp_copy.answer_order: a list of
-- statuses, never a swap of labels, so a button always keeps its own meaning.
-- No list, or an incomplete one, reads as Union's order (coming, not sure, not
-- coming): packages/shared/src/rsvpAnswers.ts completes it.
--
-- Nothing changes in the tables. Both functions that send the wording to a
-- guest (their own link, the group link) now send the order with it. Each is
-- patched from its live definition, as 20261012165006 did; `create or replace`
-- keeps the grants.
do $migration$
declare
  fn  regprocedure;
  d   text;
  was text;
begin
  foreach fn in array array[
    'public.get_invitation(uuid)'::regprocedure,
    'public.get_wedding_page_by_join_code(text)'::regprocedure
  ] loop
    d := pg_get_functiondef(fn);
    continue when position('answer_order' in d) > 0;
    was := d;
    d := regexp_replace(
      d,
      $a$('label_attending',\s*nullif\(f\.rsvp_copy -> 'label_attending', 'null'::jsonb\),)$a$,
      $a$\1
        'answer_order', nullif(f.rsvp_copy -> 'answer_order', 'null'::jsonb),$a$
    );
    if d = was then
      raise exception '% no longer has the expected rsvp_form block; patch this migration', fn;
    end if;
    execute d;
  end loop;
end
$migration$;
