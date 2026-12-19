/**
 * ⑥ 下載頁的「考前對帳」面板（G35，稿 v2.47、DESIGN 10.25）：燈號列、應有／實有／差異、明細展開（公式預設收起）、
 * 總帳表（名單範圍）。琥珀警示只提示、不擋下載（D149①）。學測、分科、會考共用；補考日後沿用同一組元件。
 * 燈號不只靠顏色：✓ 通過、▲ 警示、✕ 不通過、– 不適用，每個燈號旁都有文字。
 */
import { useState } from 'preact/hooks';
import { Alert, Button, EmptyState } from '../components';
import { LIGHT_ICON, LIGHT_TEXT, ledgerWant, type Check, type Gate, type Reconcile } from '../reconcile';

const STEP_NAME: Record<2 | 3 | 5, string> = { 2: '② 考試名單', 3: '③ 教室設定', 5: '⑤ 排座與預覽' };
const LABELS: Record<'tri' | 'cap', [string, string, string]> = { tri: ['應有', '實有', '差異'], cap: ['上限', '使用', '餘額'] };
/** 稿 v2.78（G35）每項檢核的三格標籤；補考等不在表內的項目沿用 tri／cap 的通用標籤（#502 ③） */
const M_LABELS: Record<string, [string, string, string]> = {
  'M-1': ['名冊', '報名＋不參加', '差異'], 'M-2': ['名冊人次', '座位表人次', '差異'], 'M-3': ['應有去處', '實有去處', '差異'],
  'M-4': ['可用座位', '使用人數', '餘額'], 'M-5': ['自習位置', '自習人數', '餘額'], 'M-6': ['畫面人次', '檔案資料人次', '差異'],
  'M-7': ['畫面版本', '排座結果版本', '差異'], 'M-8': ['應有重疊', '實有重疊', '差異'],
};

export const Lamp = (p: { light: Check['light'] }) => <span class={`rc-lamp rc-${p.light}`}><span aria-hidden="true">{LIGHT_ICON[p.light]}</span> {LIGHT_TEXT[p.light]}</span>;

/** 一列檢核（燈號、應有／實有／差異、明細）；考前對帳與補考儀表板共用（D120、G35） */
export function CheckRow(p: { c: Check; onGo: (n: 2 | 3 | 5) => void }) {
  const { c } = p;
  // 紅、琥珀列預設展開；通過與不適用預設收起
  const [open, setOpen] = useState(c.light === 'fail' || c.light === 'warn');
  const [x, y, z] = M_LABELS[c.id] ?? LABELS[c.cap ? 'cap' : 'tri'];
  return (
    <div class={`rc-row rc-row-${c.light}`} data-check={c.id} data-light={c.light}>
      <span class={`rc-ico rc-i-${c.light}`} aria-hidden="true">{LIGHT_ICON[c.light]}</span>
      <div class="rc-name"><b>{c.id}　{c.title}</b><Lamp light={c.light} /></div>
      {c.light === 'na' && <div class="rc-val small muted">{c.summary}</div>}
      {/* D171①②：通過列只顯示燈號、項目與「通過」；應有／實有／差異與說明都收進明細，收起時不留「差異 0」。不通過、警示直接展開 */}
      {c.light !== 'na' && <button type="button" class="rc-more" aria-expanded={open} onClick={() => setOpen(!open)}>明細 {open ? '▴' : '▾'}</button>}
      {open && c.light !== 'na' && (
        <div class="rc-detail">
          <div class="rc-tri">
            <div><span class="small muted nb">{x}</span><b>{c.a}</b></div>
            <div><span class="small muted nb">{y}</span><b>{c.b}</b></div>
            <div><span class="small muted nb">{z}</span><b>{c.d}</b></div>
          </div>
          <div class="small">{c.summary.replace(/(\d) (?=[位人筆項間個份次科])/g, '$1\u00A0')}</div>
          {c.issues.map((i) => (
            <div key={i.text} class="rc-issue">
              <span>{i.text}</span>
              {i.go ? <Button small onClick={i.go.run}>到 {i.go.label} ›</Button> : i.step && <Button small onClick={() => p.onGo(i.step!)}>到 {STEP_NAME[i.step]} ›</Button>}
            </div>
          ))}
          {c.formula && <div class="small muted">檢核公式：{c.formula}</div>}
        </div>
      )}
    </div>
  );
}

