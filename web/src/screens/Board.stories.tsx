import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { AddPickSheet, BoardScreen, GameScreen, SearchSheet } from './BoardScreens';
import { CARDS, personById } from '../fixtures/pools';
import { GAMES, gameById } from '../fixtures/games';
import { AFTER_LOCK, ctx, pickedOf, phone } from './storyKit';

/** Board (FanDuel's league page), FanDuel's search sheet, a game's markets, and Add a pick. */
const meta: Meta = { title: 'Screens/Find a pick', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

const tab = { onNav: fn(), onInbox: fn(), onSwitchPool: fn(), unread: 2, personOf: personById };
const board = <BoardScreen {...ctx} {...tab} games={GAMES} />;

export const Board: S = { name: 'Board · games', render: () => <BoardScreen {...ctx} {...tab} games={GAMES} onPick={fn()} onOpenGame={fn()} onSearch={fn()} /> };
export const BoardNBA: S = { name: 'Board · NBA', render: () => <BoardScreen {...ctx} {...tab} games={GAMES} sport="NBA" onSport={fn()} /> };
export const BoardProps: S = { name: 'Board · player props', render: () => <BoardScreen {...ctx} {...tab} games={GAMES} view="props" /> };
export const BoardScorers: S = { name: 'Board · TDs & goals', render: () => <BoardScreen {...ctx} {...tab} games={GAMES} view="scorers" /> };
export const SearchStart: S = { name: 'Search · empty (recent + popular)', render: () => <>{board}<SearchSheet {...ctx} open games={GAMES} onClose={fn()} /></> };
export const SearchSuggest: S = { name: 'Search · suggestions for “jo”', render: () => <>{board}<SearchSheet {...ctx} open games={GAMES} query="jo" committed={false} onClose={fn()} /></> };
export const SearchSuggestMarkets: S = { name: 'Search · suggestions for “luka p”', render: () => <>{board}<SearchSheet {...ctx} open games={GAMES} query="luka p" committed={false} onClose={fn()} /></> };
export const SearchMilestone: S = { name: 'Search · “luka 30+ pts” (rung highlighted)', render: () => <>{board}<SearchSheet {...ctx} card={CARDS.empty} open games={GAMES} query="luka 30+ pts" committed onClose={fn()} onPick={fn()} /></> };
export const SearchTypo: S = { name: 'Search · “jokick” (typo fixed)', render: () => <>{board}<SearchSheet {...ctx} card={CARDS.empty} open games={GAMES} query="jokick" committed onClose={fn()} onPick={fn()} /></> };
export const SearchNickname: S = { name: 'Search · “wemby boards”', render: () => <>{board}<SearchSheet {...ctx} card={CARDS.empty} open games={GAMES} query="wemby boards" committed onClose={fn()} onPick={fn()} /></> };
export const SearchOverLine: S = { name: 'Search · “mahomes over 250 pass yds”', render: () => <>{board}<SearchSheet {...ctx} open games={GAMES} query="mahomes over 250 pass yds" committed onClose={fn()} onPick={fn()} /></> };
export const SearchTeamMl: S = { name: 'Search · “chiefs ml” (game on card)', render: () => <>{board}<SearchSheet {...ctx} open games={GAMES} query="chiefs ml" committed onClose={fn()} /></> };
export const SearchTeam: S = { name: 'Search · “KC Chiefs”', render: () => <>{board}<SearchSheet {...ctx} card={CARDS.empty} open games={GAMES} query="KC Chiefs" committed onClose={fn()} /></> };
export const SearchMarket: S = { name: 'Search · “anytime td”', render: () => <>{board}<SearchSheet {...ctx} card={CARDS.empty} open games={GAMES} query="anytime td" committed onClose={fn()} /></> };
export const SearchClosed: S = { name: 'Search · a closed line (Josh Allen)', render: () => <>{board}<SearchSheet {...ctx} card={CARDS.empty} open games={GAMES} query="Josh Allen" committed onClose={fn()} /></> };
export const GamePopular: S = { name: 'Game · popular', render: () => <GameScreen {...ctx} {...tab} game={gameById('nfl-det-min')!} onBack={fn()} onPick={fn()} /> };
export const GameProps: S = { name: 'Game · player props (closed line)', render: () => <GameScreen {...ctx} {...tab} card={CARDS.empty} game={gameById('nfl-buf-kc')!} tab="props" onBack={fn()} /> };
export const AddOk: S = { name: 'Add a pick · allowed', render: () => <>{board}<AddPickSheet {...ctx} picked={pickedOf('nhl-edm-tor-ml-a')} onClose={fn()} onConfirm={fn()} /></> };
export const AddBlockedGame: S = { name: 'Add a pick · same game', render: () => <>{board}<AddPickSheet {...ctx} picked={pickedOf('nfl-buf-kc-tot-o')} onClose={fn()} /></> };
export const AddBlockedPrice: S = { name: 'Add a pick · price too long', render: () => <>{board}<AddPickSheet {...ctx} picked={pickedOf('nfl-det-min-anytime-touchdown-jared-goff')} onClose={fn()} /></> };
export const AddBlockedEarly: S = { name: 'Add a pick · starts before picks close', render: () => <>{board}<AddPickSheet {...ctx} picked={pickedOf('epl-che-ars-ml-h')} onClose={fn()} /></> };
export const AddClosed: S = { name: 'Add a pick · picks closed', render: () => <>{board}<AddPickSheet {...ctx} now={AFTER_LOCK} picked={pickedOf('nhl-edm-tor-ml-a')} onClose={fn()} /></> };
