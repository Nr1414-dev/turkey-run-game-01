// The three stages of the escape: farmyard, barn, kitchen. Each stage knows its distance
// band, its palette, how fast the farmer throws, and what decor the renderer draws. The
// world asks stageFor(distance) every step; a stage change pays a clear bonus and shows a
// toast, so the run visibly grows harder from the farmyard to the kitchen.

import { STAGES } from './config.js';

export const STAGE_COUNT = STAGES.length;

export function stageFor(distanceM) {
  for (let index = STAGES.length - 1; index >= 0; index -= 1) {
    if (distanceM >= STAGES[index].from) return index;
  }
  return 0;
}

export function stageName(index) {
  return STAGES[index].name;
}

export function stageClearBonus(index) {
  return STAGES[index].clearBonus;
}

/** Decor the renderer draws for a stage: fences and trees, hay and beams, or the kitchen. */
export function stageDecor(index) {
  if (index === 0) return { sky: 'farm', ground: 'farm', props: ['fence', 'tree', 'hay'] };
  if (index === 1) return { sky: 'barn', ground: 'barn', props: ['beam', 'hay', 'crate'] };
  return { sky: 'kitchen', ground: 'kitchen', props: ['oven', 'table', 'window'] };
}
