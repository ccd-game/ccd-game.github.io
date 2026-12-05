import React, { useEffect } from 'react';
import { STAMINA_COPY } from '../src/config/staminaCopy';

/**
 * 「體力不足」視窗：沿用玄漆翠墨描金深色卡片及 modern-glass-btn。文案集中在 src/config/staminaCopy.ts。
 */
const StaminaModal: React.FC<{ fullInMs: number; onBack: () => void }> = ({ fullInMs, onBack }) => {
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
    <div className="enter-modal-overlay absolute inset-0 z-[720] flex items-center justify-center px-6 animate-simpleFadeIn"
      onClick={e => { if (e.target === e.currentTarget) onBack(); }}>
      <div role="dialog" aria-modal="true" aria-label={c.title} data-testid="stamina-modal"
        className="animate-modal-card relative w-[320px] max-w-full bg-[#111c18] rounded-[24px] border border-[#d4af37]/40 shadow-[0_20px_60px_rgba(0,0,0,0.85),inset_0_0_0_1px_rgba(212,175,55,0.14)] pt-8 pb-8 px-5 flex flex-col items-center text-center">
        <div className="absolute inset-2 rounded-[18px] border border-[#d4af37]/15 pointer-events-none" aria-hidden="true" />
        <h2 className="text-[1.45rem] text-[#f0d484] mb-3 border-b border-[#d4af37]/30 pb-2 px-3 font-bold">{c.title}</h2>
        <p className="text-[0.98rem] leading-relaxed text-[#d9d2c3] tracking-widest mb-7">
          {line1}<br />{line2}
        </p>
        <button type="button" onClick={onBack} className="modern-glass-btn active:scale-95 !bg-[#1b2b25]/80 !border-[#d4af37]/30 !text-[#ede6d6]">
          {c.back}
        </button>
      </div>
    </div>
  );
};

export default StaminaModal;
