import { DEFAULT_LABEL_HEADER, DEFAULT_SEAT_HEADER, headerTemplates } from '../header';
import { syncDiffs } from '../store';
import { rosterYearOf, rosterYears, switchRosterYear } from '../rosterYears';
import { useEffect, useState } from 'preact/hooks';
import type { Division, LabelPaper, Student, Track } from '../../data';
import { DEFAULT_LABEL_NOTES, LABEL_NOTE_MAX_CHARS, LABEL_NOTE_MAX_LINES, noteLineLength, studentCode } from '../../data';
import { Alert, Badge, Button, ClassChip, ConfirmButton, ConfirmModal, EmptyState, Modal, More, Seg, Switch } from '../components';
import { confirmCopy } from '../flow';
import { fullReset, newYearReset, resetCounts } from '../resetSettings';
import { RoomTable } from '../components/RoomList';
import { classesWithoutRoom, ensureClassRooms } from '../env';
import { CLASS_COLOR_COUNT, CLASS_COLOR_NAMES, colorConflicts } from '../colors';
import { RosterIO } from './RosterIO';
import { ScheduleTab } from './Schedule';
import { allFeatures, withFeature } from '../features';
import { addClass, addStudent, moveClass, nextClassNo, validateClassName, classUsage, removeClass, removeStudent, renameClass, searchStudents, setClassColor, setClassTrack, updateStudent, type Doc } from '../store';
import { classText } from '../../import/multiFile';

type Tab = 'roster' | 'classes' | 'school' | 'rooms' | 'sched' | 'features';
const TABS: { value: Tab; label: string }[] = [
  { value: 'roster', label: '學生名單' }, { value: 'classes', label: '班級資料' },
  { value: 'school', label: '學校與表頭' }, { value: 'rooms', label: '教室清單' }, { value: 'sched', label: '節次與時長' },
];
// #673（D228）：「選用功能」只從品牌列進入（使用者 2026-11-24 裁示 C），不再列在共用設定分頁籤；路由仍是 settings／tab=features

/** 設定頁（D61）：部別切換（UI-07/08）；改動都走 onChange，由 App 記入復原 */
export function Settings(p: { doc: Doc; onChange: (d: Doc) => void; tab?: Tab; division?: Division; onTab?: (t: Tab) => void }) {
  const [tab, setTab0] = useState<Tab>(p.tab ?? 'roster');
  const setTab = (t: Tab) => { setTab0(t); p.onTab?.(t); };
  // 品牌列「選用功能／共用設定」在同一頁切換分頁時，路由的 tab 變了，內部狀態要跟著變
  useEffect(() => { setTab0(p.tab ?? 'roster'); }, [p.tab]);
  const [division, setDivision] = useState<Division>(p.division ?? 'senior');
  return (
    <section>
      {tab !== 'features' && (
        <div class="utabs" role="group" aria-label="設定項目" style="margin:12px 0">
          {TABS.map((t) => <button type="button" key={t.value} aria-pressed={tab === t.value} onClick={() => setTab(t.value)}>{t.label}</button>)}
        </div>
      )}
      {(tab === 'roster' || tab === 'classes') && <YearBar doc={p.doc} onChange={p.onChange} />}
      {tab !== 'school' && tab !== 'sched' && tab !== 'features' && (
        <div class="row" style="margin-bottom:12px">
          <span class="label" style="margin:0">部別</span>
          <div class="seg seg-soft" role="group" aria-label="部別">
            {([['senior', '高中部'], ['junior', '國中部']] as const).map(([v, l]) => <button type="button" key={v} aria-pressed={division === v} onClick={() => setDivision(v)}>{l}</button>)}
          </div>
          <span class="small muted">{division === 'junior' ? '國中部不分組；會考考科固定。' : '高中部班級須設定文組或理組。'}</span>
        </div>
      )}
      {tab === 'roster' && <Roster {...p} onChange={(d) => p.onChange(syncDiffs(d))} division={division} />}
      {tab === 'classes' && <Classes {...p} division={division} />}
      {tab === 'school' && <School {...p} />}
      {tab === 'sched' && <ScheduleTab doc={p.doc} onChange={p.onChange} />}
      {tab === 'features' && <Features doc={p.doc} onChange={p.onChange} />}
      {tab === 'rooms' && <Rooms doc={p.doc} onChange={p.onChange} division={division} onGoSchool={() => setTab('school')} />}
      {tab !== 'features' && <DangerZone doc={p.doc} onChange={p.onChange} />}
    </section>
  );
}

