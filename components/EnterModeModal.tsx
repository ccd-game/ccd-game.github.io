import React, { useEffect } from 'react';
import { LevelConfig } from '../types';
import { UI_STATIC_TEXT } from '../constants';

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
}> = ({ level, isLoading, onConfirm, onCancel, closing = false, busy = false }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  return (
    // 遮罩與暫停頁相同（.enter-modal-overlay＝.pause-overlay 的半透明底＋模糊）
    <div className={`enter-modal-overlay absolute inset-0 z-[700] flex items-center justify-center px-6 ${closing ? 'animate-simpleFadeOut' : 'animate-simpleFadeIn'} ${busy ? 'pointer-events-none' : ''}`}
      onClick={e => { if (!busy && e.target === e.currentTarget) onCancel(); }}>
      <div role="dialog" aria-modal="true" aria-label="選擇入陣方式"
        className="animate-modal-card relative w-[320px] max-w-full bg-[#111c18] rounded-[24px] border border-[#d4af37]/40 shadow-[0_20px_60px_rgba(0,0,0,0.85),inset_0_0_0_1px_rgba(212,175,55,0.14)] pt-8 pb-8 px-5 flex flex-col items-center text-center">
        <div className="absolute inset-2 rounded-[18px] border border-[#d4af37]/15 pointer-events-none" aria-hidden="true" />
        <h2 className="text-[1.45rem] text-[#f0d484] mb-3 border-b border-[#d4af37]/30 pb-2 px-3 font-bold">敵將──{level?.bossName}</h2>
        <p className="text-[0.98rem] leading-relaxed text-[#d9d2c3] tracking-widest mb-7">
          墮入永恆地城，<br />唯有通曉古聖賢之意，<br />方能破陣而歸。
        </p>
        <div className="w-full flex flex-col items-center gap-5">
          <button type="button" onClick={onConfirm} disabled={isLoading}
            className={`modern-glass-btn whitespace-nowrap active:scale-95 !bg-[#d4af37] !text-[#0e1513] !border-[#d4af37] !shadow-[0_0_35px_rgba(212,175,55,0.38)] ${isLoading ? 'opacity-50 cursor-not-allowed' : 'hover:brightness-110'}`}>
            {isLoading ? '感 應 中' : UI_STATIC_TEXT.LOADING.startBtn}
          </button>
          <button type="button" onClick={onCancel} className="modern-glass-btn active:scale-95 !bg-[#1b2b25]/80 !border-[#d4af37]/30 !text-[#ede6d6]">
            {UI_STATIC_TEXT.LOADING.cancelBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EnterModeModal;
