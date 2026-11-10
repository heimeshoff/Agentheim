// Per-verb counts for the action line (infrastructure-fq5hh): how many of the
// selected cards each verb would act on, using the shared eligibility rules.
import { COLUMN_ORDER } from './model.mjs';
import { eligibleFor } from '../app/selection-actions.js';

export const VERBS = ['work', 'refine', 'promote', 'dismiss'];

/** "work 1 of 3  refine 1 of 3  promote 1 of 3  dismiss 2 of 3" over the selection. */
export function verbCountsHint(state) {
  const tickets = COLUMN_ORDER.flatMap((c) => state.cols[c]);
  return VERBS.map((v) => eligibleFor(v, state.selection, tickets).hint).join('  ');
}
