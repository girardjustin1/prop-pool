import { describe, expect, it } from 'vitest';
import { formatPhoneInput, maskPhone, normalizePhone, suggestHandle, validateHandle, validateName } from './profile';
import { cardMessage, inviteMessage, inviteUrl, parseLink } from './invite';
import { CARDS, POOLS, personById } from '../fixtures/pools';

describe('phone', () => {
  it('accepts US numbers in any format and returns E.164', () => {
    expect(normalizePhone('(617) 555-0134')).toBe('+16175550134');
    expect(normalizePhone('1 617 555 0134')).toBe('+16175550134');
    expect(normalizePhone('+1 (617) 555-0134')).toBe('+16175550134');
    expect(normalizePhone('555-0134')).toBeNull();
    expect(normalizePhone('(117) 555-0134')).toBeNull();
  });
  it('formats as you type and masks', () => {
    expect(formatPhoneInput('617')).toBe('617');
    expect(formatPhoneInput('6175')).toBe('(617) 5');
    expect(formatPhoneInput('6175550134')).toBe('(617) 555-0134');
    expect(maskPhone('+16175550134')).toBe('•••• 0134');
  });
});

describe('profile', () => {
  it('checks names and handles', () => {
    expect(validateName(' ')).toBe('Add your name.');
    expect(validateName('Mike Torres')).toBeNull();
    expect(validateHandle('mb', [])).toBe('At least 3 characters.');
    expect(validateHandle('mike.t', [])).toBe('Letters, numbers and _ only.');
    expect(validateHandle('@MBell', ['mbell'])).toBe('@MBell is taken.');
    expect(validateHandle('mike_t', ['mbell'])).toBeNull();
  });
  it('suggests a free handle from a name', () => {
    expect(suggestHandle('Mike Torres', [])).toBe('miketorres');
    expect(suggestHandle('Mike Torres', ['miketorres'])).toBe('miketorres2');
    expect(suggestHandle('José Núñez', [])).toBe('josenunez');
  });
});

describe('invite links', () => {
  it('builds and reads invite and card links', () => {
    expect(inviteUrl('SWEAT6', 'alex')).toBe('https://prop-pool.com/j/SWEAT6?from=alex');
    expect(parseLink('https://prop-pool.com/j/sweat6?from=alex')).toEqual({ kind: 'join', code: 'SWEAT6', from: 'alex' });
    expect(parseLink('#/j/DEGEN7')).toEqual({ kind: 'join', code: 'DEGEN7', from: undefined });
    expect(parseLink('/c/c-filling?from=mbell')).toEqual({ kind: 'card', cardId: 'c-filling', from: 'mbell' });
    expect(parseLink('https://prop-pool.com/about')).toBeNull();
  });
  it('writes the text message', () => {
    expect(inviteMessage(POOLS[0], personById('alex'))).toBe('Alex wants you in Sunday Sweat on Prop Pool: everyone adds a pick to one card and we track who hits. Join: https://prop-pool.com/j/SWEAT6?from=alex');
    expect(cardMessage(CARDS.filling, POOLS[0], personById('marcus'))).toMatch(/^Sunday Sweat’s card: 3 legs from 3 of us, \+\d+ if it all hits\. Add yours: https:\/\/prop-pool\.com\/c\/c-filling\?from=mbell$/);
  });
});
