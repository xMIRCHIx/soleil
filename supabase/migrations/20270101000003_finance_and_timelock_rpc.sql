-- ============================================================================
-- SOLEIL — Atomic Finance & Time-Locked Future Letter RPCs
-- Migration 0003: Transactional partial payments + backend time-lock gating
-- ============================================================================

-- 1. Atomic partial payment collection (prevents double-counting & race conditions)
create or replace function public.record_payment_collection(
  p_receivable_id uuid,
  p_amount_paise bigint,
  p_tx_date date,
  p_account_id uuid default null,
  p_note text default ''
)
returns jsonb
language plpgsql
security invoker
as $$
declare
  v_rec public.receivables%rowtype;
  v_new_received bigint;
  v_new_status text;
  v_tx_id uuid;
begin
  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'Payment amount must be positive';
  end if;

  select * into v_rec
  from public.receivables
  where id = p_receivable_id and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Receivable not found';
  end if;

  if v_rec.status = 'cancelled' then
    raise exception 'Cannot collect payment on cancelled receivable';
  end if;

  v_new_received := v_rec.received_amount_paise + p_amount_paise;
  if v_rec.amount_tbd = false and v_new_received > v_rec.total_amount_paise then
    raise exception 'Collection exceeds remaining balance';
  end if;

  if v_rec.amount_tbd = false and v_new_received >= v_rec.total_amount_paise then
    v_new_status := 'paid';
  else
    v_new_status := 'partial';
  end if;

  update public.receivables
  set received_amount_paise = v_new_received,
      status = v_new_status,
      updated_at = now()
  where id = p_receivable_id;

  insert into public.transactions (
    user_id, tx_type, amount_paise, tx_date, earned_year,
    category, scope, account_id, client_id, receivable_id, description
  ) values (
    auth.uid(), 'income', p_amount_paise, p_tx_date, v_rec.earned_year,
    initcap(v_rec.source_type), 'business', p_account_id, v_rec.client_id, v_rec.id,
    coalesce(nullif(p_note, ''), 'Payment collected: ' || v_rec.label)
  )
  returning id into v_tx_id;

  return jsonb_build_object(
    'transaction_id', v_tx_id,
    'received_amount_paise', v_new_received,
    'status', v_new_status
  );
end;
$$;

-- 2. Backend-enforced time-lock reader for Future Letters
-- Prevents returning body/snapshot_start before open_at if is_locked = true.
-- Note: Database superusers/project owners always retain raw Postgres access;
-- this enforces application-level privacy for normal authenticated sessions.
create or replace function public.get_future_letter_safe(p_letter_id uuid)
returns jsonb
language plpgsql
security invoker
as $$
declare
  v_letter public.future_letters%rowtype;
  v_can_open boolean;
begin
  select * into v_letter
  from public.future_letters
  where id = p_letter_id and user_id = auth.uid();

  if not found then
    raise exception 'Letter not found';
  end if;

  v_can_open := (not v_letter.is_locked) or (now() >= v_letter.open_at);

  return jsonb_build_object(
    'id', v_letter.id,
    'title', v_letter.title,
    'written_date', v_letter.written_date,
    'open_at', v_letter.open_at,
    'is_locked', v_letter.is_locked,
    'can_open', v_can_open,
    'body', case when v_can_open then v_letter.body else null end,
    'snapshot_start', case when v_can_open then v_letter.snapshot_start else '{}'::jsonb end,
    'snapshot_end', v_letter.snapshot_end,
    'reminder_enabled', v_letter.reminder_enabled,
    'opened_at', v_letter.opened_at
  );
end;
$$;

-- 3. Restrict direct SELECT of locked letter body via column-safe view
create or replace view public.future_letters_meta as
select
  id,
  user_id,
  title,
  written_date,
  open_at,
  is_locked,
  reminder_enabled,
  opened_at,
  created_at,
  updated_at,
  (not is_locked or now() >= open_at) as can_open,
  case when (not is_locked or now() >= open_at) then body else null end as body,
  case when (not is_locked or now() >= open_at) then snapshot_start else '{}'::jsonb end as snapshot_start,
  snapshot_end
from public.future_letters
where user_id = auth.uid();
