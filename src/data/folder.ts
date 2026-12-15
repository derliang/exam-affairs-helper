/**
 * 資料夾內容的讀寫（一次模擬考一個子資料夾，D2）。
 *
 * 版面：
 *   settings.json            Settings（D61）
 *   roster-senior.json       高中部學生名單（D62）
 *   roster-junior.json       國中部學生名單
 *   roster-year.json         作用中名單所屬學年度（#208；舊資料夾沒有）
 *   years/<學年>/roster.json 其他學年度的名單與班級（#208）
 *   exams/<id>/exam.json     ExamConfig
 *   exams/<id>/entries.json  考試名單 ExamEntry[]（D63）
 *   exams/<id>/diffs.json    名單比對的處理結果 RosterDiff[]
 *   exams/<id>/overrides.json 個別覆寫（獨立檔案，D23）
 *   exams/<id>/result.json   排座結果 SeatingResult（D22）
 *   makeup/<id>/session.json 補考場次（K2，D113）：設定、匯入結果、教室、考程
 *
 * 每次覆寫前先把仍然完好的舊檔留成 <檔名>.bak；主檔損壞時自動改讀 .bak 並回報警告。
 */
import type { DirFS } from './dirfs';
import { decode, encode } from './envelope';
import { withRoomDivisions } from './helpers';
import type { DecodeError } from './envelope';
import type {
  Division,
  ExamConfig,
  ExamEntry,
  Override,
  RosterDiff,
  SeatingResult,
  Settings,
  Student,
} from './types';
import type { Doc } from '../ui/store';
import type { YearData } from '../ui/rosterYears';
import { reviveSession, type MakeupSession } from '../ui/makeup/session';

export class StorageError extends Error {
  constructor(
    public file: string,
    public reason: DecodeError,
    message: string,
  ) {
    super(`${file}：${message}`);
    this.name = 'StorageError';
  }
}

