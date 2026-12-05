
import React from 'react';
import { EXP_PER_CLEAR } from '../src/lib/scoring';
import { getLevelEndCopy } from '../src/config/levelEndCopy';

interface VictoryScreenProps {
  onRestart: () => void;
  /** 本場通關經驗（預設 EXP_PER_CLEAR） */
  expGained?: number;
  /** 關卡編號：決定通關引文（預設 L2） */
  levelId?: number;
}

const VictoryScreen: React.FC<VictoryScreenProps> = ({ onRestart, expGained = EXP_PER_CLEAR, levelId }) => {
  const { victoryLines } = getLevelEndCopy(levelId);
  return (
    <div 
      className="absolute inset-[-2px] z-[99999] flex flex-col items-center justify-center p-6 text-center animate-[fadeIn_0.5s_forwards]" 
      style={{ 
        background: 'rgba(7, 30, 18, 0.90)', 
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        fontFamily: "'LXGW WenKai Mono TC', monospace"
      }}
    >
      <div className="w-full flex flex-col items-center">
        {/* 標題 */}
        <h2 className="text-[#22c55e] text-4xl font-bold mb-16 tracking-[8px] drop-shadow-[0_0_20px_rgba(34,197,94,0.5)] whitespace-nowrap">
          大獲全勝
        </h2>
        
        {/* 引言容器：使用 inline-block 確保寬度隨文字自動調整並置中 */}
        <div className="relative inline-block px-10 mb-20">
          {/* 左上引號：調整至 -26px 以確保對稱 */}
          <span className="absolute top-[-26px] left-[-15px] text-[3.5rem] text-[#d4af37] leading-none opacity-60 select-none pointer-events-none"
                style={{ 
                  fontFamily: 'serif',
                }}>
            「
          </span>

          {/* 關卡對應節錄引文 */}
          <p className="text-white text-[16px] tracking-[4px] leading-[2.4] font-medium text-center" 
             style={{ 
               textShadow: '0 0 20px rgba(255,255,255,0.4)',
               fontFamily: "'LXGW WenKai Mono TC', monospace",
               transform: 'translate(5px, 5px)'
             }}>
            {victoryLines.map((line, i) => (
              <React.Fragment key={i}>
                {i > 0 && <br />}
                <span className={i === 0 && line.length >= 12 ? 'whitespace-nowrap' : undefined}>{line}</span>
              </React.Fragment>
            ))}
          </p>

          {/* 右下引號：調整至 -26px 以確保與上方開引號視覺距離一致 */}
          <span className="absolute bottom-[-26px] right-[-15px] text-[3.5rem] text-[#d4af37] leading-none opacity-60 select-none pointer-events-none"
                style={{ 
                  fontFamily: 'serif',
                }}>
            」
          </span>
        </div>

        {expGained > 0 && (
          <p data-testid="victory-exp" className="text-[#d4af37]/90 text-[0.85rem] tracking-widest mb-8 -mt-8">
            經驗 +{expGained}
          </p>
        )}
        
        {/* 按鈕容器 */}
        <div className="flex justify-center w-full">
          <button 
            onClick={onRestart}
            className="modern-glass-btn active:scale-95 !bg-white/10 !border-white/20 !text-white"
          >
            還於舊都
          </button>
        </div>
      </div>
    </div>
  );
};

export default VictoryScreen;
