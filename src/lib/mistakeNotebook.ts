/**
 * 溫故手札（錯題本）與單場戰績模型（純函式，不依賴 React／Firebase）。
 *
 * 學習閉環設計（香港 DSE 十二篇範文溫習）：
 * - 戰鬥中答錯或超時：記錄至本場錯題列表（供勝／敗結算即時查閱正解）並寫入本機溫故手札。
 * - 之後再遇同一題且「首次作答即全對（未曾失誤）」：自動從本機溫故手札移出（已熟記）。
 * - 入陣小視窗（EnterModeModal）若偵測該關尚有錯題，提供一鍵預習入口，不打擾主頁版面。
 */
import type { Question, QuestionType } from '../../types';

export const MISTAKE_STORAGE_KEY = 'ccd_mistake_notebook_v1';
export const MAX_STORED_MISTAKES = 120;
/** 依 decision-003-005：須連續 2 次「本回合零失誤首次答對」方視為真正熟記並自動移出手札 */
export const MASTERY_REQUIRED_STREAK = 2;

export interface BattleMistakeItem {
  /** 關卡＋題文唯一鍵 */
  key: string;
  levelId: number;
  type: QuestionType;
  question: string;
  /** 格式化後的完整正解（已拼接預填格，多解以「 ／ 」分隔） */
  answerDisplay: string;
  /** 本場在這題失誤／超時的次數 */
  wrongCount: number;
  /** 是否曾因超時失血 */
  timedOut: boolean;
}

export interface StoredMistakeItem {
  key: string;
  levelId: number;
  type: QuestionType;
  question: string;
  answerDisplay: string;
  missCount: number;
  lastMissedAt: number;
  /** 連續首次零失誤答對次數（達 MASTERY_REQUIRED_STREAK 自動消記） */
  masteryStreak?: number;
}

