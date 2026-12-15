import { describe, expect, it } from 'vitest';
import { fakeRow, HEADER } from './fixtures';
import { parseMakeupWorkbook, resolveMakeup } from './importRows';

describe('多工作表匯入：表頭不完整的工作表', () => {
  it('有資料卻缺必要欄位的工作表要提示，不再默默略過', () => {
    const good = { name: '高一', rows: [HEADER, fakeRow('900001', '高一溫', 1, '數學')] };
    const bad = { name: '高二', rows: [['學號', '姓名', '科目名稱'], ['900002', '測試二', '英文'], ['900003', '測試三', '國文']] };
    const p = parseMakeupWorkbook([good, bad]);
    expect(p.rows).toHaveLength(1);
    expect(p.skippedSheets).toHaveLength(1);
    expect(p.skippedSheets![0]).toContain('高二');
    expect(p.skippedSheets![0]).toContain('2 列');
  });
  it('空白的說明頁不提示', () => {
    const good = { name: '高一', rows: [HEADER, fakeRow('900001', '高一溫', 1, '數學')] };
    expect(parseMakeupWorkbook([good, { name: '空白', rows: [] }]).skippedSheets).toBeUndefined();
  });
});

describe('問題列在畫面上修改後，比照匯入時正規化', () => {
  it('補打全形學號、科目時存成半形，與同一位學生的其他列合在一起', () => {
    const p = parseMakeupWorkbook([{ name: 'S', rows: [HEADER, fakeRow('900001', '高一溫', 1, '數學'), fakeRow('', '高一溫', 1, '英文')] }]);
    expect(p.problems).toHaveLength(1);
    const prob = p.problems[0]!;
    const r = resolveMakeup(p, [{ rowId: prob.rowId, action: 'fix', row: { ...prob.draft, studentId: '９０００01', subjectName: '英文 ' } }]);
    expect(r.unresolved).toEqual([]);
    const ids = new Set([...r.included, ...r.notified].map((x) => x.studentId));
    expect([...ids]).toEqual(['900001']);
    expect([...r.included, ...r.notified].map((x) => x.subjectName).sort()).toEqual(['數學', '英文'].sort());
  });
});
