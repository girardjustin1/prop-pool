import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddRounded from '@mui/icons-material/AddRounded';
import { AppHeader, BottomNav, Caps, CardDock, HeaderAvatar, HeaderPill, Note, Pills, SectionTitle, SmallPill, UnderlineTabs, type NavKey } from './chrome';
import { AvatarStack, ClosedPrice, PersonAvatar, PriceButton, ResultMark, SportTag, StatusPill, Tag } from './bets';
import { BetCard, GroupPill, ParlayBadge, RailLeg } from './betcard';
import { CrewRow, DeadlineRow, PersonBlock, type CrewMember } from './crew';
import { ColumnHeads, FeaturedPlayers, GameLines, PropLines, featuredPlayers } from './board';
import { MarketBlock, TeamMark } from './markets';
import { CARDS, HISTORY, ME, PEOPLE, POOLS, personById } from '../fixtures/pools';
import { GAMES, gameById } from '../fixtures/games';

const meta: Meta = { title: 'Components', parameters: { layout: 'padded' } };
export default meta;

const Frame = ({ children, w = 402, tint = false }: { children: React.ReactNode; w?: number; tint?: boolean }) => (
  <Box sx={{ width: w, border: 1, borderColor: 'divider', borderRadius: 3, overflow: 'hidden', bgcolor: tint ? 'background.panel' : 'background.default' }}>{children}</Box>
);
const Label = ({ children }: { children: React.ReactNode }) => <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: 'text.secondary', display: 'block', mb: 0.75, mt: 2.5 }}>{children}</Typography>;
const pool = POOLS[0];

export const Chrome: StoryObj = {
  render: () => {
    const [nav, setNav] = useState<NavKey>('card');
    const [tab, setTab] = useState('games');
    const [half, setHalf] = useState('open');
    const [pill, setPill] = useState('games');
    return (
      <Stack direction="row" spacing={4} sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <Box>
          <Label>Header (tab screen): title · group pill · avatar with unread dot</Label>
          <Frame><AppHeader title="Bets" right={<><HeaderPill>Sunday Sweat</HeaderPill><HeaderAvatar initials="AR" unread={2} /></>} /></Frame>
          <Label>Header (pushed) with FanDuel tabs and the search icon</Label>
          <Frame><AppHeader title="Today’s board" onBack={() => {}} below={<UnderlineTabs label="Sport" value={tab} onChange={setTab} onSearch={() => {}} options={[{ key: 'games', label: 'All' }, { key: 'nfl', label: 'NFL' }, { key: 'nba', label: 'NBA' }, { key: 'nhl', label: 'NHL' }, { key: 'cbb', label: 'CBB' }]} />} /></Frame>
          <Label>Two equal tabs (My Bets) · pill chips</Label>
          <Frame>
            <UnderlineTabs label="Cards" equal value={half} onChange={setHalf} options={[{ key: 'open', label: 'Open' }, { key: 'settled', label: 'Settled' }]} />
            <Pills label="Markets" value={pill} onChange={setPill} options={[{ key: 'games', label: 'Games' }, { key: 'props', label: 'Player props' }, { key: 'tds', label: 'TDs & goals' }]} />
          </Frame>
        </Box>
        <Box>
          <Label>Section title with a pill action · caps · note</Label>
          <Frame>
            <SectionTitle aside="3 of 5 have added a pick" action={<SmallPill icon={<AddRounded sx={{ fontSize: 20 }} />}>Add pick</SmallPill>}>Others in the group</SectionTitle>
            <Box sx={{ px: 2 }}><Caps>Nov 27, 7:10PM ET · total wager</Caps></Box>
            <Note>Grey explanatory text.</Note>
            <Box sx={{ height: 12 }} />
          </Frame>
          <Label>Card bar and the five tabs</Label>
          <Frame>
            <CardDock legs={3} maxLegs={6} price="+414" headline="3 of 6 picked" avatars={<AvatarStack people={PEOPLE.slice(1, 4)} size={18} />} />
            <BottomNav value={nav} onChange={setNav} badge={3} />
          </Frame>
        </Box>
      </Stack>
    );
  },
};