export interface BattleSummary {
  /** 通關用時（毫秒；未入帳或調試通關時為 null） */
  timeMs: number | null;
  /** 本場關卡分數（1–1000；未入帳時為 null） */
  clearScore: number | null;
  /** 是否刷新該關個人最佳 */
  isNewBest: boolean;
  /** 本場答對題數 */
  correctCount: number;
  /** 本場答錯／超時總次數 */
  wrongCount: number;
  /** 本場最高連破題數 */
  maxStreak: number;
  /** 本場曾失誤或超時的題目（去重） */
  mistakes: BattleMistakeItem[];
  /** 入陣前是否曾展開手札正解（純紀錄角標，不改分數） */
  preBattleReviewed?: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** 唯一鍵：以關卡編號與題幹正規化文字組合（跨洗牌、跨重載穩定） */
export function mistakeKeyOf(levelId: number, questionText: string): string {
  return `${levelId}::${questionText.trim()}`;
}

/**
 * 格式化題目的完整正解供學生查閱：
 * - 若有預填格（如 ['以', '…']），拼接在每個可接受答案之前（如「以…為恥 ／ 以…感到羞恥」）
 * - 去除重複與空項，保持香港正體標點習慣
 */
export function formatQuestionAnswer(
  q: Pick<Question, 'answer' | 'answers' | 'prefill'>
): string {
  const prefix = (q.prefill ?? []).join('');
  const alts = (q.answers && q.answers.length > 0 ? q.answers : [q.answer])
    .map(s => s.trim())
    .filter(Boolean);
  const unique = Array.from(new Set(alts.map(a => `${prefix}${a}`)));
  return unique.length > 0 ? unique.join(' ／ ') : q.answer.trim();
}

/** 格式化戰鬥耗時（供戰績印牌顯示） */
export function formatDurationSec(timeMs: number): string {
  if (!Number.isFinite(timeMs) || timeMs < 0) return '—';
  const totalSec = timeMs / 1000;
  if (totalSec < 60) {
    return `${totalSec.toFixed(1)} 秒`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${mins} 分 ${secs.toString().padStart(2, '0')} 秒`;
}

/** 計算準確率百分比（0–100 整數；無作答紀錄時回傳 null） */
export function calcAccuracyPct(correctCount: number, wrongCount: number): number | null {
  const total = Math.max(0, correctCount) + Math.max(0, wrongCount);
  if (total === 0) return null;
  return Math.round((Math.max(0, correctCount) / total) * 100);
}

/** 將單次失誤併入本場錯題列表（不改動原陣列） */
export function upsertBattleMistake(
  list: readonly BattleMistakeItem[],
  levelId: number,
  q: Pick<Question, 'type' | 'question' | 'answer' | 'answers' | 'prefill'>,
  timedOut: boolean
): BattleMistakeItem[] {
  const key = mistakeKeyOf(levelId, q.question);
  const idx = list.findIndex(item => item.key === key);
  if (idx >= 0) {
    const prev = list[idx];
    const next = list.slice();
    next[idx] = {
      ...prev,
      wrongCount: prev.wrongCount + 1,
      timedOut: prev.timedOut || timedOut,
    };
    return next;
  }
  return [
    ...list,
    {
      key,
      levelId,
      type: q.type,
      question: q.question,
      answerDisplay: formatQuestionAnswer(q),
      wrongCount: 1,
      timedOut,
    },
  ];
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

const VALID_TYPES = new Set<QuestionType>(['語譯', '背誦', '內容', '作法']);

function isValidStoredItem(v: unknown): v is StoredMistakeItem {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.key === 'string' && o.key.length > 0 &&
    typeof o.levelId === 'number' && Number.isInteger(o.levelId) && o.levelId > 0 &&
    typeof o.type === 'string' && VALID_TYPES.has(o.type as QuestionType) &&
    typeof o.question === 'string' && o.question.length > 0 &&
    typeof o.answerDisplay === 'string' && o.answerDisplay.length > 0 &&
    typeof o.missCount === 'number' && Number.isFinite(o.missCount) && o.missCount >= 1 &&
    typeof o.lastMissedAt === 'number' && Number.isFinite(o.lastMissedAt)
  );
}

export function loadMistakeNotebook(storage: StorageLike | null = defaultStorage()): StoredMistakeItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(MISTAKE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidStoredItem);
  } catch {
    return [];
  }
}

function saveMistakeNotebook(items: readonly StoredMistakeItem[], storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    const trimmed = items
      .slice()
      .sort((a, b) => b.lastMissedAt - a.lastMissedAt)
      .slice(0, MAX_STORED_MISTAKES);
    storage.setItem(MISTAKE_STORAGE_KEY, JSON.stringify(trimmed));
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('ccd-mistakes-changed'));
    }
  } catch {
    // 無痕模式或配額已滿時靜默略過，不影響戰鬥流程
  }
}

/** 記錄一題至本機溫故手札（若已存在則累進錯題次數並更新時間） */
export function recordMistakeInNotebook(
  levelId: number,
  q: Pick<Question, 'type' | 'question' | 'answer' | 'answers' | 'prefill'>,
  storage: StorageLike | null = defaultStorage(),
  nowMs: number = Date.now()
): StoredMistakeItem[] {
  const items = loadMistakeNotebook(storage);
  const key = mistakeKeyOf(levelId, q.question);
  const answerDisplay = formatQuestionAnswer(q);
  const idx = items.findIndex(item => item.key === key);
  const next = items.slice();
  if (idx >= 0) {
    next[idx] = {
      ...next[idx],
      answerDisplay,
      missCount: next[idx].missCount + 1,
      lastMissedAt: nowMs,
      masteryStreak: 0, // 再度答錯即重置熟記連勝
    };
  } else {
    next.push({
      key,
      levelId,
      type: q.type,
      question: q.question,
      answerDisplay,
      missCount: 1,
      lastMissedAt: nowMs,
      masteryStreak: 0,
    });
  }
  saveMistakeNotebook(next, storage);
  return next;
}

/**
 * 學生之後一次答對（本回合無失誤）：推進熟記進度；
 * 連續達 MASTERY_REQUIRED_STREAK（2 次）才真正移出溫故手札，回傳 true 表示已消記。
 */
export function markMasteredInNotebook(
  levelId: number,
  questionText: string,
  storage: StorageLike | null = defaultStorage()
): boolean {
  const items = loadMistakeNotebook(storage);
  const key = mistakeKeyOf(levelId, questionText);
  const idx = items.findIndex(item => item.key === key);
  if (idx < 0) return false;
  const nextStreak = (items[idx].masteryStreak ?? 0) + 1;
  if (nextStreak >= MASTERY_REQUIRED_STREAK) {
    const next = items.filter(item => item.key !== key);
    saveMistakeNotebook(next, storage);
    return true;
  }
  const next = items.slice();
  next[idx] = { ...next[idx], masteryStreak: nextStreak };
  saveMistakeNotebook(next, storage);
  return false;
}

/**
 * 溫故重煉場專用：首次作答即對時最多推到 1；已是 1 則維持；達 2 不在此處消記（消記須在關卡實戰）。
 * 答錯或空白提交（firstTryCorrect === false）時重置 masteryStreak 為 0。回傳更新後的 streak。
 */
export function markPracticeProgressInNotebook(
  levelId: number,
  questionText: string,
  firstTryCorrect: boolean,
  storage: StorageLike | null = defaultStorage()
): number {
  const items = loadMistakeNotebook(storage);
  const key = mistakeKeyOf(levelId, questionText);
  const idx = items.findIndex(item => item.key === key);
  if (idx < 0) return 0;
  const nextStreak = firstTryCorrect ? 1 : 0;
  if ((items[idx].masteryStreak ?? 0) === nextStreak) return nextStreak;
  const next = items.slice();
  next[idx] = { ...next[idx], masteryStreak: nextStreak };
  saveMistakeNotebook(next, storage);
  return nextStreak;
}

/** 取得指定關卡的溫故手札（按錯題次數多→少、時間新→舊排序） */
export function getMistakesForLevel(
  levelId: number,
  storage: StorageLike | null = defaultStorage()
): StoredMistakeItem[] {
  return loadMistakeNotebook(storage)
    .filter(item => item.levelId === levelId)
    .sort((a, b) => (b.missCount - a.missCount) || (b.lastMissedAt - a.lastMissedAt));
}

/** 清除指定關卡的溫故手札 */
export function clearLevelMistakes(
  levelId: number,
  storage: StorageLike | null = defaultStorage()
): void {
  const items = loadMistakeNotebook(storage);
  const next = items.filter(item => item.levelId !== levelId);
  if (next.length !== items.length) saveMistakeNotebook(next, storage);
}
