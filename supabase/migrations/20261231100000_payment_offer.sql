-- ============================================================
-- A payment says which offer it is for
--
-- What changes:
--   * budget_payments.quote_id   the offer the payment is for, one of the same
--                                vendor's. Null: not said, or for several.
--
-- Why: a vendor can make many offers (a venue that also hires furniture). A
-- payment tied to the vendor alone does not say what it paid for, nor what is
-- left to pay on it.
--
-- The key holds the offer and its vendor together, so a payment cannot name
-- someone else's offer, nor another couple's (a vendor belongs to one wedding).
-- When an offer moves to another vendor its payments follow; when it is
-- deleted they stay, and only forget which offer it was.
--
-- Nothing is dropped or renamed. Access is unchanged: the wedding's team.
-- ============================================================

alter table public.budget_quotes
  add constraint budget_quotes_id_supplier_key unique (id, supplier_id);

alter table public.budget_payments
  add column quote_id uuid,
  add constraint budget_payments_offer_has_vendor check (quote_id is null or supplier_id is not null),
  add constraint budget_payments_quote_fkey
    foreign key (quote_id, supplier_id) references public.budget_quotes (id, supplier_id)
    on update cascade on delete set null (quote_id);
create index budget_payments_quote_idx on public.budget_payments (quote_id);
