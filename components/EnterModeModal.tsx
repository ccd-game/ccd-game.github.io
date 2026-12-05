import React, { useEffect, useMemo, useState } from 'react';
import { LevelConfig } from '../types';
import { UI_STATIC_TEXT } from '../constants';
import { clearLevelMistakes, getMistakesForLevel, type StoredMistakeItem } from '../src/lib/mistakeNotebook';
import MistakeNotebookDrawer, { type MistakeDisplayItem } from './MistakeNotebookDrawer';
import { GuofengButton } from './ui/GuofengUI';

/**
 * 入陣：選擇方式的小視窗（取代原本整頁的 LoadingScreen）。
 * 深入不毛＝開始無縫入陣轉場；驀然回首＝關閉視窗、留在主頁（主頁音樂一直播放，預覽動畫由暫停處繼續）。測試模式已併入戰鬥畫面常駐的 AUTO。
 */
const EnterModeModal: React.FC<{
  level: LevelConfig | null;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** 深入不毛後：主頁 UI 滑出時淡出 */
  closing?: boolean;
  /** 已按深入不毛：不再接受點擊 */
  busy?: boolean;
  /** 陣前展開過錯題正解時回報外層（供勝關角標「陣前溫習」） */
  onPreBattleReveal?: () => void;
}> = ({ level, isLoading, onConfirm, onCancel, closing = false, busy = false, onPreBattleReveal }) => {
  const levelId = level?.id ?? null;
  const [openForLevelId, setOpenForLevelId] = useState<number | null>(null);
  const [clearedLevelId, setClearedLevelId] = useState<number | null>(null);
  const notebookOpen = levelId !== null && openForLevelId === levelId;

  const storedMistakes = useMemo<StoredMistakeItem[]>(() => {
    if (levelId === null || clearedLevelId === levelId) return [];
    return getMistakesForLevel(levelId);
  }, [levelId, clearedLevelId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy && !notebookOpen) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, notebookOpen, onCancel]);

  const drawerItems = useMemo<MistakeDisplayItem[]>(
    () =>
      storedMistakes.map((m) => ({
        key: m.key,
        type: m.type,
        question: m.question,
        answerDisplay: m.answerDisplay,
        count: m.missCount,
        masteryStreak: m.masteryStreak,
      })),
    [storedMistakes]
  );

  const handleClearLevelMistakes = () => {
    if (levelId === null) return;
    clearLevelMistakes(levelId);
    setClearedLevelId(levelId);
    setOpenForLevelId(null);
  };

  return (
    // 遮罩與暫停頁相同（.enter-modal-overlay＝.pause-overlay 的半透明底＋模糊）
    <div
      className={`enter-modal-overlay absolute inset-0 z-[700] flex items-center justify-center px-6 ${closing ? 'animate-simpleFadeOut' : 'animate-simpleFadeIn'} ${busy ? 'pointer-events-none' : ''}`}
      onClick={e => { if (!busy && !notebookOpen && e.target === e.currentTarget) onCancel(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="選擇入陣方式"
        className="gf-card gf-card--elevated animate-modal-card relative w-[320px] max-w-full pt-8 pb-7 px-5 flex flex-col items-center text-center"
      >
        <span className="gf-card-inner-frame" aria-hidden="true" />
        <span className="gf-corner gf-corner--tl" aria-hidden="true" />
        <span className="gf-corner gf-corner--tr" aria-hidden="true" />
        <span className="gf-corner gf-corner--bl" aria-hidden="true" />
        <span className="gf-corner gf-corner--br" aria-hidden="true" />
        <h2 className="relative z-[3] text-[1.4rem] mb-3 border-b pb-2 px-3 font-bold" style={{ color: 'var(--gf-gold-bright)', borderColor: 'var(--gf-card-border)' }}>
          敵將──{level?.bossName}
        </h2>
        <p className="relative z-[3] text-[0.95rem] leading-relaxed tracking-widest mb-5" style={{ color: 'var(--text-main)' }}>
          墮入永恆地城，<br />唯有通曉古聖賢之意，<br />方能破陣而歸。
        </p>

        {storedMistakes.length > 0 && (
          <GuofengButton
            variant="jade"
            size="sm"
            data-testid="enter-mistakes-btn"
            onClick={() => setOpenForLevelId(levelId)}
            className="relative z-[3] mb-5"
          >
            溫故手札：本關曾錯 {storedMistakes.length} 題 ▸
          </GuofengButton>
        )}

        <div className="relative z-[3] w-full flex flex-col items-center gap-3.5">
          <GuofengButton
            variant="confirm"
            size="lg"
            onClick={onConfirm}
            disabled={isLoading}
            className="w-full"
          >
            {isLoading ? '感 應 中' : UI_STATIC_TEXT.LOADING.startBtn}
          </GuofengButton>
          <GuofengButton
            variant="cancel"
            size="lg"
            onClick={onCancel}
            className="w-full"
          >
            {UI_STATIC_TEXT.LOADING.cancelBtn}
          </GuofengButton>
        </div>
      </div>

      {notebookOpen && level && (
        <MistakeNotebookDrawer
          title={`${level.title}・溫故手札`}
          subtitle="預設摺疊正解；連續兩次零失誤答對自動消記"
          items={drawerItems}
          onClose={() => setOpenForLevelId(null)}
          onClear={handleClearLevelMistakes}
          defaultHideAnswers
          onRevealAnswer={onPreBattleReveal}
        />
      )}
    </div>
  );
};

export default EnterModeModal;
