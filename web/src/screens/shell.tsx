/** What every tab screen shares: the header's right side (group pill, avatar) and the bottom (card bar, tabs). */
import type { ReactNode } from 'react';
import type { Card, Person, Pool } from '../domain/types';
import { fmtPrice } from '../domain/odds';
import { cardName } from '../domain/rules';
import { AboveTabBar, BottomNav, CardDock, HeaderAvatar, HeaderPill, type NavKey } from '../components/chrome';
import { AvatarStack, cardNumbers } from '../components/bets';

export interface TabChrome {
  onNav?: (k: NavKey) => void;
  onSwitchPool?: () => void;
  /** The avatar button: Inbox and account. */
  onInbox?: () => void;
  unread?: number;
  /** How many other cards the group has today (concept, 12-06): the card bar says "+1 more". */
  moreCards?: number;
  /** No card started today (concept, 12-06): no card bar. */
  noCardToday?: boolean;
}

export const initialsOf = (p: Person) => p.name.split(' ').map((w) => w[0]).slice(0, 2).join('');

/** FanDuel's header right side: the group pill (switch groups) and your avatar (Inbox). */
export function HeaderRight({ pool, me, chrome }: { pool: Pool; me: Person; chrome: TabChrome }) {
  return (
    <>
      <HeaderPill onClick={chrome.onSwitchPool} label={`${pool.name}, switch group`}>{pool.name}</HeaderPill>
      <HeaderAvatar initials={initialsOf(me)} photoUrl={me.photoUrl} onClick={chrome.onInbox} unread={chrome.unread} />
    </>
  );
}

/** The card bar over the tabs (left out on the Card tab itself), then the tabs. */
export function TabBottom({ tab, pool, card, chrome, personOf, above }: { tab: NavKey; pool: Pool; card: Card; chrome: TabChrome; personOf: (id: string) => Person; above?: ReactNode }) {
  const { price } = cardNumbers(card, pool);
  const pickers = [...new Set(card.legs.map((l) => l.personId))].map(personOf);
  const showDock = tab !== 'card' && !chrome.noCardToday && (card.status === 'open' || card.status === 'locked');
  return (
    <>
      <AboveTabBar.Provider value>{above}</AboveTabBar.Provider>
      {showDock && (
        <CardDock
          legs={card.legs.length}
          maxLegs={pool.rules.maxLegs}
          price={price !== null ? fmtPrice(price) : 'no legs'}
          headline={pickers.length ? `${pickers.length} of ${pool.members.length} picked` : 'No picks yet'}
          avatars={pickers.length ? <AvatarStack people={pickers} size={18} max={6} /> : undefined}
          onOpen={() => chrome.onNav?.('card')}
          label={chrome.moreCards ? `${cardName(card)} +${chrome.moreCards} more` : cardName(card)}
        />
      )}
      <BottomNav value={tab} onChange={chrome.onNav} badge={card.legs.length} />
    </>
  );
}
