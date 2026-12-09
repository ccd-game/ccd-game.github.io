import React, { useEffect } from 'react';
import { STAMINA_COPY } from '../src/config/staminaCopy';
import { GuofengButton } from './ui/GuofengUI';

/**
 * 「體力不足」視窗：全面升級為實繪九宮格國風卡片框與實繪玄玉按鈕。
 */
const StaminaModal: React.FC<{
  fullInMs: number;
  onBack: () => void;
  mistakeCount?: number;
  onOpenRepractice?: () => void;
}> = ({ fullInMs, onBack, mistakeCount = 0, onOpenRepractice }) => {
  const c = STAMINA_COPY.insufficient;
  const [line1, line2] = c.body(fullInMs);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  return (
    <div className="enter-modal-overlay absolute inset-0 z-[720] flex items-center justify-center px-5 animate-simpleFadeIn"
      onClick={e => { if (e.target === e.currentTarget) onBack(); }}>
      <div role="dialog" aria-modal="true" aria-label={c.title} data-testid="stamina-modal"
        className="gf-card gf-card--elevated animate-modal-card relative w-[330px] max-w-full pt-5 pb-6 px-4 flex flex-col items-center text-center">
        <div className="gf-modal-banner mb-3">
          <h2 className="text-[1.15rem] text-[#fbf2d8] font-black tracking-[0.18em] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">{c.title}</h2>
        </div>
        <p className="text-[0.95rem] leading-relaxed tracking-widest mb-6 px-2" style={{ color: 'var(--text-main)' }}>
          {line1}<br />{line2}
        </p>
        {onOpenRepractice && mistakeCount > 0 && (
          <GuofengButton
            variant="jade"
            size="md"
            data-testid="stamina-open-repractice"
            onClick={onOpenRepractice}
            className="w-[84%] mb-3"
          >
            {c.repractice}
          </GuofengButton>
        )}
        <GuofengButton variant="cancel" size="md" onClick={onBack} className="w-[84%]">
          {c.back}
        </GuofengButton>
      </div>
    </div>
  );
};

export default StaminaModal;