export const Bets: StoryObj = {
  name: 'Bet pieces',
  render: () => (
    <Stack direction="row" spacing={4} sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <Box>
        <Label>FanDuel price boxes: line over price · selected · not allowed · moved · closed</Label>
        <Stack direction="row" spacing={1}>
          <PriceButton label="-5.5" price={-110} minWidth={78} />
          <PriceButton price={-210} selected minWidth={78} />
          <PriceButton label="O 206.5" price={-115} blocked minWidth={78} />
          <PriceButton price={140} moved minWidth={78} />
          <PriceButton price={-115} closed minWidth={78} />
        </Stack>
        <Label>Result marks · closed price · tags</Label>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <ResultMark result="won" /><ResultMark result="lost" /><ResultMark result="push" /><ResultMark result="pending" />
          <ClosedPrice value={-115} />
          <Tag>Closed</Tag><SportTag sport="NFL" />
          {(['open', 'locked', 'published', 'settled'] as const).map((s) => <StatusPill key={s} status={s} />)}
        </Stack>
        <Label>Parlay badge · group pill · people · team mark</Label>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <ParlayBadge legs={6} />
          <GroupPill name="Sunday Sweat" count={6} />
        </Stack>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mt: 1.5 }}>
          <PersonAvatar person={personById('marcus')} sport="NFL" size={46} />
          <PersonAvatar person={personById('dee')} sport="NBA" size={46} />
          <AvatarStack people={PEOPLE} />
          <TeamMark team={{ name: 'Chiefs', abbr: 'KC' }} size={34} sport="NFL" />
          <TeamMark team={{ name: 'Oilers', abbr: 'EDM' }} size={34} sport="NHL" />
          <TeamMark team={{ name: 'Lakers', abbr: 'LAL' }} size={34} sport="NBA" />
        </Stack>
        <Label>Legs on the rail (won · lost · push · to come)</Label>
        <Frame>
          <RailLeg leg={CARDS.lost.legs[1]} person={personById('dee')} isMe={false} last={false} />
          <RailLeg leg={CARDS.lost.legs[3]} person={personById('alex')} isMe last={false} />
          <RailLeg leg={CARDS.won.legs[4]} person={personById('priya')} isMe={false} last={false} />
          <RailLeg leg={CARDS.live.legs[5]} person={personById('sam')} isMe={false} last />
        </Frame>
      </Box>
      <Box>
        <Label>The bet card (FanDuel’s My Bets): settled, lost</Label>
        <Frame tint><BetCard card={HISTORY[0]} pool={pool} me={ME} personOf={personById} /></Frame>
      </Box>
    </Stack>
  ),
};

const crew: CrewMember[] = pool.members.map((m) => ({ person: personById(m.personId), isMe: m.personId === ME, organizer: m.role === 'organizer', picked: CARDS.filling.legs.filter((l) => l.personId === m.personId).length, allowed: 1 }));

export const GroupOrder: StoryObj = {
  name: 'Group order pieces',
  render: () => (
    <Stack direction="row" spacing={4} sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <Box>
        <Label>Deadline row (Uber Eats) · the crew (Resy’s party): picked ✓, waiting dashed, + Invite</Label>
        <Frame>
          <DeadlineRow text="Picks close at 12:55 PM ET · 2h 55m" onEdit={() => {}} />
          <SectionTitle aside="3 of 6 have picked">The crew</SectionTitle>
          <CrewRow members={crew} onInvite={() => {}} />
        </Frame>
      </Box>
      <Box>
        <Label>Person blocks (Uber Eats): with a pick · waiting, with Nudge</Label>
        <Frame>
          <PersonBlock person={personById('marcus')} isMe={false} legs={CARDS.filling.legs.slice(0, 1)} allowed={1} />
          <PersonBlock person={personById('priya')} isMe={false} legs={[]} allowed={1} onNudge={() => {}} />
          <PersonBlock person={personById('alex')} isMe legs={CARDS.mine.legs.slice(3)} allowed={1} onRemove={() => {}} />
        </Frame>
      </Box>
    </Stack>
  ),
};

export const BoardPieces: StoryObj = {
  name: 'Board pieces',
  render: () => (
    <Stack direction="row" spacing={4} sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <Box>
        <Label>Featured players · SPREAD MONEY TOTAL · a game</Label>
        <Frame>
          <Box sx={{ pt: 1.5 }}><FeaturedPlayers players={featuredPlayers(GAMES, 6)} /></Box>
          <ColumnHeads />
          <GameLines game={gameById('nfl-buf-kc')!} />
          <GameLines game={gameById('epl-che-ars')!} />
        </Frame>
      </Box>
      <Box>
        <Label>Player prop rows · a game’s markets</Label>
        <Frame>
          {gameById('nfl-buf-kc')!.markets.filter((m) => m.type === 'player_prop' && m.selections.length === 2).slice(0, 3).map((m) => <PropLines key={m.id} game={gameById('nfl-buf-kc')!} market={m} />)}
          <MarketBlock market={gameById('nfl-buf-kc')!.markets.find((m) => m.name === 'Anytime touchdown')!} />
        </Frame>
      </Box>
    </Stack>
  ),
};
