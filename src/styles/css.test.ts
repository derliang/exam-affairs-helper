import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';
import { describe, expect, it } from 'vitest';

// 建置時的 CSS 警告（例如括號不平衡會讓壓縮器丟掉深色樣式）要變成測試失敗
const files = ['docs/design/tokens.css', 'src/styles/app.css'];
describe('CSS 語法', () => {
  for (const f of files) {
    it(`${f} 壓縮無警告`, async () => {
      const r = await transform(readFileSync(f, 'utf8'), { loader: 'css', minify: true });
      expect(r.warnings.map((w) => w.text)).toEqual([]);
    });
  }
  it('合併後（建置的實際輸入）也無警告', async () => {
    const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
    const r = await transform(all, { loader: 'css', minify: true });
    expect(r.warnings).toEqual([]);
  });
});

describe('類別撞名', () => {
  it('班級教室列不得再用開關軌道的 .trk（fix-v2：曾使整列塌成 46×26）', () => {
    const css = readFileSync('src/styles/app.css', 'utf8');
    const room = readFileSync('src/ui/components/RoomList.tsx', 'utf8');
    expect(css).not.toMatch(/\.roomrow\.trk/);
    expect(room).not.toMatch(/'\s*trk\s*'/);
    expect(css).toMatch(/^\.trk\{width:46px;height:26px/m);
  });
});

describe('版面溢出（fix-v3）', () => {
  const css = readFileSync('src/styles/app.css', 'utf8');
  it('教室列最終為固定六位置的 grid，且依容器寬度換成兩～三列（D226 取代 D138 的可換行 flex；仍不得用表格或橫向捲動撐出卡片）', () => {
    expect(css).toMatch(/\.roomlist\{container-type:inline-size\}/);
    const idx = css.lastIndexOf('.roomrow{display:grid');
    expect(idx).toBeGreaterThan(-1);
    expect(css.slice(idx, idx + 260)).toMatch(/grid-template-areas:"sw nm cfg info x btn"/);
    expect(css).toMatch(/@container \(max-width:480px\)\{\s*\.roomrow\{[^}]*grid-template-areas:"sw nm" "cfg info" "x x" "btn btn"/);
    expect(css).not.toMatch(/\.roomtable|\.roomscroll|\.aedgrid|\.astrow/);
  });
  it('班級卡片固定每行 3 個、窄於 560px 每行 2 個（#407）', () => {
    expect(css).toMatch(/\.cls-pal\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
    expect(css).toMatch(/@media \(max-width:560px\)\{\.cls-pal\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}\}/);
  });
  it('.rw 子項 min-width:0（grid 子項不被內容撐出卡片，V3-1 根因）', () => {
    expect(css).toMatch(/\.rw>\*\{min-width:0\}/);
  });
  it('窄螢幕分段鈕文字可換行', () => {
    expect(css).toMatch(/max-width:480px\)\{\.seg\{width:100%\}\.seg button\{[^}]*white-space:normal/);
  });
});

describe('斷行規則（#511～#516、DESIGN 10.45）', () => {
  const css = readFileSync('src/styles/app.css', 'utf8');
  it('全站段落避免孤字、有不可拆單位 .nb、步驟欄 248px、列表卡 960px 以下單欄', () => {
    expect(css).toMatch(/body\{text-wrap:pretty\}/);
    expect(css).toMatch(/\.nb\{white-space:nowrap\}/);
    expect(css).toMatch(/\.ws\{grid-template-columns:248px minmax\(0,1fr\) 260px\}/);
    expect(css).toMatch(/@media \(max-width:960px\)\{\.exam\{grid-template-columns:1fr\}\}/);
    expect(css).not.toMatch(/max-width:700px\)\{\.exam/);
  });
  it('列表卡的進度、日期、最後修改時間都包 .nb，不在字中斷行', () => {
    const src = readFileSync('src/ui/pages/Exams.tsx', 'utf8');
    expect(src).toContain('<span class="nb">{pr.headline}</span>');
    expect(src).toContain('<span class="nb">{dates}</span>');
    expect(src).toContain('<span class="nb">{formatModified(lastModified(e))}</span>');
  });
});

describe('重複規則（D242 去重後不得再貼兩遍）', () => {
  it('app.css 同一個環境（@media／@container）下沒有完全相同的規則出現兩次', async () => {
    const postcss = (await import('postcss')).default;
    const root = postcss.parse(readFileSync('src/styles/app.css', 'utf8'));
    const seen = new Map<string, number>();
    const dup: string[] = [];
    root.walkRules((r) => {
      const p = r.parent;
      if (p && p.type === 'atrule' && /keyframes$/.test((p as { name: string }).name)) return;
      const ctx: string[] = [];
      for (let q = r.parent; q && q.type !== 'root'; q = q.parent) ctx.unshift(`${(q as { name: string }).name} ${(q as { params: string }).params}`);
      const body = r.nodes.map((d) => (d.type === 'decl' ? `${d.prop}:${d.value.replace(/\s+/g, ' ')}${d.important ? '!' : ''}` : d.toString())).join(';');
      const k = `${ctx.join('>')}|${r.selector.replace(/\s+/g, ' ')}|${body}`;
      if (seen.has(k)) dup.push(`${r.selector.slice(0, 40)}（第 ${seen.get(k)}、${r.source?.start?.line} 行）`);
      else seen.set(k, r.source?.start?.line ?? 0);
    });
    expect(dup).toEqual([]);
  });
});
