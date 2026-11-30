import type { ISODate, PlannerState, TimeBlock } from '../types';
import { addDays, SLOT_COUNT } from '../lib/dates';
import { emptyDay } from './seed';

export interface SpecialEvent {
  date: ISODate;
  block: TimeBlock;
}

export interface SpecialEventPatch {
  date: ISODate;
  startSlot: number;
  endSlot: number;
  label?: string;
}

/** Special-event blocks for the 7 days beginning at `weekStart`, ordered by day then start time. */
export function getSpecialEvents(state: PlannerState, weekStart: ISODate): SpecialEvent[] {
  const events: SpecialEvent[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(weekStart, offset);
    (state.days[date]?.blocks ?? []).forEach((block) => {
      if (block.special) events.push({ date, block });
    });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.block.startSlot - b.block.startSlot || a.block.endSlot - b.block.endSlot);
}

/** Changes time, date and/or title of a special event in one state transition. Fixed (locked) blocks are never moved. */
export function updateSpecialEvent(state: PlannerState, blockId: string, fromDate: ISODate, patch: SpecialEventPatch): PlannerState {
  const source = state.days[fromDate];
  const block = source?.blocks.find((candidate) => candidate.id === blockId);
  if (!source || !block || !block.special || block.fixed) return state;
  const startSlot = Math.max(0, Math.min(SLOT_COUNT - 1, Math.round(patch.startSlot)));
  const endSlot = Math.max(startSlot + 1, Math.min(SLOT_COUNT, Math.round(patch.endSlot)));
  const label = patch.label === undefined ? block.label : patch.label.trim();
  if (!label) return state;
  const updated: TimeBlock = { ...block, date: patch.date, startSlot, endSlot, label };
  if (patch.date === fromDate) {
    return { ...state, days: { ...state.days, [fromDate]: { ...source, blocks: source.blocks.map((candidate) => candidate.id === blockId ? updated : candidate) } } };
  }
  const target = state.days[patch.date] ?? emptyDay();
  return {
    ...state,
    days: {
      ...state.days,
      [fromDate]: { ...source, blocks: source.blocks.filter((candidate) => candidate.id !== blockId) },
      [patch.date]: { ...target, blocks: [...target.blocks, updated] },
    },
  };
}

/** Removes the special marker; the block stays on the day. */
export function clearSpecialEvent(state: PlannerState, blockId: string, date: ISODate): PlannerState {
  const day = state.days[date];
  if (!day?.blocks.some((block) => block.id === blockId && block.special)) return state;
  return {
    ...state,
    days: { ...state.days, [date]: { ...day, blocks: day.blocks.map((block) => block.id === blockId ? { ...block, special: false } : block) } },
  };
}
