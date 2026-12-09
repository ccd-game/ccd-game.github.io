import { describe, expect, it } from 'vitest';
import {
  MISTAKE_STORAGE_KEY,
  MAX_STORED_MISTAKES,
  calcAccuracyPct,
  clearLevelMistakes,
  formatDurationSec,
  formatQuestionAnswer,
  getMistakesForLevel,
  loadMistakeNotebook,
  markMasteredInNotebook,
  markPracticeProgressInNotebook,
  recordMistakeInNotebook,
  upsertBattleMistake,
  type StorageLike,
} from './mistakeNotebook';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
  };
}

describe('mistakeNotebook（溫故手札與戰績工具）', () => {
  it('formatQuestionAnswer 會拼接預填格並以全形斜線分隔多解', () => {
    expect(
      formatQuestionAnswer({
        answer: '[以…]為恥/感到羞恥',
        answers: ['為恥', '感到羞恥'],
        prefill: ['以', '…'],
      })
    ).toBe('以…為恥 ／ 以…感到羞恥');

    expect(
      formatQuestionAnswer({
        answer: '讚美/嘉許',
        answers: ['讚美', '嘉許'],
        prefill: [],
      })
    ).toBe('讚美 ／ 嘉許');
  });

  it('formatDurationSec 正確格式化秒與分秒', () => {
    expect(formatDurationSec(42_540)).toBe('42.5 秒');
    expect(formatDurationSec(72_000)).toBe('1 分 12 秒');
    expect(formatDurationSec(125_000)).toBe('2 分 05 秒');
    expect(formatDurationSec(NaN)).toBe('—');
  });

  it('calcAccuracyPct 處理零作答與一般比例', () => {
    expect(calcAccuracyPct(0, 0)).toBeNull();
    expect(calcAccuracyPct(8, 0)).toBe(100);
    expect(calcAccuracyPct(6, 2)).toBe(75);
  });

  it('upsertBattleMistake 同題去重並累加失誤與超時標記', () => {
    const q = {
      type: '語譯' as const,
      question: '「僇人」的意思是？',
      answer: '受過刑辱的人',
      answers: ['受過刑辱的人'],
    };
    const a = upsertBattleMistake([], 2, q, false);
    expect(a).toHaveLength(1);
    expect(a[0].wrongCount).toBe(1);
    expect(a[0].timedOut).toBe(false);

    const b = upsertBattleMistake(a, 2, q, true);
    expect(b).toHaveLength(1);
    expect(b[0].wrongCount).toBe(2);
    expect(b[0].timedOut).toBe(true);
  });

  it('recordMistakeInNotebook → getMistakesForLevel → markMasteredInNotebook 完整學習閉環', () => {
    const store = createMemoryStorage();
    const q1 = { type: '語譯' as const, question: '「施施而行」的「施施」', answer: '緩慢行走的樣子', answers: ['緩慢行走的樣子'] };
    const q2 = { type: '背誦' as const, question: '心凝形釋，____', answer: '與萬化冥合', answers: ['與萬化冥合'] };

    recordMistakeInNotebook(2, q1, store, 1000);
    recordMistakeInNotebook(2, q2, store, 2000);
    recordMistakeInNotebook(2, q2, store, 3000); // q2 錯 2 次應排前

    const level2 = getMistakesForLevel(2, store);
    expect(level2.map(i => i.question)).toEqual([q2.question, q1.question]);
    expect(level2[0].missCount).toBe(2);

    // 須連續 2 次首次答對才自動移出溫故手札（decision-003-005）
    expect(markMasteredInNotebook(2, q2.question, store)).toBe(false);
    expect(getMistakesForLevel(2, store)[0].masteryStreak).toBe(1);
    expect(markMasteredInNotebook(2, q2.question, store)).toBe(true);
    expect(markMasteredInNotebook(2, q2.question, store)).toBe(false);
    expect(getMistakesForLevel(2, store).map(i => i.question)).toEqual([q1.question]);

    // 清空關卡手札不影響其他關卡
    recordMistakeInNotebook(6, { type: '內容', question: '君子成人之美', answer: '不成人之惡', answers: ['不成人之惡'] }, store, 4000);
    clearLevelMistakes(2, store);
    expect(getMistakesForLevel(2, store)).toEqual([]);
    expect(getMistakesForLevel(6, store)).toHaveLength(1);
  });

  it('損毀 JSON 或超過上限時安全降級並裁切', () => {
    const store = createMemoryStorage();
    store.setItem(MISTAKE_STORAGE_KEY, '{broken json');
    expect(loadMistakeNotebook(store)).toEqual([]);

    for (let i = 0; i < MAX_STORED_MISTAKES + 15; i++) {
      recordMistakeInNotebook(2, { type: '語譯', question: `題目_${i}`, answer: `答_${i}`, answers: [`答_${i}`] }, store, i + 1);
    }
    expect(loadMistakeNotebook(store)).toHaveLength(MAX_STORED_MISTAKES);
  });

  it('重煉場 markPracticeProgressInNotebook：最多推至 1/2，不可在此消記，錯則歸零', () => {
    const store = createMemoryStorage();
    recordMistakeInNotebook(2, { type: '語譯', question: '「施施」解作？', answer: '緩慢行走的樣子', answers: ['緩慢行走的樣子'] }, store, 1000);

    // 首次作答即對：0 -> 1
    expect(markPracticeProgressInNotebook(2, '「施施」解作？', true, store)).toBe(1);
    expect(getMistakesForLevel(2, store)[0].masteryStreak).toBe(1);

    // 再次於重煉場首次答對：仍維持 1（封頂 1/2，不得消記）
    expect(markPracticeProgressInNotebook(2, '「施施」解作？', true, store)).toBe(1);
    expect(getMistakesForLevel(2, store)).toHaveLength(1);
    expect(getMistakesForLevel(2, store)[0].masteryStreak).toBe(1);

    // 重煉場答錯或看正解：重置為 0
    expect(markPracticeProgressInNotebook(2, '「施施」解作？', false, store)).toBe(0);
    expect(getMistakesForLevel(2, store)[0].masteryStreak).toBe(0);

    // 回到實戰（markMasteredInNotebook）才可由 1 -> 2 完成消記
    expect(markPracticeProgressInNotebook(2, '「施施」解作？', true, store)).toBe(1);
    expect(markMasteredInNotebook(2, '「施施」解作？', store)).toBe(true);
    expect(getMistakesForLevel(2, store)).toEqual([]);
  });
});
