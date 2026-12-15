/**
 * #757（D240）：綜合節多科生考卷併一份、考完為止，教室占用算到本節多科生最長的總作答分鐘；
 * 同考日另一組在那之前開考，不可以排進同一間。全部假資料。
 */
import { describe, expect, it } from 'vitest';
import { HEADER, fakeRow, room } from './fixtures';
import { buildOutputs, buildSchedule, fmtTime, makeupEntries, parseMakeupSheet, peakLoad, resolveMakeup, runMakeupChecks, suggestPlan } from './index';
import { DEFAULT_EARLY_RULE } from './index';
import type { MakeupSettings } from './types';

function setup() {
  const rows: string[][] = [HEADER];
  // 高中：3 人都只考小科（全進綜合節），其中 1 人考兩科（國文＋英文＝100 分）
  rows.push(fakeRow('900001', '101', 1, '國文'), fakeRow('900001', '101', 1, '英文'));
  rows.push(fakeRow('900002', '101', 2, '國文'), fakeRow('900003', '101', 3, '英文'));
  // 初中：2 人數學
  rows.push(fakeRow('900011', '701', 1, '數學'), fakeRow('900012', '701', 2, '數學'));
  const roster = resolveMakeup(parseMakeupSheet(rows));
  const a = room(30); const b = room(30);
  const settings: MakeupSettings = {
    days: [{ id: 'D1', label: '1/23（六）' }],
    groups: [
      { id: 'D1-senior', dayId: 'D1', label: '高中', grades: ['S1'], start: 8 * 60, periodMin: 50, breakMin: 10 },
      // 初中 09:00 開考：在高中綜合節名目結束（08:50）之後，但多科生要考到 09:40
      { id: 'D1-junior', dayId: 'D1', label: '初中', grades: ['J1'], start: 9 * 60, periodMin: 45, breakMin: 10 },
    ],
    rooms: [a, b],
    early: DEFAULT_EARLY_RULE,
  };
  const entries = makeupEntries(roster);
  const plan = suggestPlan(entries, settings);
  const schedule = buildSchedule(entries, settings, plan);
  return { roster, settings, entries, plan, schedule, a, b };
}

describe('#757 綜合節教室占用算到多科生考完（D240）', () => {
  it('綜合節名目時間不變，教室占用延到多科生考完（08:00 起 100 分＝09:40）', () => {
    const { schedule, roster } = setup();
    expect(Object.values(roster.gradeOfClass).sort()).toEqual(['J1', 'S1']);
    const fin = schedule.slots.find((s) => s.groupId === 'D1-senior' && s.kind === 'final')!;
    expect([fmtTime(fin.start), fmtTime(fin.end), fmtTime(fin.roomUntil!)]).toEqual(['08:00', '08:50', '09:40']);
  });

  it('初中 09:00 那節不排進高中多科生還在考的教室，改用另一間', () => {
    const { schedule, a, b } = setup();
    const seniorRooms = new Set(schedule.sittings.filter((x) => x.slotId.startsWith('D1-senior')).map((x) => x.roomId));
    const juniorRooms = new Set(schedule.sittings.filter((x) => x.slotId.startsWith('D1-junior')).map((x) => x.roomId));
    expect([...seniorRooms]).toEqual([a.id]);
    expect([...juniorRooms]).toEqual([b.id]);
    expect(schedule.unplaced).toEqual([]);
  });

  it('C-5：初中那節若被放進同一間，判為時間重疊；照排程產出則通過', () => {
    const { roster, settings, plan, schedule, entries, a } = setup();
    const outputs = buildOutputs(schedule, entries, settings);
    const c5 = (o: typeof outputs) => runMakeupChecks({ roster, settings, plan, outputs: o }).find((c) => c.id === 'C-5')!;
    expect(c5(outputs).status).toBe('green');
    const moved = { ...outputs, rollCalls: outputs.rollCalls.map((r) => (r.slotId.startsWith('D1-junior') ? { ...r, roomId: a.id } : r)) };
    const r = c5(moved);
    expect(r.status).toBe('red');
    expect(r.details.some((d) => d.text.includes('時間重疊'))).toBe(true);
  });

  it('只考一科的綜合節不延長（沒有多科生超過一節）', () => {
    const rows: string[][] = [HEADER, fakeRow('900001', '101', 1, '國文'), fakeRow('900002', '101', 2, '英文')];
    const roster = resolveMakeup(parseMakeupSheet(rows));
    const settings: MakeupSettings = { days: [{ id: 'D1', label: 'x' }], groups: [{ id: 'G', dayId: 'D1', label: '高中', grades: ['S1'], start: 480, periodMin: 50, breakMin: 10 }], rooms: [room(10)], early: DEFAULT_EARLY_RULE };
    const entries = makeupEntries(roster);
    const s = buildSchedule(entries, settings, suggestPlan(entries, settings));
    expect(s.slots.find((x) => x.kind === 'final')?.roomUntil).toBeUndefined();
    expect(peakLoad(s, settings)[0]?.peak).toBe(2);
  });
});
