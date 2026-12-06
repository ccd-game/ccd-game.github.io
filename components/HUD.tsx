
import React, { useMemo } from 'react';
import { GameState } from '../types';
import { TURN_TIME } from '../constants';
import type { Level1BattleState } from '../src/lib/level1MultiBoss';

interface HUDProps {
  gameState: GameState;
  introStage: string;
  onPause: () => void;
  isTimerPulse: boolean;
  showInputPadUI: boolean;
  questionType?: string;
  isDemoMode?: boolean;
  isAutoPlaying?: boolean;
  speedMultiplier?: number;
  onSpeedToggle?: () => void;
  /** AUTO 開／關（開啟後才顯示 倍數／WIN／LOSE） */
  onAutoToggle?: () => void;
  onDebugVictory?: () => void;
  onDebugGameOver?: () => void;
  isDimmed?: boolean;
  theme: 'light' | 'dark';
  multiBoss?: Level1BattleState | null;
  onSelectBossTarget?: (idx: number) => void;
}

const HUD: React.FC<HUDProps> = React.memo(({ 
  gameState, 
  introStage, 
  onPause, 
  isTimerPulse: _isTimerPulse, 
  showInputPadUI,
  questionType,
  isDemoMode: _isDemoMode = false,
  isAutoPlaying = false,
  speedMultiplier = 1,
  onSpeedToggle,
  onAutoToggle,
  onDebugVictory,
  onDebugGameOver,
  isDimmed = false,
  theme: _theme,
  multiBoss = null,
  onSelectBossTarget,
}) => {
  const timerColor = useMemo(() => {
    const t = gameState.timer;
    if (t > 20) return '#22c55e'; // 綠
    if (t > 10) return '#eab308'; // 黃
    return '#ef4444'; // 紅
  }, [gameState.timer]);

  const showEnemyHpBar = ['enemy_hp', 'player_hp', 'input_pad', 'ready', 'playing'].includes(introStage);
  const enemyHpPercent = Math.max(0, gameState.enemyHp / gameState.maxEnemyHp);
  const isEnemyHpIntro = introStage === 'enemy_hp';
  const timerVisible = showInputPadUI;

  const isTimerWarning = gameState.timer <= 10 && !isDimmed;

  // 圓環參數
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const offset = useMemo(() => {
    const progress = Math.max(0, Math.min(gameState.timer, TURN_TIME)) / TURN_TIME;
    return circumference * (1 - progress);
  }, [gameState.timer, circumference]);

  // 恢復基礎不透明度為 1.0，Dim 模式恢復為 0.2
  const controlOpacity = timerVisible ? (isDimmed ? 0.2 : 1) : 0;

  const dualBosses = multiBoss && multiBoss.bosses.length === 2 ? multiBoss.bosses : null;

  return (
    <>
      {dualBosses ? (
        <div
          className={`absolute top-0 left-0 w-full z-[100] flex flex-col gap-[2px] transition-all duration-500 ${showEnemyHpBar ? 'opacity-100' : 'opacity-0'} bg-black/50`}
          data-testid="dual-boss-hp-bars"
        >
          {dualBosses.map((boss, idx) => {
            const pct = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
            const isTarget = multiBoss?.targetIdx === idx && boss.hp > 0;
            const alive = boss.hp > 0;
            return (
              <button
                key={boss.id}
                type="button"
                disabled={!alive}
                onClick={() => alive && onSelectBossTarget?.(idx)}
                data-testid={`dual-boss-hp-${idx}`}
                className={`relative w-full h-[14px] overflow-hidden text-left transition-opacity ${
                  !alive ? 'opacity-45' : isTarget ? 'ring-1 ring-[#fde047]' : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: 'rgba(10, 14, 12, 0.78)' }}
              >
                <div
                  className={`absolute inset-0 z-[2] hp-bar-gpu-layer hp-fill-hit ${
                    boss.enraged
                      ? 'bg-gradient-to-r from-[#ff4500] via-[#ff0033] to-[#990000]'
                      : 'bg-gradient-to-r from-[#ff0000] to-[#b30000]'
                  }`}
                  style={{ transform: `scaleX(${pct})` }}
                />
                <div className="relative z-[3] h-full px-2 flex items-center justify-between text-[9px] font-black text-white drop-shadow-[0_1px_2px_#000]">
                  <span className="truncate">
                    {boss.name}
                    {boss.enraged && (
                      <span className="ml-1 px-1 rounded bg-amber-400 text-[#1a0505] text-[8px]">狂暴</span>
                    )}
                  </span>
                  <span className="font-mono tabular-nums">{`${Math.max(0, Math.floor(boss.hp))} / ${boss.maxHp}`}</span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className={`absolute top-0 left-0 w-full h-[12px] z-[100] transition-all duration-500 ${showEnemyHpBar ? 'opacity-100' : 'opacity-0'} bg-black/40`}>
          <div className="hp-text transition-all duration-300">
            {`${Math.max(0, Math.floor(gameState.enemyHp))} / ${gameState.maxEnemyHp}`}
          </div>
          <div className={`absolute inset-0 bg-white opacity-30 z-[1] hp-bar-gpu-layer ${isEnemyHpIntro ? 'hp-buffer-slow' : 'hp-buffer-hit'}`}
               style={{ transform: showEnemyHpBar ? (isEnemyHpIntro ? 'scaleX(1)' : `scaleX(${enemyHpPercent})`) : 'scaleX(0)' }} />
          <div className={`absolute inset-0 bg-gradient-to-r from-[#ff0000] to-[#b30000] z-[2] hp-bar-gpu-layer ${isEnemyHpIntro ? 'hp-fill-slow' : 'hp-fill-hit'}`}
               style={{ transform: showEnemyHpBar ? (isEnemyHpIntro ? 'scaleX(1)' : `scaleX(${enemyHpPercent})`) : 'scaleX(0)' }} />
        </div>
      )}

      {multiBoss && showEnemyHpBar && (
        <div
          className={`absolute ${dualBosses ? 'top-[34px]' : 'top-[18px]'} left-1/2 -translate-x-1/2 z-[105] px-2.5 py-0.5 rounded-full bg-black/60 border border-[#d4af37]/45 text-[9.5px] font-black tracking-widest text-[#f7e6ba] pointer-events-none whitespace-nowrap`}
          data-testid="level1-phase-badge"
        >
          {multiBoss.storyTitle}
        </div>
      )}

      {/* 計時器 */}
      <button 
        type="button"
        aria-label={`剩餘 ${gameState.timer} 秒，點擊暫停`}
        onClick={onPause} 
        className={`absolute top-[28px] left-[12px] z-[200] cursor-pointer flex items-center justify-center transition-all duration-300 touch-manipulation ${isTimerWarning ? 'timer-warning' : ''} ${isDimmed ? 'opacity-40 grayscale-[0.5] scale-90' : 'opacity-100 grayscale-0 scale-100'}`} 
        style={{ 
          width: '50px',
          height: '50px',
          opacity: controlOpacity, 
          pointerEvents: timerVisible ? 'auto' : 'none', 
        }}
      >
        <div className="absolute inset-0 rounded-full bg-black/55 shadow-lg"></div>
        <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 50 50">
          <circle cx="25" cy="25" r={radius} fill="none" stroke={`${timerColor}22`} strokeWidth="1" />
          <circle 
            cx="25" cy="25" r={radius} fill="none" stroke={timerColor} strokeWidth="1" 
            strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
            className={`ease-linear ${gameState.timer === 0 ? 'transition-none' : 'transition-[stroke-dashoffset] duration-1000'}`}
          />
        </svg>
        <span className={`relative z-10 font-black text-[18px] ${isTimerWarning ? 'timer-text-active' : ''}`} style={{ color: timerColor }}>
          {gameState.timer}
        </span>
      </button>

      {/* 題型標籤 */}
      <div 
        className={`absolute top-[28px] right-[12px] rounded-full z-[200] flex items-center justify-center border font-black transition-all duration-300 ${isDimmed ? 'opacity-40 grayscale-[0.5] scale-90' : 'opacity-100 grayscale-0 scale-100'}`} 
        style={{ 
          color: 'var(--gold-accent)', 
          borderColor: 'rgba(212, 175, 55, 0.2)',
          width: `50px`, 
          height: `50px`,
          backgroundColor: 'rgba(0, 0, 0, 0.4)',
          opacity: controlOpacity, 
          pointerEvents: 'none', 
          boxShadow: '0 0 10px rgba(212, 175, 55, 0.1)', 
          backdropFilter: 'blur(8px)', 
          WebkitBackdropFilter: 'blur(8px)'
        }}
      >
        <span style={{ fontSize: '18px', letterSpacing: '-0.5px', transform: 'translate3d(-1px, 0, 0)', display: 'block' }}>
          {questionType || '--'}
        </span>
      </div>

      {/* 戰鬥控制欄 (自動/速度) */}
      {isAutoPlaying !== undefined && (
        <div 
          className="absolute top-[85px] left-[12px] z-[200] flex flex-col gap-2 transition-opacity duration-300"
          style={{ 
            opacity: controlOpacity, 
            pointerEvents: timerVisible ? 'auto' : 'none',
            willChange: 'opacity, transform'
          }}
        >
          {/* 自動開關（每關常駐） */}
          <button 
            type="button"
            aria-pressed={isAutoPlaying}
            aria-label={isAutoPlaying ? '關閉自動戰鬥' : '開啟自動戰鬥'}
            onClick={onAutoToggle}
            className={`rounded-lg cursor-pointer flex flex-col items-center justify-center border transition-all active:scale-90 touch-manipulation ${isAutoPlaying ? 'bg-amber-500/85 border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.3)]' : 'bg-black/55 border-white/15'}`}
            style={{ 
              width: '50px', 
              height: '40px', 
            }}
          >
            <span className={`text-[9px] font-bold mb-[1px] ${isAutoPlaying ? 'text-black' : 'text-gray-400'}`}>AUTO</span>
            <div className="flex items-center justify-center">
              {isAutoPlaying ? (
                 <span className="text-[13px] text-black font-black animate-pulse">ON</span>
              ) : (
                 <span className="text-[11px] text-[#ffd700] font-black tracking-tighter">OFF</span>
              )}
            </div>
          </button>

          {/* AUTO 開啟時才顯示：倍數／WIN／LOSE（AUTO 不再作廢經驗入帳；測試模式 begin(eligible=false) 仍不入帳） */}
          {isAutoPlaying && (
            <>
              <button 
                type="button"
                onClick={onSpeedToggle}
                aria-label={`倍數 ${speedMultiplier}X`}
                className="w-[50px] h-[32px] rounded-lg bg-black/55 border border-white/15 text-[#ffd700] text-[12px] font-black tracking-tighter active:scale-90 flex items-center justify-center"
              >
                {speedMultiplier}X
              </button>

              <button 
                type="button"
                onClick={onDebugVictory}
                className="w-[50px] h-[32px] rounded-lg bg-black/55 border border-white/15 text-emerald-400 text-[10px] font-black tracking-widest active:scale-90 flex items-center justify-center"
              >
                WIN
              </button>

              <button 
                type="button"
                onClick={onDebugGameOver}
                className="w-[50px] h-[32px] rounded-lg bg-black/55 border border-white/15 text-rose-400 text-[10px] font-black tracking-widest active:scale-90 flex items-center justify-center"
              >
                LOSE
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
});

export default HUD;
