/**
 * #756（D240）：學測英聽那節，沒參加的人（未參加者、全科缺考者）抽離到預備教室自習，不與考英聽的考生同室（D135⑥）。
 * 去處從排座結果（班級座位、抽離紀錄）讀，不靠引擎自己的計數。全部假資料。
 */
import { describe, expect, it } from 'vitest';
import { studentCode } from '../data';
import { isListeningSubject } from '../core/marks';
import { gsatDoc } from './reconcileFixtures';
import { examEntries, examResult, isStale, seatableEntries, seatingInputOf } from './seating';
import { seatingVersion } from '../core/run';
import { studyCapacity } from './capacity';
import { reconcile } from './reconcile';

describe('#756 學測英聽未參加者抽離自習（D240）', () => {
  const { doc, exam } = gsatDoc({ absentRoster: 2 });
  const listen = exam.subjects.find(isListeningSubject)!;
  const result = examResult(doc, exam)!;
  const takes = new Map(examEntries(doc, exam).map((e) => [studentCode(e.classNo, e.seatNo), e.subjectIds.includes(listen.id)]));
  const everyone = seatableEntries(doc, exam).map((e) => studentCode(e.classNo, e.seatNo));
  const nonTakers = everyone.filter((c) => !takes.get(c));

  it('夾具有英聽，且有 6 位沒參加的人', () => {
    expect(listen).toBeTruthy();
    expect(nonTakers.length).toBe(6);
  });

  it('英聽那節：沒參加的人抽離到預備教室自習，考英聽的人留在原班', () => {
    const det = result.detaches.filter((d) => d.subjectId === listen.id);
    expect(det.map((d) => d.code).sort()).toEqual([...nonTakers].sort());
    expect(det.every((d) => d.purpose === 'study')).toBe(true);
    const reserve = new Set(doc.settings.classrooms.filter((r) => r.kind === 'reserve').map((r) => r.id));
    expect(det.every((d) => reserve.has(d.roomId))).toBe(true);
  });

  it('英聽那節沒有任何一間教室同時有人考試、有人自習', () => {
    const det = new Map(result.detaches.filter((d) => d.subjectId === listen.id).map((d) => [d.code, d]));
    const byRoom = new Map<string, Set<string>>();
    for (const code of everyone) {
      const d = det.get(code);
      const rooms = d ? [d.roomId] : result.assignments.filter((a) => a.code === code).map((a) => a.classroomId);
      expect(rooms.length, code).toBe(1);
      const kind = takes.get(code) ? 'exam' : 'study';
      byRoom.set(rooms[0]!, (byRoom.get(rooms[0]!) ?? new Set()).add(kind));
    }
    expect([...byRoom].filter(([, k]) => k.size > 1).map(([id]) => id)).toEqual([]);
  });

  it('自習容量把英聽那節的 6 人算進預備教室，排座結果不過期、對帳沒有紅燈', () => {
    const cap = studyCapacity(doc, exam);
    const g = cap.groups.find((x) => x.key.split('+').includes(listen.id));
    expect(g?.studyCount).toBe(6);
    expect(isStale(doc, exam)).toBe(false);
    const r = reconcile(doc, exam);
    if (r.state !== 'ready') throw new Error(r.state);
    expect(r.checks.filter((c) => c.light === 'fail').map((c) => `${c.id} ${c.summary}`)).toEqual([]);
  });

  it('版本碼：只有真的有人沒有英聽時才變，舊的排座結果要重排一次；沒有這種人的考試版本碼與舊版相同', () => {
    const now = '2026-12-15T00:00:00Z';
    const withFlag = seatingInputOf(doc, exam, now);
    const { listeningStudy: _l, ...old } = withFlag;
    expect(withFlag.listeningStudy).toBe(true);
    expect(seatingVersion(withFlag)).not.toBe(seatingVersion(old));
    const full = gsatDoc();
    const f = seatingInputOf(full.doc, full.exam, now);
    const { listeningStudy: _f, ...fOld } = f;
    expect(seatingVersion(f)).toBe(seatingVersion(fOld));
  });
});
