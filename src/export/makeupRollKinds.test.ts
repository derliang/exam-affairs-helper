import { describe, expect, it } from 'vitest';
import { fakeRoster, fakeSettings, room, runAll } from '../core/makeup/fixtures';
import { buildRollCallPages } from './makeupPages';

describe('補考點名單：左右兩組的多科生底色對齊', () => {
  it('左組是單科生時，右組多科生的底色仍落在右組的欄位（每列 14 格對齊）', () => {
    const roster = fakeRoster({ seed: 7, classes: [{ oldClass: '高一溫', students: 22 }, { oldClass: '高一良', students: 18 }], maxSubjects: 5, notifyExtraRatio: 0.2 });
    const settings = fakeSettings(roster, [room(60), room(60)]);
    const r = runAll(roster, settings);
    const pages = buildRollCallPages({ title: '補考', settings, roster, schedule: r.schedule, outputs: r.outputs });
    for (const pg of pages) {
      for (const kinds of pg.cellKinds ?? []) expect(kinds).toHaveLength(14);
      expect(pg.cellKinds).toHaveLength(pg.rows.length);
    }
    expect(pages.length).toBeGreaterThan(0);
  });
});
