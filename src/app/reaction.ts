import type { Color, MoveRecord } from '../core/types';

/**
 * How the bot's figure behind the board takes the player's move (PLAN.md, v1.4): it flinches
 * when it loses a piece, starts back, shivering, when its king is in check, and slumps when it is mated.
 */
export type BotReaction = 'ouch' | 'gasp' | 'defeat';

/** The bot's reaction to a move, or null when the move leaves it unmoved (its own, a quiet one). */
export function botReaction(
  move: Pick<MoveRecord, 'color' | 'captured' | 'givesCheck'>,
  botColor: Color,
  mated: boolean,
): BotReaction | null {
  if (move.color === botColor) return null;
  if (mated) return 'defeat';
  // A check that also takes a piece: the check is the bigger fright.
  if (move.givesCheck) return 'gasp';
  if (move.captured) return 'ouch';
  return null;
}

/** How long a passing reaction lasts, in ms; the defeat stays until the board is reset. */
export const REACTION_MS: Record<Exclude<BotReaction, 'defeat'>, number> = { ouch: 900, gasp: 1300 };