/** 危險操作區（#353、#354；D163、D164；稿 v2.74 第 2 節）：放共用設定最下方；兩顆鈕都先跳確認視窗（列出會清掉、會保留，紅色鈕，不用輸入文字），一步可用「↶ 復原」回來 */
function DangerZone({ doc, onChange }: { doc: Doc; onChange: (d: Doc) => void }) {
  const [which, setWhich] = useState<'year' | 'all' | null>(null);
  const c = resetCounts(doc);
  return (
    <div class="card stack" style="margin-top:24px" data-k="danger-zone">
      <h3>危險操作</h3>
      <p class="small muted">按下去不會立刻執行，先跳出確認視窗。</p>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <Button kind="danger" onClick={() => setWhich('year')}>新學年重置</Button>
        <Button kind="danger" onClick={() => setWhich('all')}>全部重置</Button>
      </div>
      {which === 'year' && (
        <ConfirmModal copy={{ title: '新學年重置？', body: `會清掉：學生名單（${c.students} 人）、班級教室的座位配置（${c.classRooms} 間）。`, confirm: '清空名單與座位' }}
          onConfirm={() => onChange(newYearReset(doc))} onClose={() => setWhich(null)}>
          <p style="margin-top:8px"><b>會保留：</b>已建立的模擬考（考試裡已排好的座位表不受影響，但考生對照會因名單清空而失效，顯示「名單已清空」提示）、學校與表頭設定、節次設定、教室清單、資料夾連結。</p>
        </ConfirmModal>
      )}
      {which === 'all' && (
        <ConfirmModal copy={{ title: '全部重置共用設定？', body: `會清掉（回到預設值）：學生名單（${c.students} 人）、班級（${c.classes} 個）、教室（含預備教室，${c.rooms} 間）、節次設定、標籤預設、學校與表頭設定。`, confirm: '重置共用設定' }}
          onConfirm={() => onChange(fullReset(doc))} onClose={() => setWhich(null)}>
          <p style="margin-top:8px"><b>會保留：</b>選用功能開關、外觀（淺色／深色）、已建立的全部模擬考（含考試設定與座位表）、資料夾連結與資料夾裡的檔案。</p>
        </ConfirmModal>
      )}
    </div>
  );
}

type Props = { doc: Doc; onChange: (d: Doc) => void; division: Division };

/** 教室清單（稿 v2.22 校-43）：依部別切換，表格呈現，整列可點展開座位表 */
function Rooms({ doc, onChange, division, onGoSchool }: Props & { onGoSchool?: () => void }) {
  // #343：名冊已有學生、但還沒帶出班級教室（例如精靈第 4 步按了「稍後處理」的舊資料）——給一顆鈕直接帶出，不要只叫人去匯入名單
  const missing = classesWithoutRoom(doc, division);
  return (
    <div class="card stack">
      <div><h3>教室清單（{division === 'junior' ? '國中部' : '高中部'}）</h3><p class="small muted">維護常用的教室與預備教室；每次模擬考從這裡用開關選出並自動帶入上次的選擇，可修改。座位表在這裡也能編輯，和模擬考 ③ 是同一個編輯畫面。</p></div>
      {missing.length > 0 && (
        <Alert tone="warn" action={<Button kind="primary" onClick={() => onChange(ensureClassRooms(doc, division))}>依名冊帶出班級教室</Button>}>
          <b>名冊有 {missing.length} 個班級還沒有班級教室</b>（{missing.join('、')}）。按右邊的鈕依各班人數帶出預設座位（單邊最多 7），之後可在下面編輯座位；已有的教室不變。
        </Alert>
      )}
      <RoomTable division={division} classes={doc.settings.classes} exams={doc.exams} inUse={(id) => doc.exams.some((e) => e.classroomIds.includes(id))} rooms={doc.settings.classrooms} paper={doc.settings.defaultLabelPaper} {...(onGoSchool ? { onGoSchool } : {})}
        onChange={(classrooms) => onChange({ ...doc, settings: { ...doc.settings, classrooms } })} />
    </div>
  );
}

