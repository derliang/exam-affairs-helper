import { describe, expect, it } from 'vitest';
import type { ExamEntry, Student } from '../data';
import { applyDiffs, compareRosters } from './compare';
import { parseClassNo, parseSeatNo } from './columns';
import { mergeRosterFiles } from './multiFile';
import { parseRoster } from './roster';
import { sheetFromPaste } from '../ui/quickMode';

describe('名冊欄位辨識', () => {
  it('三碼「年級＋班序」（301＝三年一班）取後兩碼；兩碼照舊；不合理的三碼仍不收', () => {
    expect(parseClassNo('301')).toBe(1);
    expect(parseClassNo('312')).toBe(12);
    expect(parseClassNo('07')).toBe(7);
    expect(parseClassNo('300')).toBeNull();
    expect(parseClassNo('1234')).toBeNull();
  });
  it('座號後面帶「號」也能讀', () => {
    expect(parseSeatNo('12號')).toBe(12);
    expect(parseSeatNo('５號')).toBe(5);
  });
  it('表頭沒有班級欄：先說明整體原因', () => {
    const r = parseRoster([['座號', '姓名'], ['1', '測試甲']]);
    expect(r.issues.some((i) => i.message.includes('找不到「班級」欄'))).toBe(true);
  });
});

describe('多檔合併：檔名相同的兩個檔', () => {
  it('不同資料夾的「名單.xlsx」各算一個檔，重複的學生照樣抓出來', () => {
    const HEAD = ['班級', '座號', '姓名'];
    const one = (name: string) => ({ ...parseRoster([HEAD, ['1', '1', name]]), sheetName: '名單' });
    const m = mergeRosterFiles([
      { file: '名單.xlsx', result: one('測試甲') },
      { file: '名單.xlsx', result: one('測試乙') },
    ]);
    expect(m.students.map((s) => s.name)).toEqual(['測試甲']);
    expect(m.problems).toHaveLength(1);
  });
});

describe('名冊比對：同座號換成另一個人', () => {
  const S = (classNo: number, seatNo: number, name: string, extra: Partial<Student> = {}): Student => ({ classNo, seatNo, name, ...extra });
  const E = (classNo: number, seatNo: number, name: string): ExamEntry => ({ classNo, seatNo, name, subjectIds: ['chinese'] });
  it('姓名完全不同時，新的人不繼承前一人的學號、類組與特殊需求', () => {
    const old = S(1, 1, '甲', { schoolId: '11500001', groupCode: 'D', special: '延長' });
    const entries = [E(1, 1, '丙丁')];
    const diffs = compareRosters([old], entries).diffs.map((d) => ({ ...d, choice: 'use-exam' as const }));
    expect(applyDiffs([old], entries, diffs).students).toEqual([{ classNo: 1, seatNo: 1, name: '丙丁' }]);
  });
  it('組別代碼用全形字母也能比對（Ｄ＝D）', () => {
    const r = compareRosters([S(1, 1, '甲', { groupCode: 'Ｄ' })], [{ ...E(1, 1, '甲'), groupCode: 'D' } as ExamEntry], { groups: true });
    expect(r.diffs.filter((d) => d.kind === 'group-diff')).toEqual([]);
  });
});

describe('快速模式貼上', () => {
  it('從 Excel 複製（有 Tab）時，儲存格裡的逗號不切欄', () => {
    const [s] = sheetFromPaste('班級\t座號\t姓名\t備註\n1\t1\t測試甲\t缺國,英');
    expect(s!.rows[1]).toEqual(['1', '1', '測試甲', '缺國,英']);
  });
  it('沒有 Tab 時當逗號分隔', () => {
    const [s] = sheetFromPaste('班級,座號,姓名\n1,1,測試甲');
    expect(s!.rows[1]).toEqual(['1', '1', '測試甲']);
  });
});
