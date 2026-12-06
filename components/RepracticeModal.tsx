import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Question, QuestionType } from '../types';
import {
  loadMistakeNotebook,
  markPracticeProgressInNotebook,
  type StoredMistakeItem,
} from '../src/lib/mistakeNotebook';
import {
  REPRACTICE_MAX_QUESTIONS,
  advanceRepracticeQuestion,
  createRepracticeSession,
  finishRepracticeEarly,
  recordRepracticeSubmit,
  resolveRepracticeQuestion,
  retryRepracticeQuestion,
  selectRepracticeItems,
  type RepracticeSession,
} from '../src/lib/repractice';
import { editableCellCount, evaluateInput, type MatchCell } from '../src/utils/answerMatch';
import { GuofengButton } from './ui/GuofengUI';

interface RepracticeModalProps {
  /** 指定關卡時僅練該關錯題；null/undefined 則跨全手札抽題（每場最多 8 題） */
  levelId?: number | null;
  theme: 'light' | 'dark';
  onClose: () => void;
}

interface SlotCell extends MatchCell {
  originIndex: number | null;
}

const TYPE_BADGE_CLASS: Record<QuestionType, string> = {
  語譯: 'bg-[#1b362b]/90 text-[#7be0a7] border-[#4ade80]/35',
  背誦: 'bg-[#2c2515]/90 text-[#f0d484] border-[#d4af37]/40',
  內容: 'bg-[#1a2c38]/90 text-[#93c5fd] border-[#60a5fa]/35',
  作法: 'bg-[#2d1f2d]/90 text-[#e9b3f5] border-[#c084fc]/35',
};