/** 學年度分段鈕（#208，稿 v2.36）：名單與班級依「學年度 × 部別」分存，這裡切換目前看的學年度；可新增學年度 */
function YearBar({ doc, onChange }: { doc: Doc; onChange: (d: Doc) => void }) {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const cur = rosterYearOf(doc);
  const years = rosterYears(doc);
  const go = (y: number) => {
    const r = switchRosterYear(doc, y);
    if (!r.ok) { setErr(r.error); return; }
    setErr(''); setAdding(false); setText(''); onChange(syncDiffs(r.doc));
  };
  return (
    <div class="stack" style="margin-bottom:12px;gap:6px">
      <div class="row">
        <span class="label" style="margin:0">學年度</span>
        <div class="seg seg-soft" role="group" aria-label="學年度">
          {years.map((y) => <button type="button" key={y} aria-pressed={cur === y} onClick={() => go(y)}>{y} 學年</button>)}
        </div>
        {!adding && <Button small onClick={() => setAdding(true)}>新增學年度</Button>}
        {adding && (
          <>
            <input class="input" style="max-width:110px" inputMode="numeric" aria-label="新學年度（民國年）" placeholder="例如 116" value={text} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); go(Number(text)); } }} />
            <Button small kind="primary" onClick={() => go(Number(text))}>新增並切換</Button>
            <Button small onClick={() => { setAdding(false); setErr(''); }}>取消</Button>
          </>
        )}
      </div>
      <span class="small muted">學生名單與班級資料依學年度分開存放，各次模擬考用自己學年度的那一份；新學年度的名單從空白開始、班級先沿用目前這份。</span>
      {err && <Alert tone="danger">{err}</Alert>}
    </div>
  );
}

