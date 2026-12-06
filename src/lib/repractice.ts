/**
 * 溫故重煉場（Mistake Re-Practice）純邏輯模組：
 * - 抽題與上限控管（每場最多 8 題；依錯題次數高→低、最後失誤時間新→舊排序，場內洗牌）
 * - 狀態機（idle/inQuestion → correct | missed → next | retry → summary），與戰鬥計分／體力／排行榜完全隔離
 * - 熟記連勝封頂 1/2：唯有首次作答即對才可推進至 1；錯過或看正解後「再練本題」不推進 streak
 */
import type { Question } from '../../types';
import type { StoredMistakeItem } from './mistakeNotebook';

export const REPRACTICE_MAX_QUESTIONS = 8;

export type RepracticePhase = 'empty' | 'inQuestion' | 'correct' | 'missed' | 'summary';

export interface RepracticeQuestionResult {
  key: string;
  levelId: number;
  question: string;
  answerDisplay: string;
  firstTryCorrect: boolean;
  streakAfter: number;
}

export interface RepracticeSession {
  phase: RepracticePhase;
  items: StoredMistakeItem[];
  index: number;
  currentMissedBefore: boolean;
  results: RepracticeQuestionResult[];
}

/** 從手札挑選本場重煉題目（可選指定關卡），最多 REPRACTICE_MAX_QUESTIONS 題，並於場內洗牌 */
export function selectRepracticeItems(
  allItems: readonly StoredMistakeItem[],
  levelId?: number | null,
  maxCount: number = REPRACTICE_MAX_QUESTIONS,
  rng: () => number = Math.random
): StoredMistakeItem[] {
  const filtered =
    levelId != null ? allItems.filter((item) => item.levelId === levelId) : allItems.slice();

  const prioritized = filtered
    .slice()
    .sort((a, b) => (b.missCount - a.missCount) || (b.lastMissedAt - a.lastMissedAt))
    .slice(0, Math.max(0, maxCount));

  for (let i = prioritized.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [prioritized[i], prioritized[j]] = [prioritized[j], prioritized[i]];
  }
  return prioritized;
}

/** 將手札項目對應回完整 Question（含 20 格干擾字盤面）；若題庫改版找不到原題則安全建構替代題 */
export function resolveRepracticeQuestion(
  item: StoredMistakeItem,
  bank: readonly Question[],
  buildBoard: (q: Question) => string[]
): Question {
  const normalized = item.question.trim();
  const matched = bank.find((q) => q.question.trim() === normalized);
  if (matched) {
    return {
      ...matched,
      options: buildBoard(matched),
    };
  }

  const parsedAnswers = item.answerDisplay
    .split(' ／ ')
    .map((s) => s.trim())
    .filter(Boolean);
  const primary = parsedAnswers[0] ?? item.answerDisplay.trim();
  const fallback: Question = {
    id: item.levelId,
    type: item.type,
    question: item.question,
    answer: primary,
    answers: parsedAnswers.length > 0 ? parsedAnswers : [primary],
    prefill: [],
    options: [],
  };
  return {
    ...fallback,
    options: buildBoard(fallback),
  };
}

export function createRepracticeSession(items: readonly StoredMistakeItem[]): RepracticeSession {
  if (items.length === 0) {
    return {
      phase: 'empty',
      items: [],
      index: 0,
      currentMissedBefore: false,
      results: [],
    };
  }
  return {
    phase: 'inQuestion',
    items: items.slice(),
    index: 0,
    currentMissedBefore: false,
    results: [],
  };
}

export interface SubmitOutcome {
  session: RepracticeSession;
  shouldAdvanceStreak: boolean;
  shouldResetStreak: boolean;
}

/** 紀錄當前題目提交結果，回傳新狀態與是否應讀寫手札 streak */
export function recordRepracticeSubmit(
  session: RepracticeSession,
  isCorrect: boolean
): SubmitOutcome {
  if (session.phase !== 'inQuestion') {
    return { session, shouldAdvanceStreak: false, shouldResetStreak: false };
  }
  const current = session.items[session.index];
  if (!current) {
    return { session, shouldAdvanceStreak: false, shouldResetStreak: false };
  }

  const upsertResult = (firstTryCorrect: boolean, streakAfter: number): RepracticeQuestionResult[] => {
    const entry: RepracticeQuestionResult = {
      key: current.key,
      levelId: current.levelId,
      question: current.question,
      answerDisplay: current.answerDisplay,
      firstTryCorrect,
      streakAfter,
    };
    const existingIdx = session.results.findIndex((r) => r.key === current.key);
    if (existingIdx < 0) return [...session.results, entry];
    // 已曾失誤過的題目保持首次答錯紀錄，不被重試答對覆寫為首次答對
    return session.results;
  };

  if (isCorrect) {
    const firstTryCorrect = !session.currentMissedBefore;
    return {
      session: {
        ...session,
        phase: 'correct',
        results: upsertResult(firstTryCorrect, firstTryCorrect ? 1 : 0),
      },
      shouldAdvanceStreak: firstTryCorrect,
      shouldResetStreak: false,
    };
  }

  return {
    session: {
      ...session,
      phase: 'missed',
      currentMissedBefore: true,
      results: upsertResult(false, 0),
    },
    shouldAdvanceStreak: false,
    shouldResetStreak: true,
  };
}

export function retryRepracticeQuestion(session: RepracticeSession): RepracticeSession {
  if (session.phase !== 'missed') return session;
  return {
    ...session,
    phase: 'inQuestion',
  };
}

export function advanceRepracticeQuestion(session: RepracticeSession): RepracticeSession {
  if (session.phase !== 'correct' && session.phase !== 'missed') return session;
  const nextIndex = session.index + 1;
  if (nextIndex >= session.items.length) {
    return {
      ...session,
      phase: 'summary',
      currentMissedBefore: false,
    };
  }
  return {
    ...session,
    phase: 'inQuestion',
    index: nextIndex,
    currentMissedBefore: false,
  };
}

export function finishRepracticeEarly(session: RepracticeSession): RepracticeSession {
  if (session.phase === 'empty' || session.phase === 'summary') return session;
  return {
    ...session,
    phase: 'summary',
    currentMissedBefore: false,
  };
}
