import { describe, expect, it } from 'vitest';
import { emptyDay, initialState } from './seed';
import { clearSpecialEvent, getSpecialEvents, updateSpecialEvent } from './specialEvents';
import type { PlannerState, TimeBlock } from '../types';

const block = (patch: Partial<TimeBlock> = {}): TimeBlock => ({ id: 'b1', date: '2026-12-01', startSlot: 4, endSlot: 6, label: 'Dentist', tag: 'todo', special: true, ...patch });

function stateWith(blocks: TimeBlock[], date = '2026-12-01'): PlannerState {
  const base = initialState();
  return { ...base, days: { ...base.days, [date]: { ...emptyDay(), blocks } } };
}

describe('special events', () => {
  it('lists only flagged blocks in the given week, ordered by day then time', () => {
    const base = stateWith([block({ id: 'late', startSlot: 10 }), block({ id: 'plain', special: false }), block({ id: 'early', startSlot: 2 })]);
    const state = { ...base, days: { ...base.days, '2026-12-03': { ...emptyDay(), blocks: [block({ id: 'thu' })] }, '2026-12-08': { ...emptyDay(), blocks: [block({ id: 'nextweek' })] } } };
    expect(getSpecialEvents(state, '2026-11-30').map((e) => e.block.id)).toEqual(['early', 'late', 'thu']);
  });

  it('changes time in place', () => {
    const next = updateSpecialEvent(stateWith([block()]), 'b1', '2026-12-01', { date: '2026-12-01', startSlot: 8, endSlot: 10 });
    expect(next.days['2026-12-01'].blocks[0]).toMatchObject({ startSlot: 8, endSlot: 10 });
  });

  it('moves between days atomically, creating a missing day', () => {
    const next = updateSpecialEvent(stateWith([block()]), 'b1', '2026-12-01', { date: '2026-12-04', startSlot: 4, endSlot: 6, label: ' Dentist 2 ' });
    expect(next.days['2026-12-01'].blocks).toHaveLength(0);
    expect(next.days['2026-12-04'].blocks).toEqual([expect.objectContaining({ id: 'b1', date: '2026-12-04', label: 'Dentist 2', special: true })]);
  });

  it('clamps times and refuses fixed, unflagged, or blank-title edits', () => {
    const clamped = updateSpecialEvent(stateWith([block()]), 'b1', '2026-12-01', { date: '2026-12-01', startSlot: 99, endSlot: 120 });
    expect(clamped.days['2026-12-01'].blocks[0]).toMatchObject({ startSlot: 35, endSlot: 36 });
    for (const b of [block({ fixed: true }), block({ special: false })]) {
      const state = stateWith([b]);
      expect(updateSpecialEvent(state, 'b1', '2026-12-01', { date: '2026-12-02', startSlot: 1, endSlot: 2 })).toBe(state);
    }
    const state = stateWith([block()]);
    expect(updateSpecialEvent(state, 'b1', '2026-12-01', { date: '2026-12-01', startSlot: 1, endSlot: 2, label: '  ' })).toBe(state);
  });

  it('clearing the mark keeps the block', () => {
    const next = clearSpecialEvent(stateWith([block()]), 'b1', '2026-12-01');
    expect(next.days['2026-12-01'].blocks[0].special).toBe(false);
    expect(getSpecialEvents(next, '2026-11-30')).toEqual([]);
  });
});