function Roster({ doc, onChange, division }: Props) {
  const [q, setQ] = useState('');
  const [cf, setCf] = useState<number | 'all'>('all'); // 班級篩選
  const [editing, setEditing] = useState<Student | 'new' | { classNo: number; seatNo: number } | null>(null);
  const isJ = division === 'junior';
  const classes = doc.settings.classes.filter((c) => c.division === division);
  const all = doc.rosters[division];
  const activeCf = cf !== 'all' && classes.some((c) => c.no === cf) ? cf : 'all';
  const found = searchStudents(all, q);
  const list = activeCf === 'all' ? found : found.filter((s) => s.classNo === activeCf);
  const cls = (no: number) => classes.find((c) => c.no === no);
  // 選定單一班級且沒搜尋時，缺的座號顯示空號列（D41：刪除後座號保留，不自動補號）
  const showGaps = activeCf !== 'all' && !q.trim();
  type Row = { kind: 'stu'; s: Student } | { kind: 'gap'; no: number };
  const rows: Row[] = [];
  if (showGaps) {
    const have = new Map(list.map((s) => [s.seatNo, s]));
    const max = list.reduce((m, s) => Math.max(m, s.seatNo), 0);
    for (let n = 1; n <= max; n++) { const s = have.get(n); rows.push(s ? { kind: 'stu', s } : { kind: 'gap', no: n }); }
  } else for (const s of list) rows.push({ kind: 'stu', s });
  const cols = isJ ? 7 : 8;
  return (
    <div class="card stack">
      <div>
        <h3>學生名單（{isJ ? '國中部' : '高中部'}）</h3>
        <p class="small muted">一年一份，只存班級、座號、姓名，另有選填的學號；考科來自每次的考試名單。轉學生、復學生直接新增並自己輸入座號。共 {all.length} 人；刪除學生不會更動其他人的考生編號。</p>
      </div>
      <div class="row">
        <div class="seg" role="group" aria-label="班級篩選">
          <button type="button" aria-pressed={activeCf === 'all'} onClick={() => setCf('all')}>全部</button>
          {classes.map((c) => <button type="button" key={c.no} aria-pressed={activeCf === c.no} onClick={() => setCf(c.no)}>{c.name}</button>)}
        </div>
        <input class="input" style="max-width:240px" type="search" aria-label="搜尋姓名、考生編號、學號" placeholder="姓名／考生編號／學號" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      </div>
      <div class="btnrow">
        <Button kind="primary" onClick={() => setEditing('new')}>新增學生</Button>
        <RosterIO doc={doc} division={division} onChange={onChange} />
      </div>
      <div class="rtw">
        <table class="t compact nw rt-t rt-wide rt-keep rt-mx">
          <thead><tr><th>班級</th><th>座號</th><th>考生編號</th><th>姓名</th><th>學號</th>{!isJ && <th>組別</th>}<th>特殊生需求</th><th /></tr></thead>
          <tbody>
            {rows.map((r) => {
              if (r.kind === 'gap') {
                const c = cls(activeCf as number);
                return (
                  <tr class="gap" key={`gap-${r.no}`}>
                    <td data-label="班級">{c ? c.name : activeCf}</td><td class="num" data-label="座號">{r.no}</td><td class="num hid" data-label="考生編號">——</td><td class="ti" data-label="姓名">空號（保留，不自動補號）</td><td class="hid" />{!isJ && <td class="hid" />}<td class="hid" />
                    <td class="act"><Button small onClick={() => setEditing({ classNo: activeCf as number, seatNo: r.no })}>填入學生</Button></td>
                  </tr>
                );
              }
              const s = r.s;
              return (
                <tr key={`${s.classNo}-${s.seatNo}`}>
                  <td data-label="班級">{cls(s.classNo) ? <ClassChip colorIndex={cls(s.classNo)!.colorIndex}>{cls(s.classNo)!.name}</ClassChip> : s.classNo}</td>
                  <td class="num" data-label="座號">{s.seatNo}</td><td class="num" data-label="考生編號">{studentCode(s.classNo, s.seatNo)}</td><td class="ti" data-label="姓名">{s.name}</td>
                  <td class="muted" data-label="學號"><span class="nb">{s.schoolId ?? '未填'}</span></td>
                  {!isJ && <td data-label="組別">{s.groupCode ?? '—'}</td>}
                  <td class="small muted wide" data-label="特殊生需求">{s.special ?? '—'}</td>
                  <td class="act"><div class="btnrow" style="flex-wrap:nowrap"><Button small onClick={() => setEditing(s)}>編輯</Button><ConfirmButton small copy={confirmCopy.deleteStudent(s.name, studentCode(s.classNo, s.seatNo))} onConfirm={() => onChange(removeStudent(doc, division, s))}>刪除</ConfirmButton></div></td>
                </tr>
              );
            })}
            {rows.length === 0 && all.length > 0 && <tr><td colSpan={cols} class="muted">{q.trim() ? `找不到「${q}」。請確認姓名、編號或學號。` : '這個班級還沒有學生。'}</td></tr>}
          </tbody>
        </table>
      </div>
      {all.length === 0 && (
        <EmptyState title="尚未建立本部別學生名單" action={<Button kind="primary" onClick={() => setEditing('new')}>新增第一位學生</Button>}>可逐筆新增，或用上方「下載名單範本」填好後「匯入學生名單」批次匯入。此名單用於核對各次模擬考。</EmptyState>
      )}
      <p class="small muted">斜紋底的列是目前沒有學生的座號：刪除學生後座號會空著，不會自動遞補。座號由你輸入。學號沒匯入就留空，不影響排座與考生編號。</p>
      {editing && (
        <StudentForm doc={doc} division={division} {...(editing === 'new' ? {} : 'name' in editing ? { student: editing } : { prefill: editing })} onClose={() => setEditing(null)}
          onSave={(d) => { onChange(d); setEditing(null); }} />
      )}
    </div>
  );
}

