-- Prop Pool: the board gets the Premier League (TheRundown sport 11): match result with the draw, handicap, total goals,
-- double chance, and FanDuel's player bets (anytime goalscorer, assist, score or assist, first goalscorer, shots on target).

alter table public.board drop constraint board_sport_check;
alter table public.board add constraint board_sport_check check (sport in ('NFL', 'NBA', 'NHL', 'NCAAB', 'NCAAF', 'EPL'));
