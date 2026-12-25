/* @kampus/engine — the game's math brain, UI-free.
   Generators produce problems with teach steps; the adaptive layer picks tiers;
   the economy layer prices effort. Everything is pure: callers own all state. */
import './expansion.js';   // registers the Phase 1 generators into CURRICULUM
export { makeProblem, recordAnswer } from './adaptive.js';
export * from './economy.js';
export { GRADE_WORLDS, CURRICULUM, R } from './curriculum.js';
export { GEN } from './generators.js';
export { valOf, frH, sfrH, numLineSVG, fracBar, fmt } from './util.js';
export { toQuizQuestion } from './quiz-adapter.js';
export * from './review.js';
export * from './assessment.js';
export * from './earnings.js';
export * from './sources.js';
export * from './skill-index.js';
export * from './business-types.js';
export * from './seasons.js';
export * from './care.js';
export * from './market.js';
export * from './field.js';
export * from './metrics.js';
export * from './grades.js';
export * from './wishlist.js';
export * from './week.js';
export * from './snag.js';
export * from './unit-world.js';
export * from './placement.js';
export { payout, FIRST_TRY_BONUS, BLITZ_MULT, TEACH_TOKENS_PER_RUN, BLITZ_FAST_MS } from './payout.js';
export * from './business.js';
/* Her company's identity — curated choices, the goal sentence, the waiting order. */
export * from './identity.js';
export * from './flags.js';
export * from './focus.js';
export * from './pilot-log.js';