function StudentForm(p: { doc: Doc; division: Division; student?: Student; prefill?: { classNo: number; seatNo: number }; onClose: () => void; onSave: (d: Doc) => void }) {
  const s0 = p.student;
  const isJ = p.division === 'junior';
  const firstClass = p.doc.settings.classes.find((c) => c.division === p.division)?.no ?? 1;
  const [classNo, setClassNo] = useState(String(s0?.classNo ?? p.prefill?.classNo ?? firstClass));
  const [seatNo, setSeatNo] = useState(String(s0?.seatNo ?? p.prefill?.seatNo ?? ''));
  const [name, setName] = useState(s0?.name ?? '');
  const [schoolId, setSchoolId] = useState(s0?.schoolId ?? '');
  const [groupCode, setGroupCode] = useState(s0?.groupCode ?? '');
  const [special, setSpecial] = useState(s0?.special ?? '');
  const [err, setErr] = useState('');
  const save = () => {
    const next: Student = { classNo: Number(classNo), seatNo: Number(seatNo), name, schoolId, special, ...(isJ ? {} : { groupCode }) };
    const r = s0 ? updateStudent(p.doc, p.division, s0, next) : addStudent(p.doc, p.division, next);
    if (r.ok) p.onSave(r.doc); else setErr(r.error);
  };
  return (
    <Modal title={s0 ? '編輯學生' : '新增學生'} onClose={p.onClose} actions={<><Button onClick={p.onClose}>取消</Button><Button kind="primary" onClick={save}>儲存</Button></>}>
      <div class="formgrid">
        <div class="field"><label for="f-class">班級</label>
          <select id="f-class" class="input" value={classNo} onChange={(e) => setClassNo(e.currentTarget.value)}>
            {p.doc.settings.classes.filter((c) => c.division === p.division).map((c) => <option key={c.no} value={c.no}>{c.name}（{String(c.no).padStart(2, '0')}）</option>)}
          </select><span class="hint">考生編號＝班級＋座號（例：0207）</span></div>
        <div class={`field${err ? ' err' : ''}`}><label for="f-seat">座號</label>
          <input id="f-seat" class="input" inputMode="numeric" value={seatNo} onInput={(e) => setSeatNo(e.currentTarget.value)} aria-invalid={err ? 'true' : undefined} />
          <span class="hint" role={err ? 'alert' : undefined}>{err || '轉學生、復學生的座號自己輸入'}</span></div>
        <div class="field"><label for="f-name">姓名</label>
          <input id="f-name" class="input" value={name} onInput={(e) => setName(e.currentTarget.value)} /><span class="hint">必填</span></div>
        <div class="field"><label for="f-sid">學號（選填）</label>
          <input id="f-sid" class="input" value={schoolId} onInput={(e) => setSchoolId(e.currentTarget.value)} /><span class="hint">沒有就留空</span></div>
        {!isJ && <div class="field"><label for="f-group">組別（考哪些科）</label>
            <input id="f-group" class="input" value={groupCode} onInput={(e) => setGroupCode(e.currentTarget.value)} placeholder="例如：D" /><span class="hint">只作紀錄；每次考試以考試名單的組別為準</span></div>}
        <div class="field"><label for="f-special">特殊生需求註明</label>
          <input id="f-special" class="input" value={special} onInput={(e) => setSpecial(e.currentTarget.value)} {...(isJ ? {} : { placeholder: '例如：x數A' })} /><span class="hint">只作紀錄，不影響標示</span></div>
      </div>
    </Modal>
  );
}

