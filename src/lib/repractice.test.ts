import { describe, expect, it } from 'vitest';
import type { Question } from '../../types';
import type { StoredMistakeItem } from './mistakeNotebook';
import {
  REPRACTICE_MAX_QUESTIONS,
  advanceRepracticeQuestion,
  createRepracticeSession,
  finishRepracticeEarly,
  recordRepracticeSubmit,
  resolveRepracticeQuestion,
  retryRepracticeQuestion,
  selectRepracticeItems,
} from './repractice';

const makeItem = (i: number, levelId = 2, missCount = 1, lastMissedAt = 1000): StoredMistakeItem => ({
  key: `${levelId}::題_${i}`,
  levelId,
  type: '語譯',
  question: `題_${i}`,
  answerDisplay: `答${i}`,
  missCount,
  lastMissedAt,
  masteryStreak: 0,
});

describe('selectRepracticeItems：抽題、關卡過濾、8 題上限與排序', () => {
  it('依錯題次數多→少、時間新→舊挑前 8 題', () => {
    const items = Array.from({ length: 12 }, (_, i) =>
      makeItem(i + 1, 2, i === 11 ? 5 : i === 9 ? 3 : 1, (i + 1) * 100)
    );
    // 固定 rng = () => 0.9999 時，Fisher-Yates 每輪與自己交換，保留排序後序
    const picked = selectRepracticeItems(items, null, REPRACTICE_MAX_QUESTIONS, () => 0.9999);
    expect(picked).toHaveLength(8);
    expect(picked[0].question).toBe('題_12');
    expect(picked[1].question).toBe('題_10');
    expect(picked.some((p) => p.question === '題_1')).toBe(false);
  });

  it('指定 levelId 時只抽該關卡錯題', () => {
    const items = [makeItem(1, 2, 3), makeItem(2, 6, 5), makeItem(3, 2, 1)];
    const picked = selectRepracticeItems(items, 2, 8, () => 0.5);
    expect(picked).toHaveLength(2);
    expect(picked.every((p) => p.levelId === 2)).toBe(true);
  });
});

describe('resolveRepracticeQuestion：對應題庫或安全降級', () => {
  const bank: Question[] = [
    {
      id: 2,
      type: '語譯',
      question: '「施施」解作？',
      answer: '緩慢行走的樣子',
      answers: ['緩慢行走的樣子'],
      prefill: [],
      options: [],
    },
  ];
  const fakeBoard = (q: Question) => [...Array.from(q.answer), '之', '乎', '者', '也'];

  it('命中題庫原題並產生 20 格結構選項', () => {
    const resolved = resolveRepracticeQuestion(
      { ...makeItem(1, 2), question: '「施施」解作？', answerDisplay: '緩慢行走的樣子' },
      bank,
      fakeBoard
    );
    expect(resolved.answer).toBe('緩慢行走的樣子');
    expect(resolved.options.length).toBeGreaterThanOrEqual(7);
  });

  it('題庫未命中時以 answerDisplay 安全建立替代題', () => {
    const resolved = resolveRepracticeQuestion(
      { ...makeItem(99, 3), question: '已修訂題幹', answerDisplay: '同音異義 ／ 一詞多義' },
      bank,
      fakeBoard
    );
    expect(resolved.answer).toBe('同音異義');
    expect(resolved.answers).toEqual(['同音異義', '一詞多義']);
  });
});

describe('RepracticeSession 狀態機：首次答對推 1/2；看正解後重練不推 streak', () => {
  it('空手札進入 empty 狀態', () => {
    expect(createRepracticeSession([]).phase).toBe('empty');
  });

  it('首次答對推進 streak；先錯看正解再重練答對不推進 streak；末題進 summary', () => {
    const q1 = makeItem(1, 2);
    const q2 = makeItem(2, 2);
    let session = createRepracticeSession([q1, q2]);
    expect(session.phase).toBe('inQuestion');

    // 第一題首次答對 -> 應推進 streak
    const s1 = recordRepracticeSubmit(session, true);
    expect(s1.shouldAdvanceStreak).toBe(true);
    expect(s1.shouldResetStreak).toBe(false);
    expect(s1.session.phase).toBe('correct');
    expect(s1.session.results[0]).toMatchObject({ firstTryCorrect: true, streakAfter: 1 });

    // 進第二題
    session = advanceRepracticeQuestion(s1.session);
    expect(session.phase).toBe('inQuestion');
    expect(session.index).toBe(1);

    // 第二題答錯／空白 -> 進 missed，應重置 streak
    const s2Wrong = recordRepracticeSubmit(session, false);
    expect(s2Wrong.shouldResetStreak).toBe(true);
    expect(s2Wrong.shouldAdvanceStreak).toBe(false);
    expect(s2Wrong.session.phase).toBe('missed');
    expect(s2Wrong.session.results[1]).toMatchObject({ firstTryCorrect: false, streakAfter: 0 });

    // 點「再練本題」並答對 -> 已看過正解，不可再推 streak
    session = retryRepracticeQuestion(s2Wrong.session);
    expect(session.phase).toBe('inQuestion');
    const s2RetryOk = recordRepracticeSubmit(session, true);
    expect(s2RetryOk.shouldAdvanceStreak).toBe(false);
    expect(s2RetryOk.shouldResetStreak).toBe(false);
    expect(s2RetryOk.session.phase).toBe('correct');
    expect(s2RetryOk.session.results[1]).toMatchObject({ firstTryCorrect: false, streakAfter: 0 });

    // 結束最後一題 -> summary
    const end = advanceRepracticeQuestion(s2RetryOk.session);
    expect(end.phase).toBe('summary');
    expect(end.results).toHaveLength(2);
  });

  it('中途提前結束進入 summary', () => {
    const session = createRepracticeSession([makeItem(1, 2), makeItem(2, 2)]);
    const early = finishRepracticeEarly(session);
    expect(early.phase).toBe('summary');
  });
});
