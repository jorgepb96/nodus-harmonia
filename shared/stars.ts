/** Stars go from 1 to 5; 0 is a pass that did not reach the first one or did not cover the whole piece. */
export type StarCount = 0 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5 | 4 | 4.5 | 5;
export const MAX_STARS = 5;
/** Well enough to count for a level and to keep its place among the reviews. */
export const GOOD_STARS = 4;
/** The best marks also ask for the rhythm: all the notes, but off the beat, is not yet the piece. */
export const withRhythm = (stars: StarCount, rhythm: number | null): StarCount => (rhythm === null ? stars : (Math.min(stars, rhythm >= 80 ? 5 : rhythm >= 60 ? 4 : rhythm >= 40 ? 3 : 2) as StarCount));
/** Pieces and studies also get halves. What asks for four or five stars is not met by the half before. */
export const starsOf = (score: number): StarCount => (score >= 93 ? 5 : score >= 87 ? 4.5 : score >= 80 ? 4 : score >= 75 ? 3.5 : score >= 70 ? 3 : score >= 65 ? 2.5 : score >= 60 ? 2 : score >= 50 ? 1.5 : score >= 40 ? 1 : 0);
/** A lesson always leaves one: `share` is the part of its steps that went well. */
export const lessonStars = (share: number): StarCount => (share >= 0.85 ? 5 : share >= 0.7 ? 4 : share >= 0.5 ? 3 : share >= 0.25 ? 2 : 1);
