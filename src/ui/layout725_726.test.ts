/** D238（稿 v2.120；Issue 725、726）回歸：提前開考表窄寬換小卡、C-11 明細欄軌、數字與量詞不換行 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const rd = (f: string) => readFileSync(f, 'utf8').replace(/\r/g, '');
const css = rd('src/styles/app.css');
const step5 = rd('src/ui/makeup/pages/MkStep5.tsx');

describe('D238 版面', () => {
  it('725：提前開考表加 rt-wide，科目／總作答／最早離場整列', () => {
    expect(step5).toContain('<table class="t compact rt-t rt-wide">\n          <thead><tr><th>學號</th>');
    for (const l of ['科目', '總作答', '最早離場']) expect(step5).toContain(`<td class="wide" data-label="${l}">`);
  });
  it('726：C-11 明細有欄軌，≤420px 整列；數字與量詞用 NBSP', () => {
    expect(css).toContain('display:grid;grid-template-columns:minmax(0,1fr);gap:6px;padding-top:6px;border-top:1px dashed var(--line)');
    expect(css).toContain('.rc-val{grid-row:3}\n  .rc-detail{grid-column:1/-1}\n}');
    expect(readFileSync('src/ui/pages/ReconcilePanel.tsx', 'utf8')).toContain('\\u00A0');
  });
  it('通則：人次／人／座不在中間換行', () => {
    expect(step5).toContain('<span class="nb">{c} 人次</span>');
    expect(step5).toContain('<span class="nb">{p.seats} 座</span>');
    expect(readFileSync('src/ui/makeup/pages/MkDashParts.tsx', 'utf8')).toContain('<span class="nb">{here.length}／{seats} 人</span>');
  });
});