function Classes({ doc, onChange, division }: Props) {
  const list = doc.settings.classes.filter((c) => c.division === division);
  const trackOpts: { value: Track; label: string }[] = [{ value: 'science', label: '理組' }, { value: 'liberal', label: '文組' }];
  const isJ = division === 'junior';
  const [err, setErr] = useState('');
  const [adding, setAdding] = useState(false);
  const run = (r: ReturnType<typeof addClass>) => { if (r.ok) { setErr(''); onChange(r.doc); } else setErr(r.error); };
  return (
    <div class="card stack">
      <div class="row" style="justify-content:space-between;align-items:flex-start">
        <div>
          <h3>班級資料（{isJ ? '國中部' : '高中部'}）</h3>
          <p class="small muted">班級名稱、{isJ ? '班級色' : '文理組、班級色'}，所有模擬考共用。</p>
        </div>
        <Button small onClick={() => setAdding(true)}>＋ 新增班級</Button>
      </div>
      {err && <Alert tone="danger">{err}</Alert>}
      {adding && <AddClassModal doc={doc} division={division} onClose={() => setAdding(false)} onAdd={(r) => { run(r); if (r.ok) setAdding(false); }} />}
      <div class="rtw">
        <table class="t compact nw rt-t rt-wide rt-nh">
          <thead><tr><th>班級</th><th>名稱</th>{!isJ && <th>文理組</th>}<th>班級色（{CLASS_COLOR_COUNT} 色）</th><th>順序</th><th></th></tr></thead>
          <tbody>
            {list.map((c, i) => {
              const clash = colorConflicts(list, c.no, c.colorIndex);
              return (
                <tr key={c.no}>
                  <td class="ti" data-label="班級"><ClassChip colorIndex={c.colorIndex}>{String(c.no).padStart(2, '0')} {c.name}</ClassChip></td>
                  <td data-label="名稱"><input class="input" style="min-width:90px;max-width:120px" value={c.name} aria-label={`第${c.no}班名稱`}
                    onChange={(e) => run(renameClass(doc, division, c.no, e.currentTarget.value))} /></td>
                  {!isJ && <td data-label="文理組"><Seg<Track> label={`${classText(c.no, c.name)}文理組`} value={c.track ?? 'science'} options={trackOpts} onChange={(tr) => onChange(setClassTrack(doc, division, c.no, tr))} /></td>}
                  <td data-label="班級色" class="wide">
                    <div class="swatches" role="group" aria-label={`${classText(c.no, c.name)}班級色`}>
                      {Array.from({ length: CLASS_COLOR_COUNT }, (_, i) => (
                        <button type="button" key={i} aria-pressed={c.colorIndex === i + 1} aria-label={`改成第 ${i + 1} 色 ${CLASS_COLOR_NAMES[i]}`} title={`${i + 1} ${CLASS_COLOR_NAMES[i]}`}
                          style={`background:var(--c${i + 1}-bg);border-color:var(--c${i + 1}-line)`}
                          onClick={() => onChange(setClassColor(doc, division, c.no, i + 1))} />
                      ))}
                    </div>
                    {clash.length > 0 && <div class="hint">與 {clash.map((n) => String(n).padStart(2, '0')).join('、')} 班同色；黑白列印請核對班級名稱。</div>}
                  </td>
                  <td data-label="順序" class="noL"><span class="btnrow" style="flex-wrap:nowrap;gap:4px">
                    <Button small disabled={i === 0} onClick={() => onChange(moveClass(doc, division, c.no, -1))}><span aria-label={`${classText(c.no, c.name)}往前移`}>▲</span></Button>
                    <Button small disabled={i === list.length - 1} onClick={() => onChange(moveClass(doc, division, c.no, 1))}><span aria-label={`${classText(c.no, c.name)}往後移`}>▼</span></Button>
                  </span></td>
                  <td class="act">{(() => {
                    const u = classUsage(doc, division, c.no);
                    return u.roster + u.examEntries > 0
                      ? <span class="hint">班上有 <span class="nb">{u.roster || u.examEntries} 人</span>，<span class="nb">不能刪除</span></span>
                      : <ConfirmButton small copy={confirmCopy.deleteClass(c.name)} onConfirm={() => run(removeClass(doc, division, c.no))}>刪除</ConfirmButton>;
                  })()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p class="small muted">班級色用來辨認班級（名單與設定頁）；座位表與標籤的底色改看文理組與加考科目（D222），不再用班級色。班級名稱可改，同一部別不可重名。用 ▲▼ 調整班級順序：座位表預覽與匯出檔（座位表、統計表、點名單、名單等）的教室頁序與班級欄位都照這裡的順序排列（不影響排座結果與座號）。</p>
    </div>
  );
}

function AddClassModal(p: { doc: Doc; division: Division; onClose: () => void; onAdd: (r: ReturnType<typeof addClass>) => void }) {
  const [name, setName] = useState('');
  const [track, setTrack] = useState<Track>('science');
  const isJ = p.division === 'junior';
  const bad = name.trim() ? validateClassName(p.doc, p.division, name) : null;
  return (
    <Modal title={`新增班級（${isJ ? '國中部' : '高中部'}）`} onClose={p.onClose}
      actions={<><Button onClick={p.onClose}>取消</Button><Button kind="primary" disabled={!!bad} onClick={() => p.onAdd(addClass(p.doc, p.division, { name, track }))}>新增</Button></>}>
      <div class="stack">
        <div class={`field${bad ? ' err' : ''}`}><label for="f-cname">班級名稱</label>
          <input id="f-cname" class="input" value={name} onInput={(e) => setName(e.currentTarget.value)} placeholder="例如：溫" />
          <span class="hint" role={bad ? 'alert' : undefined}>{bad || `不填就用「第${String(nextClassNo(p.doc, p.division)).padStart(2, '0')}班」；班級序號自動接在最後`}</span></div>
        {!isJ && <div class="field"><span class="label">文理組</span>
          <Seg<Track> label="新班級文理組" value={track} options={[{ value: 'science', label: '理組' }, { value: 'liberal', label: '文組' }]} onChange={setTrack} /></div>}
        <p class="small muted">班級色會自動挑目前最少人用的一色，之後可以改。</p>
      </div>
    </Modal>
  );
}

/** 標籤下方「注意事項」框：每行一句，用 **粗體** 標粗體；清空＝標籤不印這個框；可還原預設 */
function LabelNotesField(p: { value: string | undefined; onChange: (v: string | undefined) => void }) {
  const text = p.value ?? DEFAULT_LABEL_NOTES;
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const tooMany = lines.length > LABEL_NOTE_MAX_LINES;
  const tooLong = lines.filter((l) => noteLineLength(l.trim()) > LABEL_NOTE_MAX_CHARS).length;
  const isDefault = p.value === undefined || p.value === DEFAULT_LABEL_NOTES;
  const [note, setNote] = useState(false); // 與預設相同時按「還原預設」確認後顯示「已是預設值」
  return (
    <div class={`field${tooMany || tooLong ? ' err' : ''}`}>
      <label for="s-notes">標籤注意事項</label>
      <textarea id="s-notes" class="input" rows={5} value={text} onChange={(e) => p.onChange(e.currentTarget.value)} />
      <span class="hint" role={tooMany || tooLong ? 'alert' : undefined}>
        {tooMany ? `最多 ${LABEL_NOTE_MAX_LINES} 行，多的行不會印。` : tooLong ? `有 ${tooLong} 行超過 ${LABEL_NOTE_MAX_CHARS} 字，超過的字不會印。` : `印在標籤下方的框內，每行一句（最多 ${LABEL_NOTE_MAX_LINES} 行、每行 ${LABEL_NOTE_MAX_CHARS} 字），用 **粗體** 標粗體；全部清空就不印這個框。`}
      </span>
      <div class="row" style="gap:8px;align-items:center">
        <ConfirmButton kind="accent-outline" undoable={false} copy={confirmCopy.resetNotes(isDefault)} onConfirm={() => { if (isDefault) setNote(true); else p.onChange(undefined); }}>↺ 還原預設</ConfirmButton>
        {note && isDefault && <span class="small muted" role="status">已是預設值</span>}
      </div>
    </div>
  );
}

export { DEFAULT_SEAT_HEADER, DEFAULT_LABEL_HEADER };

function School({ doc, onChange }: Pick<Props, 'doc' | 'onChange'>) {
  const s = doc.settings;
  const set = (patch: Partial<typeof s>) => onChange({ ...doc, settings: { ...s, ...patch } });
  return (
    <div class="card stack">
      <div>
        <h3>學校與表頭資訊</h3>
        <p class="small muted">座位表與標籤的固定表頭文字、預設紙張。</p>
      </div>
      <div class="field"><label for="s-name">學校名稱</label><input id="s-name" class="input" value={s.schoolName} onChange={(e) => set({ schoolName: e.currentTarget.value })} /><span class="hint">印在座位表與標籤表頭</span></div>
      <div class="field"><label for="s-seat-head">座位表表頭</label><input id="s-seat-head" class="input" value={headerTemplates(s).seat} onChange={(e) => set({ seatHeader: e.currentTarget.value })} /><span class="hint">{'{學年}、{次別}、{類型} 會自動換成這次模擬考的內容'}</span></div>
      <div class="field"><label for="s-label-head">標籤表頭</label><input id="s-label-head" class="input" value={headerTemplates(s).label} onChange={(e) => set({ labelHeader: e.currentTarget.value })} /></div>
      <LabelNotesField value={s.labelNotes} onChange={(v) => set({ labelNotes: v })} />
      <div class="field"><span class="label">預設紙張</span>
        <div class="row">
          <span>座位表與名單：A4（固定）</span>
          <div class="seg fmtseg" role="group" aria-label="標籤預設紙張">
            {([['B4', '標籤 B4（一般）'], ['A3', '標籤 A3（大尺寸）']] as const).map(([v, l]) => (
              <button type="button" key={v} aria-pressed={s.defaultLabelPaper === v} onClick={() => set({ defaultLabelPaper: v as LabelPaper })}>{l}</button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


/** 選用功能（D75）：逐項勾選；預設全關，關掉的功能在導覽、下載頁與步驟中完全不出現 */
function Features({ doc, onChange }: Pick<Props, 'doc' | 'onChange'>) {
  const list = allFeatures();
  return (
    <div class="card stack">
      <div><h3>選用功能</h3><p class="small muted">每所學校需要的不一樣，勾選要用的功能。</p>
        <More title="說明：關掉的功能與核心功能">沒開的功能會從導覽、下載頁與步驟中完全消失，不留灰色入口。核心功能永遠開啟，不在這裡：排座、標籤、座位表、抽離、下載與防呆提示。設定只存在這台電腦的設定檔，不上傳。</More></div>
      {list.map((f) => {
        const on = doc.settings.features?.[f.id] === true;
        return (
          <div key={f.id} class={`featrow${on ? ' on' : ''}`}>
            <div class="fi">
              <div class="row" style="gap:8px"><b>{f.name}</b>{f.scope === 'bcct' && <Badge>會考專用</Badge>}<Badge>預設：關</Badge></div>
              <p class="small muted">{f.desc}</p>
            </div>
            <Switch label="啟用" ariaLabel={`啟用${f.name}`} checked={on} onText="已開啟" offText="未開啟" onChange={(v) => onChange({ ...doc, settings: withFeature(doc.settings, f.id, v) })} />
          </div>
        );
      })}
    </div>
  );
}
