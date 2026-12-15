/** D233（稿 v2.115；Issue 689～696）回歸：版面斷點、小卡欄名、文案與「需要預備教室 N 間」的算法 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SLOT_TIP } from '../export/model';
import { roomsNeeded } from './capacity';

const css = readFileSync('src/styles/app.css', 'utf8');

describe('D233 版面', () => {
  it('689：時段 × 教室表在窄容器換小卡，矩陣小格可撐寬', () => {
    expect(readFileSync('src/ui/makeup/pages/MkStep5.tsx', 'utf8')).toContain('rt-t rt-mx rt-wide');
    expect(readFileSync('src/ui/makeup/pages/MkStep4.tsx', 'utf8')).toContain('rt-t rt-mx rt-wide');
    expect(readFileSync('src/ui/makeup/pages/MkDashParts.tsx', 'utf8')).toContain('rt-t rt-wide');
    expect(css).toContain('.rt-t.rt-mx.rt-wide:not(.rt-keep) td:not(.ti){flex:1 1 88px;min-width:auto;max-width:100%}');
  });
  it('690：表格內下拉最小寬；科目名不逐字斷行，窄寬改標準小卡（D236）', () => {
    expect(css).toContain('table select.input{min-width:7.5em}');
    expect(css).not.toContain('tr:has(select.input) td.ti b');
    expect(readFileSync('src/ui/makeup/pages/MkStep5.tsx', 'utf8')).toMatch(/<h3>科目怎麼排<\/h3>[\s\S]{0,200}<table class="t compact rt-t">/);
  });
  it('691：教室用途表切換點 640px', () => {
    expect(css).toMatch(/@container \(max-width:640px\)\{\s+\.ut thead/);
  });
  it('692：品牌列 ≤900px 收進選單', () => {
    expect(css).toContain('@media (max-width:900px){.appbar{');
  });
  it('696：小卡欄名不斷行，特殊生需求整列', () => {
    expect(css).toContain('.rt-mx:not(.rt-a) td.wide{flex:1 1 100%}');
    expect(css.match(/td::before\{content:attr\(data-label\)[^}]*white-space:nowrap\}/g)).toHaveLength(2);
    expect(readFileSync('src/ui/pages/Settings.tsx', 'utf8')).toContain('class="small muted wide" data-label="特殊生需求"');
  });
});

describe('693：需要預備教室 N 間＝需求，不是已列入的間數', () => {
  it('座位多的先取，考試與自習各用整間', () => {
    expect(roomsNeeded([12, 30], 9, 12)).toEqual({ rooms: 2, short: false });
    expect(roomsNeeded([32, 32], 30, 0)).toEqual({ rooms: 1, short: false });
    expect(roomsNeeded([20, 20, 20], 0, 0)).toEqual({ rooms: 0, short: false });
  });
  it('全部列入仍不夠：回下限（至少）', () => {
    expect(roomsNeeded([8], 30, 0)).toEqual({ rooms: 2, short: true });
    expect(roomsNeeded([], 9, 12)).toEqual({ rooms: 2, short: true });
  });
});

describe('695：自習生也排座位、不印標籤', () => {
  it('座位表說明不再寫「自習不排座位」', () => {
    expect(SLOT_TIP).toContain('抽離自習另有自習座位表（不印標籤）');
    expect(SLOT_TIP).not.toContain('不排座位');
  });
});

describe('D237（稿 v2.119）預備教室「每個時段的明細」小卡窄寬', () => {
  it('容器 ≤299px 含 td.st 的小卡改兩等欄；110px 與徽章位置不動', () => {
    expect(css).toContain('@container (max-width:299px){.rt-t tr:has(td.st){grid-template-columns:repeat(2,minmax(0,1fr))}}');
    expect(css).toContain('.rt-t:not(.rt-a) tr:has(td.st) td.ti{padding-right:110px}');
  });
  it('「至少 N 間」包 .nb 不被拆開', () => {
    expect(readFileSync('src/ui/pages/StudyCapacityView.tsx', 'utf8')).toContain('<span class="nb">{g.roomsShort ');
  });
});
