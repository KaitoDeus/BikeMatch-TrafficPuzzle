-- Bike Match: Traffic Puzzle — Migration 006
-- Allow authenticated players to update their own Daily Challenge score so replays
-- can record a personal-best (fewer moves / faster duration).

drop policy if exists "Users update own daily challenge score" on public.daily_challenge_scores;
create policy "Users update own daily challenge score" on public.daily_challenge_scores
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
