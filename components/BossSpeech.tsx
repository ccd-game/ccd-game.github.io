
import React from 'react';

interface BossSpeechProps {
  message: string | null;
  bossName: string;
  duration?: number;
  isFatal?: boolean; // 是否為戰敗墨染模式
  theme: 'light' | 'dark';
}

const BossSpeech: React.FC<BossSpeechProps> = ({ message, bossName, duration = 2000, isFatal = false, theme }) => {
  if (!message) return null;

  const quoteColor = theme === 'light' ? '#b8860b' : '#d4af37';

  return (
    <div 
      className={`absolute inset-0 z-[150] flex flex-col items-center justify-center px-8 pb-12 text-center ${isFatal ? 'speech-fatal-anim' : 'speech-anim'}`}
      style={{ 
        backgroundColor: 'var(--app-bg)',
        // 如果是戰敗模式，強制使用 0.6s 動畫時長，不隨倍率加速
        animationDuration: isFatal ? '0.6s' : `${duration}ms` 
      }}
    >
      <div className="relative inline-block py-4 px-7 max-w-[88%]">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="absolute top-0 left-0 w-[22px] h-[22px] opacity-65 select-none pointer-events-none"
          style={{ zIndex: 1 }}
        >
          <path d="M20 4H4V20" stroke={quoteColor} strokeWidth="2.5" strokeLinecap="square" fill="none" />
        </svg>

        <p className="text-[1.08rem] leading-[1.9] tracking-[3px] mr-[-3px] font-medium text-center whitespace-pre-wrap break-keep transition-colors duration-300"
           style={{ 
             color: 'var(--text-main)',
             textShadow: theme === 'dark' ? '0 0 20px rgba(255,255,255,0.35)' : 'none',
             fontFamily: 'var(--font-body)',
             position: 'relative',
             zIndex: 2
           }}>
          {message}
        </p>

        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="absolute bottom-0 right-0 w-[22px] h-[22px] opacity-65 select-none pointer-events-none"
          style={{ zIndex: 1 }}
        >
          <path d="M4 20H20V4" stroke={quoteColor} strokeWidth="2.5" strokeLinecap="square" fill="none" />
        </svg>
      </div>

      <div className="absolute bottom-8 left-0 w-full opacity-70 flex items-center justify-center gap-4">
        <div className="w-8 h-[1px]" style={{ backgroundColor: quoteColor }}></div>
        <span className="text-[12px] tracking-[10px] font-black drop-shadow-[0_0_8px_rgba(212,175,55,0.4)]" style={{ color: quoteColor }}>{bossName}</span>
        <div className="w-8 h-[1px]" style={{ backgroundColor: quoteColor }}></div>
      </div>
    </div>
  );
};

export default BossSpeech;
