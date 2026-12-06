import React, { useMemo, useState } from 'react';
import { STAMINA_COPY } from '../src/config/staminaCopy';
import { getLevelEndCopy } from '../src/config/levelEndCopy';
import type { BattleMistakeItem } from '../src/lib/mistakeNotebook';
import MistakeNotebookDrawer, { type MistakeDisplayItem } from './MistakeNotebookDrawer';
import { GuofengButton } from './ui/GuofengUI';

interface GameOverScreenProps {
  onRestart: () => void;
  /** 本場戰敗已實際返還體力時顯示一行提示 */
  staminaRefunded?: boolean;
  /** 關卡編號：決定戰敗引文（預設 L2） */
  levelId?: number;
  /** 本場失誤與致敗題目（供學生即時查閱正解） */
  mistakes?: readonly BattleMistakeItem[];
}

const GameOverScreen: React.FC<GameOverScreenProps> = ({
  onRestart,
  staminaRefunded = false,
  levelId,
  mistakes = [],
}) => {
  const { defeatLines } = getLevelEndCopy(levelId);
  const [notebookOpen, setNotebookOpen] = useState(false);

  const drawerItems = useMemo<MistakeDisplayItem[]>(
    () =>
      mistakes.map((m) => ({
        key: m.key,
        type: m.type,
        question: m.question,
        answerDisplay: m.answerDisplay,
        count: m.wrongCount,
        timedOut: m.timedOut,
      })),
    [mistakes]
  );

  return (
    <div
      className="absolute inset-0 z-[99999] flex flex-col items-center justify-center p-6 text-center animate-[fadeIn_0.5s_forwards]"
      style={{
        background: '#1a0000', // 精確對齊墨染最終色值
        fontFamily: 'var(--font-body)',
      }}
    >
      <img
        src={`${import.meta.env.BASE_URL}resources/ui/defeat-v1.webp`}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(circle at center, rgba(16, 4, 4, 0.45) 0%, rgba(12, 2, 2, 0.72) 100%)' }}
      />
      <div className="relative z-10 w-full max-w-[342px] flex flex-col items-center">
        {/* 標題 */}
        <h2 className="text-[#ff4444] text-4xl font-bold mb-12 tracking-[8px] drop-shadow-[0_0_20px_rgba(255,0,0,0.5)] whitespace-nowrap">
          勝敗乃兵家常事
        </h2>

        {/* 引言容器 */}
        <div className="relative inline-block px-10 mb-14">
          <span
            className="absolute top-[-26px] left-[-15px] text-[3.5rem] text-[#d4af37] leading-none opacity-60 select-none pointer-events-none"
            style={{ fontFamily: 'serif' }}
          >
            「
          </span>

          <p
            className="text-white text-[16px] tracking-[4px] leading-[2.4] font-medium text-center"
            style={{
              textShadow: '0 0 20px rgba(255,255,255,0.4)',
              fontFamily: 'var(--font-body)',
              transform: 'translate(5px, 5px)',
            }}
          >
            {defeatLines.map((line, i) => (
              <React.Fragment key={i}>
                {i > 0 && <br />}
                {line}
              </React.Fragment>
            ))}
          </p>

          <span
            className="absolute bottom-[-26px] right-[-15px] text-[3.5rem] text-[#d4af37] leading-none opacity-60 select-none pointer-events-none"
            style={{ fontFamily: 'serif' }}
          >
            」
          </span>
        </div>

        {staminaRefunded && (
          <p data-testid="stamina-refunded" className="text-[#d4af37]/90 text-[0.85rem] tracking-widest mb-6 -mt-4">
            {STAMINA_COPY.refunded}
          </p>
        )}

        {/* 按鈕容器 */}
        <div className="flex flex-col items-center gap-3.5 w-full">
          {mistakes.length > 0 && (
            <GuofengButton
              variant="confirm"
              size="md"
              data-testid="gameover-mistakes-btn"
              onClick={() => setNotebookOpen(true)}
              className="w-full max-w-[230px]"
            >
              查閱錯題正解（{mistakes.length} 題）
            </GuofengButton>
          )}
        </div>
      </div>

      <div className="absolute top-[calc(var(--content-top,118px)+8px)] left-[var(--content-inset-x,16px)] z-20">
        <GuofengButton
          variant="back"
          size="md"
          onClick={onRestart}
        >
          返回
        </GuofengButton>
      </div>

      {notebookOpen && (
        <MistakeNotebookDrawer
          title="敗陣錯題正解"
          subtitle="已自動收入溫故手札，入陣前可再溫習"
          items={drawerItems}
          onClose={() => setNotebookOpen(false)}
        />
      )}
    </div>
  );
};

export default GameOverScreen;
