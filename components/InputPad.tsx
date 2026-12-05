
import React, { useMemo } from 'react';

interface InputPadProps {
  options: string[];
  usedIndices: Set<number>;
  disabled: boolean;
  onOptionClick: (char: string, index: number) => void;
  isEnemyAttacking: boolean;
  showUI: boolean;
  isExiting: boolean;
  suppressExitAnim?: boolean;
  /** 主動技「排偽」本回合排除的干擾字索引 */
  eliminatedIndices?: readonly number[];
}

const InputPad: React.FC<InputPadProps> = React.memo(({ 
  options, 
  usedIndices, 
  disabled, 
  onOptionClick, 
  isEnemyAttacking, 
  showUI, 
  isExiting, 
  suppressExitAnim = false,
  eliminatedIndices = [],
}) => {
  const eliminatedSet = useMemo(() => new Set(eliminatedIndices), [eliminatedIndices]);
  const delays = useMemo(() => {
    return options.map((_, i) => {
      const row = Math.floor(i / 5);
      const col = i % 5;
      return (col * 0.04) + (row * 0.06);
    });
  }, [options]);

  return (
    <div 
      className={`input-pad-grid transition-opacity duration-300 ${isEnemyAttacking && !isExiting ? 'opacity-60' : 'opacity-100'}`}
      style={{ 
        contain: 'layout style paint',
        width: '100%',
        height: '100%',
        // Browser：--sab＝env()，避開瀏覽器底條。Standalone 畫布已在 safe area 內，--sab＝0，只留 12px。
        paddingBottom: 'max(var(--sab, 0px), 12px)'
      }}
    >
      {options.map((char, index) => {
        const isUsed = usedIndices.has(index);
        const isEliminated = eliminatedSet.has(index);
        const shouldAnimateIn = showUI && !isExiting && !suppressExitAnim;
        const shouldAnimateOut = isExiting && !isUsed;

        return (
          <button
            key={index}
            disabled={disabled || isUsed || isEliminated || isEnemyAttacking || isExiting}
            onClick={() => onOptionClick(char, index)}
            className={`
              input-pad-btn text-[1.4rem] font-bold
              ${isUsed 
                ? 'opacity-0 pointer-events-none' 
                : isEliminated
                  ? 'opacity-15 pointer-events-none scale-90 line-through'
                  : 'active:brightness-75'}
              ${shouldAnimateIn && !isUsed && !isEliminated ? 'card-enter-active' : ''}
              ${shouldAnimateOut ? 'card-exit-active' : ''}
              ${!shouldAnimateIn && !shouldAnimateOut && !isUsed && !isEliminated ? 'opacity-100' : ''}
            `}
            style={{
              backgroundColor: 'transparent',
              backgroundImage: `url(${import.meta.env.BASE_URL}resources/ui/kit/battle-tile.webp)`,
              backgroundSize: '100% 100%',
              backgroundRepeat: 'no-repeat',
              color: '#fbf5e4',
              textShadow: '0 1px 3px rgba(6, 18, 14, 0.92)',
              borderColor: 'transparent',
              borderWidth: '0px',
              animationDelay: shouldAnimateIn ? `${delays[index]}s` : (shouldAnimateOut ? `${delays[index] * 0.4}s` : '0s'),
              visibility: isUsed ? 'hidden' : 'visible',
            }}
          >
            <span className="leading-none">{char}</span>
          </button>
        );
      })}
    </div>
  );
});

export default InputPad;
