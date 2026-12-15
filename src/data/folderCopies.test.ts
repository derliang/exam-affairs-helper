import { describe, expect, it } from 'vitest';
import { checksum, encode, SCHEMA_VERSION } from './envelope';
import { createMemoryFS } from './dirfs';
import { StorageError, loadDoc, readFile, saveDoc } from './folder';
import type { Doc } from '../ui/store';
import type { ExamConfig } from './types';

const exam = (id: string, at: string): ExamConfig => ({
  id,
  name: `考試${id}`,
  kind: 'gsat',
  division: 'senior',
  semester: 'first',
  subjects: [{ id: 'chi', name: '國文' }],
  markRules: [],
  classroomIds: [],
  labelLayout: { paper: 'B4', cols: 7, rows: 7 },
  createdAt: at,
});

const doc = (exams: ExamConfig[]): Doc => ({
  settings: {
    schoolName: '○○中學',
    headerText: '模擬考',
    defaultLabelPaper: 'B4',
    classes: [{ no: 1, name: '溫', division: 'senior', track: 'science', colorIndex: 1 }],
    classrooms: [{ id: 'r1', name: '第一試場', kind: 'class', rows: 2, depth: 3, seatCount: 5, division: 'senior' }],
  },
  rosters: { senior: [{ classNo: 1, seatNo: 1, name: '測試甲' }], junior: [] },
  exams,
});

describe('資料夾裡的副本（雲端同步衝突、手動複製）', () => {
  it('資料夾名稱和內容的 id 不符：不載入、給提示，存檔時也不刪掉它', async () => {
    const fs = createMemoryFS();
    await saveDoc(fs, doc([exam('e1', '2026-01-01')]));
    // 模擬同步工具產生的副本資料夾「e1 (1)」，內容仍是 e1
    for (const [k, v] of [...fs.files]) if (k.startsWith('exams/e1/')) fs.files.set(k.replace('exams/e1/', 'exams/e1 (1)/'), v);
    const { data, warning } = await loadDoc(fs);
    expect(data.exams.map((e) => e.id)).toEqual(['e1']);
    expect(warning).toContain('e1 (1)');
    await saveDoc(fs, data);
    expect(fs.files.has('exams/e1 (1)/exam.json')).toBe(true);
  });
  it('真的被刪除的考試（名稱與內容相符）存檔時照常清掉', async () => {
    const fs = createMemoryFS();
    await saveDoc(fs, doc([exam('e1', '2026-01-01'), exam('e2', '2026-02-01')]));
    await saveDoc(fs, doc([exam('e1', '2026-01-01')]));
    expect(fs.files.has('exams/e2/exam.json')).toBe(false);
  });
});

describe('較新版本的主檔', () => {
  it('主檔來自較新版本時直接報錯，不退回讀舊的 .bak（免得下次存檔蓋掉較新的資料）', async () => {
    const fs = createMemoryFS();
    fs.files.set('settings.json', `{"schemaVersion":${SCHEMA_VERSION + 1},"checksum":"${checksum('1')}","data":1}`);
    fs.files.set('settings.json.bak', encode({ old: true }));
    await expect(readFile(fs, 'settings.json', (v): v is unknown => true)).rejects.toBeInstanceOf(StorageError);
  });
});
