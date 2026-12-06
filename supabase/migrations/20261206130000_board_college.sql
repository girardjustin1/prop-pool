-- Prop Pool: the board gets college basketball (NCAAB) and college football (NCAAF): game lines and alternates only
-- (no college player props: many states, Massachusetts among them, ban them). The board Edge Function reads college
-- main lines every 3 minutes rather than every minute, to stay inside the daily TheRundown cap.

alter table public.board drop constraint board_sport_check;
alter table public.board add constraint board_sport_check check (sport in ('NFL', 'NBA', 'NHL', 'NCAAB', 'NCAAF'));
