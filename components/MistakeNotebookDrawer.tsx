import React, { useEffect, useState } from 'react';
import type { QuestionType } from '../types';

export interface MistakeDisplayItem {
  key: string;
  type: QuestionType;
  question: string;
  answerDisplay: string;
  count: number;
  timedOut?: boolean;
  masteryStreak?: number;
}

interface MistakeNotebookDrawerProps {
  title: string;
  subtitle?: string;
  items: readonly MistakeDisplayItem[];
  onClose: () => void;
  /** 可選：清空本關手札（供入陣前溫習用） */
  onClear?: () => void;
  clearLabel?: string;
  /** 陣前模式：正解預設摺疊，點「顯示正解」才展開，避免影響速通盲測 */
  defaultHideAnswers?: boolean;
  /** 展開任何一題正解時通知外層（供戰績角標「陣前溫習」） */
  onRevealAnswer?: () => void;
}

const TYPE_BADGE_CLASS: Record<QuestionType, string> = {
  語譯: 'bg-[#1b362b] text-[#7be0a7] border-[#4ade80]/35',
  背誦: 'bg-[#2c2515] text-[#f0d484] border-[#d4af37]/40',
  內容: 'bg-[#1a2c38] text-[#93c5fd] border-[#60a5fa]/35',
  作法: 'bg-[#2d1f2d] text-[#e9b3f5] border-[#c084fc]/35',
};

/**
 * 溫故手札（錯題正解查閱彈窗）
 * 風格統一為玄漆翠墨描金（#111c18 + 雙層古金框），嚴守 390×844 框內捲動不溢出。
 */
const MistakeNotebookDrawer: React.FC<MistakeNotebookDrawerProps> = ({
  title,
  subtitle,
  items,
  onClose,
  onClear,
  clearLabel = '已熟記・清空本關手札',
  defaultHideAnswers = false,
  onRevealAnswer,
}) => {
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(() => new Set());

  const revealKey = (key: string) => {
    setRevealedKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
    onRevealAnswer?.();
  };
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

  return (
    <div
      className="absolute inset-0 z-[100020] flex items-center justify-center px-4 py-6 bg-black/75 backdrop-blur-md animate-simpleFadeIn"
      style={{ fontFamily: "'LXGW WenKai Mono TC', monospace" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-[356px] max-h-[82%] flex flex-col bg-[#111c18] rounded-[22px] border border-[#d4af37]/45 shadow-[0_24px_64px_rgba(0,0,0,0.9),inset_0_0_0_1px_rgba(212,175,55,0.16)] overflow-hidden"
      >
        <div
          className="absolute inset-2 rounded-[16px] border border-[#d4af37]/15 pointer-events-none"
          aria-hidden="true"
        />

        {/* 標題列 */}
        <div className="relative z-10 px-5 pt-5 pb-3 border-b border-[#d4af37]/20 flex items-start justify-between gap-2 text-left">
          <div>
            <h3 className="text-[1.15rem] font-bold tracking-[0.12em] text-[#f0d484]">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] text-[#c7c0b0]/80 tracking-wider mt-1">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉手札"
            className="shrink-0 w-8 h-8 rounded-full bg-[#1b2b25] border border-[#d4af37]/30 text-[#ede6d6] text-sm flex items-center justify-center active:scale-95 hover:border-[#d4af37]/60"
          >
            ✕
          </button>
        </div>

        {/* 錯題清單 */}
        <div className="relative z-10 flex-1 overflow-y-auto custom-scrollbar px-4 py-3 space-y-2.5 text-left">
          {items.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#c7c0b0]/80 tracking-widest">
              此關暫無錯題，溫故無虞。
            </p>
          ) : (
            items.map((item, idx) => (
              <div
                key={item.key}
                className="rounded-xl bg-[#16241f]/95 border border-[#d4af37]/22 px-3.5 py-3 shadow-[inset_0_1px_0_rgba(240,212,132,0.08)]"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-[#d4af37]/70 font-bold">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold tracking-wider ${TYPE_BADGE_CLASS[item.type]}`}
                    >
                      {item.type}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {item.timedOut && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#3b1c1c] text-[#fca5a5] border border-[#f87171]/30">
                        超時
                      </span>
                    )}
                    <span className="text-[10px] text-[#d9d2c3]/75">
                      失誤 {item.count} 次
                    </span>
                  </div>
                </div>

                <p className="text-[13px] leading-[1.6] text-[#f3eee3] tracking-wide mb-2">
                  {item.question}
                </p>

                <div className="flex items-baseline gap-2 pt-1.5 border-t border-[#d4af37]/14">
                  <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-[#d4af37]/18 text-[#f0d484] border border-[#d4af37]/35 font-bold tracking-widest">
                    正解
                  </span>
                  {defaultHideAnswers && !revealedKeys.has(item.key) ? (
                    <button
                      type="button"
                      onClick={() => revealKey(item.key)}
                      className="text-[11.5px] px-2.5 py-0.5 rounded-full bg-[#1f342c] border border-[#d4af37]/40 text-[#f0d484] font-bold tracking-wider active:scale-95"
                    >
                      點擊顯示正解
                    </button>
                  ) : (
                    <span className="text-[14px] font-bold text-[#7be0a7] tracking-[0.08em] break-all">
                      {item.answerDisplay}
                    </span>
                  )}
                  {(item.masteryStreak ?? 0) === 1 && (
                    <span className="ml-auto shrink-0 text-[9.5px] px-1.5 py-0.5 rounded bg-[#1a3328] text-[#7be0a7] border border-[#4ade80]/30">
                      熟記 1/2
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* 底部操作 */}
        <div className="relative z-10 px-4 py-3.5 border-t border-[#d4af37]/20 flex flex-col gap-2">
          {onClear && items.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="w-full py-2 rounded-full text-[12px] tracking-[0.15em] bg-[#1b2b25]/90 border border-[#d4af37]/28 text-[#d9d2c3] active:scale-[0.98] hover:border-[#d4af37]/50"
            >
              {clearLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-full text-[13px] font-bold tracking-[0.22em] bg-[#d4af37] text-[#0e1513] active:scale-[0.98] shadow-[0_4px_16px_rgba(212,175,55,0.28)]"
          >
            收起手札
          </button>
        </div>
      </div>
    </div>
  );
};

export default MistakeNotebookDrawer;
