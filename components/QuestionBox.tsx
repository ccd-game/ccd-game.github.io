import React, { useLayoutEffect, useRef, useState } from 'react';
import { Question } from '../types';

interface QuestionBoxProps {
  question: Question | null;
  showUI: boolean;
  noExitAnim?: boolean;
  introStage?: string;
}

const MAX_FONT_PX = 19;
const MIN_FONT_PX = 9.5;

const QuestionBox: React.FC<QuestionBoxProps> = React.memo(({ question, showUI, noExitAnim = false, introStage: _introStage }) => {
  const qText = question?.question || '感應雲端題庫中...';
  const wrapRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);

  const letterSpacing = qText.length > 16 ? '0.4px' : '1px';

  // 初始粗估字級（避免首幀閃跳），掛載後以實際 DOM 寬度精準縮放至單行不溢出
  const [fontSizePx, setFontSizePx] = useState<number>(() => {
    const est = MAX_FONT_PX - Math.max(0, qText.length - 11) * 0.55;
    return Math.max(MIN_FONT_PX, Math.min(MAX_FONT_PX, Math.floor(est * 2) / 2));
  });

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const textEl = textRef.current;
    if (!wrap || !textEl) return;

    const fit = () => {
      // 外層 px-3 (24px) + 題牌 px-3.5 (28px) + 安全餘量 (6px)
      const maxTextW = Math.max(120, wrap.clientWidth - 58);
      textEl.style.fontSize = `${MAX_FONT_PX}px`;
      const naturalW = textEl.scrollWidth;
      let fitted = MAX_FONT_PX;
      if (naturalW > maxTextW) {
        fitted = Math.max(
          MIN_FONT_PX,
          Math.min(MAX_FONT_PX, Math.floor(((maxTextW / naturalW) * MAX_FONT_PX) * 2) / 2),
        );
        textEl.style.fontSize = `${fitted}px`;
        while (textEl.scrollWidth > maxTextW && fitted > MIN_FONT_PX) {
          fitted = Math.max(MIN_FONT_PX, fitted - 0.5);
          textEl.style.fontSize = `${fitted}px`;
        }
      }
      setFontSizePx(fitted);
    };

    fit();

    let cancelled = false;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        if (!cancelled) fit();
      }).catch(() => {});
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(wrap);
    return () => {
      cancelled = true;
      ro?.disconnect();
    };
  }, [qText, letterSpacing]);

  // 同步緩動函數：進入用 Power4Out，退場用 Power2In
  const easing = showUI ? 'cubic-bezier(0.16, 1, 0.3, 1)' : 'cubic-bezier(0.33, 0, 0.67, 0)';

  return (
    <div ref={wrapRef} className="w-full flex justify-center min-h-[36px] items-center pointer-events-none px-3">
      <div
        className="px-3.5 py-1.5 rounded-[10px] border border-[#d4af37]/42 bg-[#0c1814]/76 backdrop-blur-[2px] shadow-[0_4px_14px_rgba(0,0,0,0.45),inset_0_0_0_1px_rgba(212,175,55,0.14)] max-w-full overflow-hidden"
        style={{
          willChange: 'transform, opacity, filter',
          opacity: showUI ? 1 : 0,
          filter: showUI ? 'blur(0px)' : 'blur(8px)',
          transform: showUI
            ? 'translate3d(0, 0, 0)'
            : (noExitAnim ? 'translate3d(0, 0, 0)' : 'translate3d(0, 25px, 0)'),
          transition: `opacity 0.5s ${easing}, transform 0.5s ${easing}, filter 0.5s ${easing}`,
          pointerEvents: showUI ? 'auto' : 'none',
        }}
      >
        <p
          ref={textRef}
          className="text-center text-[#fbf6ea] font-bold whitespace-nowrap leading-[1.35]"
          style={{
            fontSize: `${fontSizePx}px`,
            letterSpacing,
            fontFamily: 'var(--font-body)',
            textShadow: '0 1px 3px rgba(0,0,0,0.95)',
          }}
        >
          {qText}
        </p>
      </div>
    </div>
  );
});

export default QuestionBox;
