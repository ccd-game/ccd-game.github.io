import React, { useMemo, useState } from 'react';
import { EXP_PER_CLEAR } from '../src/lib/scoring';
import { getLevelEndCopy } from '../src/config/levelEndCopy';
import { calcAccuracyPct, formatDurationSec, type BattleSummary } from '../src/lib/mistakeNotebook';
import MistakeNotebookDrawer, { type MistakeDisplayItem } from './MistakeNotebookDrawer';
import { GuofengButton } from './ui/GuofengUI';

interface VictoryScreenProps {
  onRestart: () => void;
  /** 本場通關經驗（預設 EXP_PER_CLEAR） */
  expGained?: number;
  /** 本場通關機緣（首通 +15／重打 +3；未入帳或調試 WIN 為 0） */
  jiyuanGained?: number;
  /** 是否為本關首次通關 */
  isFirstClear?: boolean;
  /** 關卡編號：決定通關引文（預設 L2） */
  levelId?: number;
  /** 本場戰績與錯題回顧（可選，缺省時維持極簡結算） */
  summary?: BattleSummary | null;
}

const VictoryScreen: React.FC<VictoryScreenProps> = ({
  onRestart,
  expGained = EXP_PER_CLEAR,
  jiyuanGained = 0,
  isFirstClear = false,
  levelId,
  summary = null,
}) => {
  const { victoryLines } = getLevelEndCopy(levelId);
  const [notebookOpen, setNotebookOpen] = useState(false);

  const accuracyPct = summary ? calcAccuracyPct(summary.correctCount, summary.wrongCount) : null;
  const isFlawless = Boolean(summary && summary.correctCount > 0 && summary.wrongCount === 0);
  const mistakeCount = summary?.mistakes.length ?? 0;

  const drawerItems = useMemo<MistakeDisplayItem[]>(
    () =>
      (summary?.mistakes ?? []).map((m) => ({
        key: m.key,
        type: m.type,
        question: m.question,
        answerDisplay: m.answerDisplay,
        count: m.wrongCount,
        timedOut: m.timedOut,
      })),
    [summary]
  );

  return (
    <div
      className="gf-shanshui-result-overlay absolute inset-[-2px] z-[99999] flex flex-col items-center justify-center p-6 text-center animate-[fadeIn_0.5s_forwards]"
      style={{
        fontFamily: 'var(--font-body)',
      }}
    >
      <div className="w-full max-w-[342px] flex flex-col items-center">
        {/* 標題 */}
        <h2 className="text-[#22c55e] text-4xl font-bold mb-10 tracking-[8px] drop-shadow-[0_0_20px_rgba(34,197,94,0.5)] whitespace-nowrap">
          大獲全勝
        </h2>

        {/* 引言容器：使用 inline-block 確保寬度隨文字自動調整並置中 */}
        <div className="relative inline-block px-10 mb-10">
          <span
            className="absolute top-[-26px] left-[-15px] text-[3.5rem] text-[#d4af37] leading-none opacity-60 select-none pointer-events-none"
            style={{ fontFamily: 'serif' }}
          >
            「
          </span>

          <p
            className="text-[16px] tracking-[4px] leading-[2.3] font-medium text-center"
            style={{
              color: 'var(--text-main)',
              fontFamily: 'var(--font-body)',
              transform: 'translate(2px, 0)',
            }}
          >
            {victoryLines.map((line, i) => (
              <React.Fragment key={i}>
                {i > 0 && <br />}
                <span className={i === 0 && line.length >= 12 ? 'whitespace-nowrap' : undefined}>{line}</span>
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

        {/* 戰績印牌（玄漆翠墨描金） */}
        {summary && (
          <div
            data-testid="victory-summary"
            className="w-full rounded-2xl bg-[#111c18]/90 border border-[#d4af37]/38 px-3.5 py-3 mb-5 shadow-[0_10px_28px_rgba(0,0,0,0.45),inset_0_0_0_1px_rgba(212,175,55,0.12)]"
          >
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="flex flex-col items-center">
                <span className="text-[10px] tracking-[0.14em] text-[#c7c0b0]/75">破陣耗時</span>
                <span className="text-[13px] font-bold text-[#f3eee3] mt-0.5 tabular-nums">
                  {summary.timeMs != null ? formatDurationSec(summary.timeMs) : '—'}
                </span>
              </div>
              <div className="flex flex-col items-center border-x border-[#d4af37]/18 px-1">
                <span className="text-[10px] tracking-[0.14em] text-[#c7c0b0]/75 flex items-center gap-1">
                  關卡評分
                  {summary.isNewBest && (
                    <span className="px-1 py-0.2 rounded bg-[#d4af37] text-[#0e1513] text-[9px] font-black leading-tight">
                      新高
                    </span>
                  )}
                </span>
                <span className="text-[13px] font-bold text-[#f0d484] mt-0.5 tabular-nums">
                  {summary.clearScore != null ? `${summary.clearScore}` : '—'}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] tracking-[0.14em] text-[#c7c0b0]/75">
                  {accuracyPct != null ? '準確率／連破' : '最高連破'}
                </span>
                <span className="text-[13px] font-bold text-[#7be0a7] mt-0.5 tabular-nums">
                  {accuracyPct != null ? `${accuracyPct}%` : '—'}
                  {summary.maxStreak >= 2 ? ` · ${summary.maxStreak}連` : ''}
                </span>
              </div>
            </div>
            {(isFlawless || summary.preBattleReviewed) && (
              <div className="mt-2 pt-1.5 border-t border-[#d4af37]/16 flex items-center justify-center gap-2 flex-wrap">
                {isFlawless && (
                  <span className="text-[11px] tracking-[0.22em] text-[#f0d484]">
                    全對無失・滴水不漏
                  </span>
                )}
                {summary.preBattleReviewed && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#1a2c24] border border-[#d4af37]/40 text-[#d9d2c3] tracking-widest">
                    陣前溫習
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {(expGained > 0 || jiyuanGained > 0) && (
          <div className="flex items-center justify-center gap-4 text-[#d4af37]/90 text-[0.85rem] tracking-widest mb-6">
            {expGained > 0 && (
              <span data-testid="victory-exp">
                經驗 +{expGained}
              </span>
            )}
            {jiyuanGained > 0 && (
              <span data-testid="victory-jiyuan">
                {isFirstClear ? '首通機緣' : '再戰機緣'} +{jiyuanGained}
              </span>
            )}
          </div>
        )}

        {/* 按鈕容器 */}
        <div className="flex flex-col items-center gap-3 w-full">
          {mistakeCount > 0 && (
            <GuofengButton
              variant="confirm"
              size="md"
              data-testid="victory-mistakes-btn"
              onClick={() => setNotebookOpen(true)}
              className="w-full max-w-[230px]"
            >
              溫故手札（{mistakeCount} 題）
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
          title="本場溫故手札"
          subtitle="連續 2 次零失誤答對即自動移出手札"
          items={drawerItems}
          onClose={() => setNotebookOpen(false)}
        />
      )}
    </div>
  );
};

export default VictoryScreen;