function buildInitialCells(q: Question): SlotCell[] {
  const prefill = (q.prefill ?? []).map((char) => ({ char, locked: true, originIndex: null }));
  const answers = q.answers && q.answers.length > 0 ? q.answers : [q.answer];
  const editableLen = editableCellCount(answers);
  const editable: SlotCell[] = Array.from({ length: editableLen }, () => ({
    char: '',
    locked: false,
    originIndex: null,
  }));
  return [...prefill, ...editable];
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * 溫故重煉場（MVP）：
 * - 免體力、無 Boss 扣血、不計分數／經驗／機緣、不寫排行榜、不呼叫 recordLevelClear
 * - 首次作答即對最多推至 1/2，答錯／空白即時展開正解並歸零；消記仍須於關卡實戰完成
 */
const RepracticeModal: React.FC<RepracticeModalProps> = ({ levelId = null, theme, onClose }) => {
  const [pickedItems] = useState<StoredMistakeItem[]>(() =>
    selectRepracticeItems(loadMistakeNotebook(), levelId, REPRACTICE_MAX_QUESTIONS)
  );
  const [session, setSession] = useState<RepracticeSession>(() => createRepracticeSession(pickedItems));
  const [resolvedQuestions, setResolvedQuestions] = useState<Record<string, Question>>({});
  const [loadingBank, setLoadingBank] = useState<boolean>(pickedItems.length > 0);
  const [cells, setCells] = useState<SlotCell[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);

  // 延遲載入題庫模組與干擾字盤面產生器
  useEffect(() => {
    if (pickedItems.length === 0) {
      setLoadingBank(false);
      return;
    }
    let cancelled = false;
    import('../src/lib/questionBankLoader')
      .then(({ getAllQuestions, buildFallbackBoard }) => {
        if (cancelled) return;
        const bank = getAllQuestions();
        const map: Record<string, Question> = {};
        for (const item of pickedItems) {
          map[item.key] = resolveRepracticeQuestion(item, bank, buildFallbackBoard);
        }
        setResolvedQuestions(map);
        setLoadingBank(false);
      })
      .catch(() => {
        if (!cancelled) setLoadingBank(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pickedItems]);

  const currentItem = session.items[session.index] ?? null;
  const currentQuestion = currentItem ? resolvedQuestions[currentItem.key] ?? null : null;

  // 每進入新題或點擊「再練本題」時重置填字格
  useEffect(() => {
    if (session.phase === 'inQuestion' && currentQuestion) {
      setCells(buildInitialCells(currentQuestion));
    }
  }, [session.phase, session.index, currentQuestion]);

  // 輕量作答計時（純介面顯示，不入帳）
  useEffect(() => {
    if (loadingBank || session.phase === 'empty' || session.phase === 'summary') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loadingBank, session.phase]);

  // Esc 鍵安全關閉
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const usedIndices = useMemo(() => {
    const set = new Set<number>();
    for (const c of cells) {
      if (c.originIndex !== null) set.add(c.originIndex);
    }
    return set;
  }, [cells]);

  const commitEvaluation = useCallback(
    (isCorrect: boolean) => {
      if (!currentItem) return;
      const outcome = recordRepracticeSubmit(session, isCorrect);
      setSession(outcome.session);
      if (outcome.shouldAdvanceStreak) {
        markPracticeProgressInNotebook(currentItem.levelId, currentItem.question, true);
      } else if (outcome.shouldResetStreak) {
        markPracticeProgressInNotebook(currentItem.levelId, currentItem.question, false);
      }
    },
    [currentItem, session]
  );

  const handleTileClick = (char: string, optionIdx: number) => {
    if (session.phase !== 'inQuestion' || !currentQuestion) return;
    if (usedIndices.has(optionIdx)) return;

    const targetIdx = cells.findIndex((c) => !c.locked && !c.char);
    if (targetIdx < 0) return;

    const nextCells = cells.map((c, idx) =>
      idx === targetIdx ? { char, locked: false, originIndex: optionIdx } : c
    );
    setCells(nextCells);

    const accepted =
      currentQuestion.answers && currentQuestion.answers.length > 0
        ? currentQuestion.answers
        : [currentQuestion.answer];
    const match = evaluateInput(nextCells, accepted);
    if (match === 'correct') {
      commitEvaluation(true);
    } else if (match === 'wrong') {
      commitEvaluation(false);
    }
  };

  const handleClearSlot = (slotIdx: number) => {
    if (session.phase !== 'inQuestion') return;
    const cell = cells[slotIdx];
    if (!cell || cell.locked || !cell.char) return;
    setCells((prev) =>
      prev.map((c, idx) => (idx === slotIdx ? { ...c, char: '', originIndex: null } : c))
    );
  };

  const handleManualSubmit = () => {
    if (session.phase !== 'inQuestion' || !currentQuestion) return;
    const accepted =
      currentQuestion.answers && currentQuestion.answers.length > 0
        ? currentQuestion.answers
        : [currentQuestion.answer];
    const match = evaluateInput(cells, accepted);
    commitEvaluation(match === 'correct');
  };

  const isLight = theme === 'light';
  const headerTitle = levelId != null ? `第 ${levelId} 關・溫故重煉` : '溫故重煉場';
  const firstTryCorrectCount = session.results.filter((r) => r.firstTryCorrect).length;

  return (
    <div
      className="absolute inset-0 z-[100022] flex items-center justify-center px-3 py-4 bg-black/75 backdrop-blur-md animate-simpleFadeIn"
      style={{ fontFamily: 'var(--font-body)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={headerTitle}
        data-testid="repractice-modal"
        className="gf-card gf-card--elevated relative w-full max-w-[366px] max-h-[92%] flex flex-col overflow-hidden text-left"
      >
        {/* 頂部橫幅列 */}
        <div
          className="relative z-[3] px-4 pt-3.5 pb-2.5 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--gf-card-inner-border)' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                className="text-[15px] font-bold tracking-[0.14em] truncate"
                style={{ color: 'var(--text-main)' }}
              >
                {headerTitle}
              </h2>
              <span
                className="shrink-0 text-[9.5px] px-1.5 py-0.5 rounded-full border font-bold tracking-wider"
                style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)' }}
              >
                免體力
              </span>
            </div>
            {session.phase !== 'empty' && session.phase !== 'summary' && (
              <div className="mt-0.5 flex items-center gap-2 text-[10.5px] tabular-nums" style={{ color: 'var(--text-sub)' }}>
                <span>第 {session.index + 1} / {session.items.length} 題</span>
                <span>·</span>
                <span>{formatClock(elapsedSec)}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {session.phase !== 'empty' && session.phase !== 'summary' && (
              <button
                type="button"
                data-testid="repractice-finish-btn"
                onClick={() => setSession((prev) => finishRepracticeEarly(prev))}
                className="px-2.5 py-1 rounded-full border text-[11px] font-bold tracking-wider active:scale-95"
                style={{
                  borderColor: 'var(--gf-card-border)',
                  color: 'var(--text-sub)',
                  backgroundColor: 'var(--gf-card-inset-bg)',
                }}
              >
                結算
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉溫故重煉"
              className="w-7 h-7 rounded-full border flex items-center justify-center text-[11px] font-bold active:scale-90"
              style={{
                borderColor: 'var(--gf-card-border)',
                color: 'var(--text-sub)',
                backgroundColor: 'var(--gf-back-bg)',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* 主內容區 */}
        <div className="relative z-[3] flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3.5 py-3 flex flex-col gap-3">
          {session.phase === 'empty' ? (
            <div data-testid="repractice-empty" className="py-10 px-4 flex flex-col items-center text-center gap-5">
              <p className="text-[14px] leading-relaxed tracking-widest font-medium" style={{ color: 'var(--text-main)' }}>
                此處暫無錯題，溫故無虞。
              </p>
              <GuofengButton variant="back" onClick={onClose} className="w-[70%]">
                返回通习
              </GuofengButton>
            </div>
          ) : loadingBank ? (
            <div className="py-12 text-center text-[13px] tracking-widest" style={{ color: 'var(--text-sub)' }}>
              正在整編錯題簡牘…
            </div>
          ) : session.phase === 'summary' ? (
            <div data-testid="repractice-summary" className="flex flex-col gap-3 py-1">
              <div
                className="rounded-xl border px-3.5 py-3 text-center"
                style={{
                  backgroundColor: 'var(--gf-card-inset-bg)',
                  borderColor: 'var(--gf-card-border)',
                }}
              >
                <div className="text-[11px] tracking-[0.2em]" style={{ color: 'var(--text-sub)' }}>
                  本場溫故結算（不入排行・不計體力）
                </div>
                <div className="mt-1.5 text-[18px] font-bold tracking-wider tabular-nums" style={{ color: 'var(--gf-gold-bright)' }}>
                  首次零失誤 {firstTryCorrectCount} / {session.results.length || session.items.length} 題
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
                  重煉可助記（封頂 1／2），消記須在關卡實戰完成。
                </p>
              </div>

              <div className="space-y-2 max-h-[260px] overflow-y-auto custom-scrollbar pr-0.5">
                {session.results.map((r) => (
                  <div
                    key={r.key}
                    className="rounded-lg border px-3 py-2 flex items-start justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--gf-card-inset-bg)',
                      borderColor: 'var(--gf-card-inner-border)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-medium leading-snug line-clamp-2" style={{ color: 'var(--text-main)' }}>
                        {r.question}
                      </p>
                      <p className="mt-0.5 text-[11px] truncate" style={{ color: 'var(--gf-gold-bright)' }}>
                        正解：{r.answerDisplay}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full border font-bold tabular-nums ${
                        r.streakAfter >= 1
                          ? 'border-emerald-500/50 text-emerald-500 bg-emerald-500/10'
                          : 'border-amber-500/40 text-amber-500 bg-amber-500/10'
                      }`}
                    >
                      {r.streakAfter}/2
                    </span>
                  </div>
                ))}
              </div>

              <GuofengButton variant="confirm" size="md" onClick={onClose} className="w-full mt-1">
                返回
              </GuofengButton>
            </div>
          ) : currentItem && currentQuestion ? (
            <>
              {/* 題目卡 */}
              <div
                className="rounded-xl border px-3 py-2.5"
                style={{
                  backgroundColor: 'var(--gf-card-inset-bg)',
                  borderColor: 'var(--gf-card-border)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className={`text-[10px] px-1.5 py-0.5 rounded border font-bold ${TYPE_BADGE_CLASS[currentItem.type]}`}>
                    {currentItem.type}
                  </span>
                  <span className="text-[10px] tabular-nums" style={{ color: 'var(--text-sub)' }}>
                    曾錯 {currentItem.missCount} 次 · 熟記 {currentItem.masteryStreak ?? 0}/2
                  </span>
                </div>
                <p
                  data-testid="repractice-question-text"
                  className="text-[13.5px] font-semibold leading-relaxed"
                  style={{ color: 'var(--text-main)' }}
                >
                  {currentQuestion.question}
                </p>
              </div>

              {/* 填字答案槽 */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 px-1">
                {cells.map((cell, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={cell.locked || !cell.char || session.phase !== 'inQuestion'}
                    onClick={() => handleClearSlot(idx)}
                    aria-label={cell.locked ? `固定字 ${cell.char}` : `第 ${idx + 1} 格`}
                    className={`w-8 h-8 rounded-lg border text-[15px] font-bold flex items-center justify-center transition-transform ${
                      cell.locked
                        ? 'opacity-75 cursor-default border-dashed'
                        : cell.char
                          ? 'active:scale-95'
                          : 'opacity-75'
                    }`}
                    style={{
                      backgroundColor: cell.locked
                        ? 'var(--gf-card-inset-bg)'
                        : isLight
                          ? '#f7f1e3'
                          : '#182923',
                      borderColor: cell.char ? 'var(--gf-gold-bright)' : 'var(--gf-card-border)',
                      color: 'var(--text-main)',
                    }}
                  >
                    {cell.char}
                  </button>
                ))}
              </div>

              {/* 作答回饋或 20 格選字盤 */}
              {session.phase === 'inQuestion' && (
                <>
                  <div className="grid grid-cols-5 gap-1.5">
                    {currentQuestion.options.slice(0, 20).map((char, idx) => {
                      const used = usedIndices.has(idx);
                      return (
                        <button
                          key={`${idx}-${char}`}
                          type="button"
                          disabled={used}
                          data-testid={`repractice-tile-${idx}`}
                          onClick={() => handleTileClick(char, idx)}
                          className={`h-10 rounded-lg border text-[16px] font-bold flex items-center justify-center transition-all ${
                            used ? 'opacity-25 scale-95 cursor-default' : 'active:scale-95 hover:brightness-105'
                          }`}
                          style={{
                            backgroundColor: isLight ? '#f4efe3' : '#1b2c25',
                            borderColor: 'var(--gf-card-border)',
                            color: 'var(--text-main)',
                            boxShadow: isLight
                              ? '0 2px 4px rgba(42,32,16,0.1)'
                              : '0 2px 5px rgba(0,0,0,0.35)',
                          }}
                        >
                          {char}
                        </button>
                      );
                    })}
                  </div>

                  <GuofengButton
                    variant="cancel"
                    size="sm"
                    data-testid="repractice-submit-btn"
                    onClick={handleManualSubmit}
                    className="w-full"
                  >
                    {cells.some((c) => !c.locked && c.char) ? '提交作答' : '不會這題・看正解'}
                  </GuofengButton>
                </>
              )}

              {session.phase === 'correct' && (
                <div
                  data-testid="repractice-correct-banner"
                  className="rounded-xl border px-3.5 py-3 text-center flex flex-col gap-2.5"
                  style={{
                    backgroundColor: isLight ? 'rgba(22, 163, 74, 0.08)' : 'rgba(22, 163, 74, 0.16)',
                    borderColor: 'rgba(34, 197, 94, 0.45)',
                  }}
                >
                  <div className="text-[13.5px] font-bold text-emerald-500">
                    {session.currentMissedBefore
                      ? '重練答對（本題已看正解，熟記進度 0/2）'
                      : '首次作答即對 · 熟記進度已達 1/2'}
                  </div>
                  <p className="text-[11px]" style={{ color: 'var(--text-sub)' }}>
                    正解：{currentItem.answerDisplay}（消記須在關卡實戰答對）
                  </p>
                  <GuofengButton
                    variant="confirm"
                    size="md"
                    data-testid="repractice-next-btn"
                    onClick={() => setSession((prev) => advanceRepracticeQuestion(prev))}
                    className="w-full"
                  >
                    {session.index + 1 >= session.items.length ? '查看本場總結' : '下一題'}
                  </GuofengButton>
                </div>
              )}

              {session.phase === 'missed' && (
                <div
                  data-testid="repractice-missed-banner"
                  className="rounded-xl border px-3.5 py-3 text-center flex flex-col gap-2.5"
                  style={{
                    backgroundColor: isLight ? 'rgba(217, 119, 6, 0.08)' : 'rgba(245, 158, 11, 0.12)',
                    borderColor: 'rgba(217, 119, 6, 0.45)',
                  }}
                >
                  <div className="text-[12px] font-bold tracking-wider text-amber-500">
                    正解展開（熟記連勝已重置為 0/2）
                  </div>
                  <div
                    data-testid="repractice-answer-reveal"
                    className="text-[14px] font-bold tracking-wide px-2 py-1.5 rounded-lg"
                    style={{ backgroundColor: 'var(--gf-card-inset-bg)', color: 'var(--text-main)' }}
                  >
                    {currentItem.answerDisplay}
                  </div>
                  <div className="flex gap-2">
                    <GuofengButton
                      variant="jade"
                      size="sm"
                      data-testid="repractice-retry-btn"
                      onClick={() => setSession((prev) => retryRepracticeQuestion(prev))}
                      className="flex-1"
                    >
                      再練本題
                    </GuofengButton>
                    <GuofengButton
                      variant="confirm"
                      size="sm"
                      data-testid="repractice-next-btn"
                      onClick={() => setSession((prev) => advanceRepracticeQuestion(prev))}
                      className="flex-1"
                    >
                      {session.index + 1 >= session.items.length ? '查看總結' : '下一題'}
                    </GuofengButton>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default RepracticeModal;
