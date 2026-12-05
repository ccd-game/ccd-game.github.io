
import React, { useMemo } from 'react';
import { Question } from '../types';

interface QuestionBoxProps {
  question: Question | null;
  showUI: boolean;
  noExitAnim?: boolean;
  introStage?: string;
}

const QuestionBox: React.FC<QuestionBoxProps> = React.memo(({ question, showUI, noExitAnim = false, introStage: _introStage }) => {
  const qText = question?.question || "感應雲端題庫中...";

  const fontSize = useMemo(() => {
    const len = qText.length;
    const baseSize = 20;
    const shrinkStart = 10;
    const shrinkRate = 3; 
    
    const calculatedSize = baseSize - (Math.max(0, len - shrinkStart) / shrinkRate);
    const finalSize = Math.max(10, Math.min(20, Math.floor(calculatedSize)));
    return `${finalSize}px`;
  }, [qText]);

  // 同步緩動函數：進入用 Power4Out，退場用 Power2In
  const easing = showUI ? 'cubic-bezier(0.16, 1, 0.3, 1)' : 'cubic-bezier(0.33, 0, 0.67, 0)';

  return (
    <div className="w-full flex justify-center min-h-[40px] items-center pointer-events-none px-3">
      <div
        className="px-4 py-1.5 rounded-xl border border-[#d4af37]/42 bg-[#0c1814]/72 backdrop-blur-[2px] shadow-[0_4px_14px_rgba(0,0,0,0.45),inset_0_0_0_1px_rgba(212,175,55,0.14)] max-w-full"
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
          className="text-center text-[#fbf6ea] font-bold tracking-[1.2px] max-w-full leading-snug line-clamp-2 break-words"
          style={{
            fontSize: fontSize,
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