export function ReconcilePanel(p: {
  r: Reconcile;
  gate: Gate;
  at: string;
  onRecheck: () => void;
  onGo: (n: 2 | 3 | 5) => void;
}) {
  const { r, gate } = p;
  if (r.state !== 'ready') {
    return (
      <div class="card stack" data-reconcile="empty">
        <div class="row sb"><h3>考前對帳</h3><Button small onClick={p.onRecheck}>↻ 重新對帳</Button></div>
        {r.state === 'no-roster'
          ? <EmptyState title="還沒有名單，無法對帳" action={<Button small kind="primary" onClick={() => p.onGo(2)}>到 ② 考試名單 ›</Button>}>名冊或考試名單還沒匯入，沒有名單範圍可以對。</EmptyState>
          : <EmptyState title="還沒有排座結果" action={<Button small kind="primary" onClick={() => p.onGo(5)}>到 ⑤ 排座與預覽 ›</Button>}>排座完成後，這裡會從座位表與標籤重新點人，核對每個時段的帳。</EmptyState>}
      </div>
    );
  }
  const worst = gate.fails > 0 ? 'fail' : gate.warns.length > 0 ? 'warn' : 'pass';
  const head = worst === 'fail' ? `${gate.fails} 項不通過，須先修正` : worst === 'warn' ? `${gate.warns.length} 項警示，不擋下載` : '全部通過';
  return (
    <div class="card stack" data-reconcile="ready" data-light={worst}>
      <div class="row sb">
        <h3>考前對帳</h3>
        <div class="row">
          <span class={`rc-lamp rc-${worst} rc-big`} role="status"><span aria-hidden="true">{LIGHT_ICON[worst]}</span> {head}</span>
          <Button small onClick={p.onRecheck}>↻ 重新對帳</Button>
        </div>
      </div>
      <div class="small muted">依目前資料自動重算（{p.at}）。每次改動名單、教室{r.hasStudy ? '、標示' : ''}或重新排座後都會重算。從最後產出的座位表與標籤重新點人，不使用排座引擎自己的計數。</div>
      <div class="rc-legend small"><Lamp light="pass" /> <Lamp light="warn" /> 只提示，不擋下載　<Lamp light="fail" /> 擋下載，須先修正　<Lamp light="na" /></div>
      <div class="rc-list">{r.checks.map((c) => <CheckRow key={`${c.id}-${c.light}-${c.a}-${c.b}`} c={c} onGo={p.onGo} />)}</div>

      <div class="lab"><b>總帳：每個時段，名單範圍內每個人都在一個地方</b></div>
      <div class="small">名單範圍 <span class="nb">{r.scope.total} 人</span> ＝ <span class="nb">報名 {r.scope.enrolled}</span> ＋ <span class="nb">不參加 {r.scope.absent}</span>{r.hasAbsent ? '' : '（不參加的人就是自習，座位表上有他們的座位）'}</div>
      {/* #480：原本 10 欄表格有最小寬度又包 .scroll，在兩欄版面溢出卡片。改 D168 的容器寬度表格：寬時是表格、容器 ≤640px 變一列一張卡，不橫向捲動 */}
      <div class="rtw">
        <table class="t compact rt-t rt-wide">
          <thead><tr><th>時段</th><th>科目</th><th>名單範圍</th><th>＝ 考試</th>{r.hasStudy && <th>＋ 自習</th>}{r.hasAbsent && <th>＋ 不參加</th>}<th>座位表</th><th>標籤</th><th>教室加總</th><th>帳</th></tr></thead>
          <tbody>{r.ledger.map((l) => (
            <tr key={l.key} data-ledger-ok={l.ok} class={l.ok ? '' : 'bad rc-bad'}>
              <td class="ti" data-label="時段">{l.when}</td><td class="bx" data-label="科目">{l.subject}</td><td class="n" data-label="名單範圍">{l.scope}</td><td class="n" data-label="＝ 考試">{l.exam}</td>{r.hasStudy && <td class="n" data-label="＋ 自習">{l.study}</td>}{r.hasAbsent && <td class="n" data-label="＋ 不參加">{l.absent}</td>}
              <td data-label="座位表" class={l.seat === ledgerWant(l).seat ? 'n' : 'n rc-x'}>{l.seat} {l.seat === ledgerWant(l).seat ? '✓' : '✕'}</td><td data-label="標籤" class={l.label === ledgerWant(l).label ? 'n' : 'n rc-x'}>{l.label} {l.label === ledgerWant(l).label ? '✓' : '✕'}</td><td data-label="教室加總" class={l.room === ledgerWant(l).room ? 'n' : 'n rc-x'}>{l.room} {l.room === ledgerWant(l).room ? '✓' : '✕'}</td>
              <td data-label="帳" class={l.ok ? 'st' : 'st rc-x'}>{l.ok ? '✓ 平' : '✕ 不平'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div class="small muted">「考試」是這個時段坐進考場的人；{r.hasStudy ? '「自習」是這個時段不考的人，包括不參加本次考試的人；' : ''}{r.hasAbsent ? '「不參加」是名單範圍內沒有報名本次考試的人。' : ''}兩者加起來必須等於名單範圍：每個人每個時段都要有去處。</div>

      <div class="small muted">下載閘門：只有「不通過」會擋下載；警示只是提示，不擋下載、不用確認。</div>
      {gate.fails > 0 && <Alert tone="danger"><b>還不能下載：</b>{gate.why}紅燈沒有「確認放行」，修正後會自動重新對帳。</Alert>}
      {gate.fails === 0 && gate.warns.length > 0 && (
        <Alert tone="info"><b>有 {gate.warns.length} 項警示（僅供參考）：</b>不影響下載，可以直接下載；有空再看上面標琥珀的項目即可。</Alert>
      )}
    </div>
  );
}
