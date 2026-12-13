import { describe, expect, it } from 'vitest';
import { botReaction } from '../../src/lib/app/reaction';

describe('botReaction', () => {
  const quiet = { color: 'w' as const, givesCheck: false };

  it('ignores the bot’s own moves, even captures and checks', () => {
    expect(botReaction({ color: 'b', captured: 'q', givesCheck: true }, 'b', false)).toBeNull();
  });

  it('ignores a quiet move by the player', () => {
    expect(botReaction(quiet, 'b', false)).toBeNull();
  });

  it('flinches when the player takes one of its pieces', () => {
    expect(botReaction({ ...quiet, captured: 'p' }, 'b', false)).toBe('ouch');
  });

  it('gasps at a check, also when the check takes a piece', () => {
    expect(botReaction({ ...quiet, givesCheck: true }, 'b', false)).toBe('gasp');
    expect(botReaction({ ...quiet, captured: 'n', givesCheck: true }, 'b', false)).toBe('gasp');
  });

  it('is defeated by a mate', () => {
    expect(botReaction({ ...quiet, captured: 'p', givesCheck: true }, 'b', true)).toBe('defeat');
  });

  it('works with the bot on either side', () => {
    expect(botReaction({ color: 'b', captured: 'r', givesCheck: false }, 'w', false)).toBe('ouch');
  });
});