export interface Loaded<T> {
  data: T;
  /** 主檔損壞、改用備份時的說明 */
  warning?: string;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isArr = (v: unknown): v is unknown[] => Array.isArray(v);
const isSettings = (v: unknown): v is Settings => isObj(v) && isArr(v.classes) && isArr(v.classrooms);
const isStudents = (v: unknown): v is Student[] =>
  isArr(v) && v.every((s) => isObj(s) && typeof s.classNo === 'number' && typeof s.seatNo === 'number' && typeof s.name === 'string');
const isExam = (v: unknown): v is ExamConfig =>
  isObj(v) && typeof v.id === 'string' && typeof v.name === 'string' && isArr(v.subjects);
const isList = <T>(v: unknown): v is T[] => isArr(v);
const isResult = (v: unknown): v is SeatingResult => isObj(v) && typeof v.examId === 'string' && isArr(v.assignments);

/** 讀一個 JSON 檔；不存在回 null；損壞則試 .bak，都不行就丟 StorageError */
export async function readFile<T>(
  fs: DirFS,
  path: string,
  validate: (v: unknown) => v is T,
): Promise<Loaded<T> | null> {
  const text = await fs.readText(path);
  if (text === null) return null;
  const main = decode(text, validate);
  if (main.ok) return { data: main.data };
  // 主檔來自較新版本的程式：不可退回讀舊備份，否則下次存檔會用舊資料蓋掉較新的主檔
  if (main.reason === 'newer-version') throw new StorageError(path, main.reason, main.message);
  const bakText = await fs.readText(`${path}.bak`);
  if (bakText !== null) {
    const bak = decode(bakText, validate);
    if (bak.ok) return { data: bak.data, warning: `${path} 已損壞（${main.message}），已改用備份` };
  }
  throw new StorageError(path, main.reason, main.message);
}

/** 寫一個 JSON 檔；覆寫前先備份仍然完好的舊檔 */
export async function writeFile(fs: DirFS, path: string, data: unknown): Promise<void> {
  const next = encode(data);
  const old = await fs.readText(path);
  if (old !== null && old !== next && decode(old).ok) await fs.writeText(`${path}.bak`, old);
  if (old !== next) await fs.writeText(path, next);
}

const rosterPath = (d: Division) => `roster-${d}.json`;
/** 學年度分存（#208）：作用中學年度、其他學年度的名單與班級 */
const ROSTER_YEAR_PATH = 'roster-year.json';
const yearPath = (y: string) => `years/${y}/roster.json`;
const isYearKey = (y: string) => /^\d{2,3}$/.test(y);
const isRosterYear = (v: unknown): v is { year: number } => isObj(v) && typeof v.year === 'number';
const isYearData = (v: unknown): v is YearData =>
  isObj(v) && isObj(v.rosters) && isStudents(v.rosters.senior) && isStudents(v.rosters.junior) && isArr(v.classes);
const examDir = (id: string) => `exams/${id}`;
const makeupPath = (id: string) => `makeup/${id}/session.json`;
const isMakeup = (v: unknown): v is MakeupSession =>
  isObj(v) && typeof v.id === 'string' && typeof v.name === 'string' && isArr(v.days) && isObj(v.gradeDay) && isArr(v.rooms);

const emptySettings = (): Settings => ({
  schoolName: '',
  headerText: '',
  defaultLabelPaper: 'B4',
  classes: [],
  classrooms: [],
});

/** 檢查檔名不含路徑跳脫（考試 id 會成為資料夾名稱） */
export function assertSafeId(id: string): void {
  if (!/^[\w\-一-鿿]+$/.test(id)) throw new Error(`不合法的考試代碼：${id}`);
}

export async function loadDoc(fs: DirFS): Promise<Loaded<Doc>> {
  const warnings: string[] = [];
  const note = <T>(l: Loaded<T> | null): T | null => {
    if (l?.warning) warnings.push(l.warning);
    return l ? l.data : null;
  };
  const settings = note(await readFile(fs, 'settings.json', isSettings)) ?? emptySettings();
  const senior = note(await readFile(fs, rosterPath('senior'), isStudents)) ?? [];
  const junior = note(await readFile(fs, rosterPath('junior'), isStudents)) ?? [];
  const ry = note(await readFile(fs, ROSTER_YEAR_PATH, isRosterYear));
  const otherYears: Record<string, YearData> = {};
  for (const y of await fs.listDirs('years')) {
    if (!isYearKey(y)) continue;
    const d = note(await readFile(fs, yearPath(y), isYearData));
    if (d) otherYears[y] = d;
  }
  const exams: ExamConfig[] = [];
  for (const id of await fs.listDirs('exams')) {
    const e = note(await readFile(fs, `${examDir(id)}/exam.json`, isExam));
    if (!e) continue;
    // 資料夾名稱與內容的 id 不符（雲端同步衝突產生「exam-1 (1)」、手動複製改名）：不載入，免得讀錯檔或出現兩場同一考試；檔案原樣保留
    if (e.id !== id) {
      warnings.push(`exams/${id} 的資料夾名稱和內容不符（可能是雲端同步產生的副本），沒有載入；檔案原樣保留`);
      continue;
    }
    exams.push(e);
  }
  exams.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const makeups: MakeupSession[] = [];
  for (const id of await fs.listDirs('makeup')) {
    const m = note(await readFile(fs, makeupPath(id), isMakeup));
    if (m) makeups.push(reviveSession(m));
  }
  makeups.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const examFiles: NonNullable<Doc['examFiles']> = {};
  for (const e of exams) {
    const files: Partial<ExamFiles> = {};
    for (const key of EXAM_FILE_KEYS) {
      const v = note(await loadExamFile(fs, e.id, key));
      if (v) (files as Record<string, unknown>)[key] = v;
    }
    if (Object.keys(files).length) examFiles[e.id] = files;
  }
  const doc: Doc = { settings: withRoomDivisions(settings, exams), rosters: { senior, junior }, exams };
  if (ry) doc.rosterYear = ry.year;
  if (Object.keys(otherYears).length) doc.otherYears = otherYears;
  if (Object.keys(examFiles).length) doc.examFiles = examFiles;
  if (makeups.length) doc.makeups = makeups;
  return warnings.length ? { data: doc, warning: warnings.join('；') } : { data: doc };
}

const EXAM_FILES = ['exam.json', 'entries.json', 'diffs.json', 'overrides.json', 'result.json'];

/** 這個考試資料夾是不是「被刪除的那場考試」本身：內容的 id 和資料夾名稱相符（或讀不到內容）才清掉；
 *  名稱不符的副本（同步衝突、手動複製）不是程式建立的，不可刪 */
async function isOwnExamDir(fs: DirFS, id: string): Promise<boolean> {
  const text = await fs.readText(`${examDir(id)}/exam.json`);
  if (text === null) return true;
  const d = decode(text, isExam);
  return !d.ok || d.data.id === id;
}

export async function saveDoc(fs: DirFS, doc: Doc): Promise<void> {
  await writeFile(fs, 'settings.json', doc.settings);
  await writeFile(fs, rosterPath('senior'), doc.rosters.senior);
  await writeFile(fs, rosterPath('junior'), doc.rosters.junior);
  if (doc.rosterYear !== undefined) await writeFile(fs, ROSTER_YEAR_PATH, { year: doc.rosterYear });
  const years = Object.keys(doc.otherYears ?? {});
  for (const y of years) await writeFile(fs, yearPath(y), doc.otherYears![y]);
  for (const y of await fs.listDirs('years')) {
    if (years.includes(y)) continue;
    await fs.remove(yearPath(y));
    await fs.remove(`${yearPath(y)}.bak`);
  }
  const keep = new Set<string>();
  for (const e of doc.exams) {
    assertSafeId(e.id);
    keep.add(e.id);
    await writeFile(fs, `${examDir(e.id)}/exam.json`, e);
    // 考試名單、比對、覆寫、排座結果：有就寫，沒有（例如復原到排座前）就移除主檔（備份保留）
    const files = doc.examFiles?.[e.id] ?? {};
    for (const key of EXAM_FILE_KEYS) {
      const v = files[key];
      if (v !== undefined) await writeFile(fs, `${examDir(e.id)}/${key}.json`, v);
      else await fs.remove(`${examDir(e.id)}/${key}.json`);
    }
  }
  // 被刪除的模擬考：移除其檔案（含備份）
  for (const id of await fs.listDirs('exams')) {
    if (keep.has(id) || !(await isOwnExamDir(fs, id))) continue;
    for (const f of EXAM_FILES) {
      await fs.remove(`${examDir(id)}/${f}`);
      await fs.remove(`${examDir(id)}/${f}.bak`);
    }
  }
  const mkKeep = new Set<string>();
  for (const m of doc.makeups ?? []) {
    assertSafeId(m.id);
    mkKeep.add(m.id);
    await writeFile(fs, makeupPath(m.id), m);
  }
  for (const id of await fs.listDirs('makeup')) {
    if (mkKeep.has(id)) continue;
    await fs.remove(makeupPath(id));
    await fs.remove(`${makeupPath(id)}.bak`);
  }
}

const REMOVED = Symbol('removed');

/**
 * 增量存檔（#72）：與 saveDoc 寫出的內容完全相同，但記住「這個資料夾每個檔案上次成功寫入的資料物件」，
 * 以參照比對（Doc 是不可變更新，沒動的部分參照不變）跳過沒變的檔案，不再每次讀回、編碼、比對全部檔案。
 * - 第一次呼叫沒有任何記錄，等同完整 saveDoc（落盤的基準仍是磁碟內容）。
 * - 記錄只在該檔寫入成功後才更新；中途失敗時已寫的不重寫、未寫的下次補上（#58 佇列重試語意不變）。
 * - 只有考試代碼集合變了才掃描 exams/ 清掉被刪考試的檔案。
 * 一個資料夾用一個 saver（換資料夾就建新的）。
 */
export function createIncrementalSaver(fs: DirFS): (doc: Doc) => Promise<void> {
  const written = new Map<string, unknown>();
  let scannedIds: string | null = null;
  let scannedYears = false;
  let scannedMakeups: string | null = null;
  const put = async (path: string, data: unknown) => {
    if (written.get(path) === data) return;
    await writeFile(fs, path, data);
    written.set(path, data);
  };
  const drop = async (path: string) => {
    if (written.get(path) === REMOVED) return;
    await fs.remove(path);
    written.set(path, REMOVED);
  };
  return async (doc) => {
    await put('settings.json', doc.settings);
    await put(rosterPath('senior'), doc.rosters.senior);
    await put(rosterPath('junior'), doc.rosters.junior);
    if (doc.rosterYear !== undefined) await put(ROSTER_YEAR_PATH, { year: doc.rosterYear });
    const years = Object.keys(doc.otherYears ?? {});
    for (const y of years) await put(yearPath(y), doc.otherYears![y]);
    // 學年度被合併或移除：只在曾經寫過、或第一次存檔時才掃描，沒變動時不碰磁碟
    const had = [...written.keys()].filter((p) => /^years\//.test(p) && written.get(p) !== REMOVED).map((p) => p.split('/')[1]!);
    const gone = new Set(had.filter((y) => !years.includes(y)));
    if (!scannedYears) { for (const y of await fs.listDirs('years')) if (!years.includes(y)) gone.add(y); scannedYears = true; }
    for (const y of gone) { await drop(yearPath(y)); await fs.remove(`${yearPath(y)}.bak`); }
    const keep = new Set<string>();
    for (const e of doc.exams) {
      assertSafeId(e.id);
      keep.add(e.id);
      await put(`${examDir(e.id)}/exam.json`, e);
      const files = doc.examFiles?.[e.id] ?? {};
      for (const key of EXAM_FILE_KEYS) {
        const v = files[key];
        if (v !== undefined) await put(`${examDir(e.id)}/${key}.json`, v);
        else await drop(`${examDir(e.id)}/${key}.json`);
      }
    }
    // 補考場次（K2）：一場一個 session.json；被刪除的場次移除檔案與備份
    const mkKeep = new Set<string>();
    for (const m of doc.makeups ?? []) {
      assertSafeId(m.id);
      mkKeep.add(m.id);
      await put(makeupPath(m.id), m);
    }
    const mkIds = [...mkKeep].sort().join('\n');
    if (mkIds !== scannedMakeups) {
      for (const id of await fs.listDirs('makeup')) {
        if (mkKeep.has(id)) continue;
        await fs.remove(makeupPath(id));
        await fs.remove(`${makeupPath(id)}.bak`);
      }
      for (const p of [...written.keys()]) {
        const m = /^makeup\/([^/]+)\//.exec(p);
        if (m && !mkKeep.has(m[1]!)) written.delete(p);
      }
      scannedMakeups = mkIds;
    }
    const ids = [...keep].sort().join('\n');
    if (ids === scannedIds) return;
    for (const id of await fs.listDirs('exams')) {
      if (keep.has(id) || !(await isOwnExamDir(fs, id))) continue;
      for (const f of EXAM_FILES) {
        await fs.remove(`${examDir(id)}/${f}`);
        await fs.remove(`${examDir(id)}/${f}.bak`);
      }
    }
    // 被刪考試的記錄作廢（之後復原回來要重寫）
    for (const p of [...written.keys()]) {
      const m = /^exams\/([^/]+)\//.exec(p);
      if (m && !keep.has(m[1]!)) written.delete(p);
    }
    scannedIds = ids;
  };
}

/** 一次模擬考底下的其他檔案 */
export interface ExamFiles {
  entries: ExamEntry[];
  diffs: RosterDiff[];
  overrides: Override[];
  result: SeatingResult;
}
type ExamFileKey = keyof ExamFiles;
const EXAM_FILE_KEYS: readonly ExamFileKey[] = ['entries', 'diffs', 'overrides', 'result'];
const validators: { [K in ExamFileKey]: (v: unknown) => v is ExamFiles[K] } = {
  entries: isList<ExamEntry>,
  diffs: isList<RosterDiff>,
  overrides: isList<Override>,
  result: isResult,
};

export async function loadExamFile<K extends ExamFileKey>(
  fs: DirFS,
  examId: string,
  key: K,
): Promise<Loaded<ExamFiles[K]> | null> {
  assertSafeId(examId);
  return readFile(fs, `${examDir(examId)}/${key}.json`, validators[key]);
}

export async function saveExamFile<K extends ExamFileKey>(
  fs: DirFS,
  examId: string,
  key: K,
  data: ExamFiles[K],
): Promise<void> {
  assertSafeId(examId);
  await writeFile(fs, `${examDir(examId)}/${key}.json`, data);
}
