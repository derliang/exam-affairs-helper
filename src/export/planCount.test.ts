import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeFixture } from './fixtures';
import { defaultOptions, planFiles, runExport } from './plan';

const fd = new URL('./fonts/', import.meta.url);
const fonts = {
  regular: new Uint8Array(readFileSync(new URL('NotoSansTC-Regular-big5.ttf', fd))),
  bold: new Uint8Array(readFileSync(new URL('NotoSansTC-Bold-core.ttf', fd))),
};

describe('匯出說明的教室數與檔名', () => {
  it('同一間預備教室有兩頁（考試＋自習座位）時，說明仍算 1 間，不是 2 間', () => {
    const [seat] = planFiles(makeFixture(), { ...defaultOptions('B4') });
    expect(seat!.pages).toBe(4);
    expect(seat!.desc).toContain('2 間班級教室＋1 間預備教室');
  });
  it('考試名稱裡有「-」時，列印頁的說明仍列出正確的檔案種類', async () => {
    const f = makeFixture();
    const input = { ...f, exam: { ...f.exam, name: '115-1 第一次模擬考' } };
    const [html] = await runExport(input, { ...defaultOptions('B4'), format: 'pdf' }, { fonts });
    expect(html!.desc).toContain('（座位表、標籤（B4））');
  });
});
