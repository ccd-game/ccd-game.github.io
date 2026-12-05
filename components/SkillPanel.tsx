import React from 'react';
import { SKILL_PANEL_COPY } from '../src/config/skillPanelCopy';
import {
  isSkillSlotReady,
  type BattleSkillBuffs,
  type BattleSkillSlot,
  type SkillCastToast,
} from '../src/lib/battleSkills';

interface SkillPanelProps {
  slots?: readonly (BattleSkillSlot | null)[];
  buffs?: BattleSkillBuffs;
  currentStreak?: number;
  disabled?: boolean;
  onCastSkill?: (slotIndex: number) => void;
  activeToast?: SkillCastToast | null;
}

const SkillPanel: React.FC<SkillPanelProps> = ({
  slots = [null, null, null, null, null],
  buffs,
  currentStreak = 0,
  disabled = true,
  onCastSkill,
  activeToast = null,
}) => {
  const padded = Array.from({ length: 5 }, (_, i) => slots[i] ?? null);
  const hasAtkBuff = Boolean(buffs && buffs.atkBonusPct > 0 && buffs.atkBuffTurns > 0);

  return (
    <div
      className="relative flex items-center justify-center h-full mx-auto"
      aria-label={SKILL_PANEL_COPY.panelHint}
      style={{
        width: '100%',
        padding: '0 10px',
        gap: '8px',
        background: 'transparent',
      }}
    >
      {/* 主動技發動橫幅提示 / 增益狀態膠囊（浮於技能槽上方，不遮題目與字卡） */}
      {(activeToast || hasAtkBuff) && (
        <div className="absolute -top-7 left-0 right-0 flex items-center justify-center gap-2 pointer-events-none z-[130] px-3">
          {activeToast ? (
            <div
              key={activeToast.id}
              data-testid="skill-cast-toast"
              className="px-3 py-0.5 rounded-full bg-[#10201b]/95 border border-[#d4af37]/75 text-[11px] font-black tracking-wider text-[#f7e6ba] shadow-[0_4px_16px_rgba(0,0,0,0.65)] animate-simpleFadeIn whitespace-nowrap max-w-full truncate"
              style={{ fontFamily: "'LXGW WenKai Mono TC', monospace" }}
            >
              <span className="text-[#4ade80] mr-1">【{activeToast.caster}】</span>
              <span>{activeToast.skillName}</span>
              <span className="text-[#f0d484] ml-1.5">· {activeToast.summary}</span>
            </div>
          ) : hasAtkBuff && buffs ? (
            <div
              data-testid="skill-atk-buff"
              className="px-2.5 py-0.5 rounded-full bg-[#241b0d]/92 border border-[#facc15]/60 text-[10px] font-black tracking-widest text-[#fde047] shadow-[0_2px_10px_rgba(0,0,0,0.5)]"
              style={{ fontFamily: "'LXGW WenKai Mono TC', monospace" }}
            >
              文鋒 +{buffs.atkBonusPct}% · 餘 {buffs.atkBuffTurns} 回合
            </div>
          ) : null}
        </div>
      )}

      {padded.map((slot, i) => {
        if (!slot) {
          return (
            <button
              key={i}
              type="button"
              disabled
              aria-disabled="true"
              aria-label={`空技能槽 ${i + 1}`}
              className="aspect-square h-[90%] rounded-xl flex items-center justify-center relative overflow-hidden opacity-45 cursor-default"
              style={{
                background: 'rgba(14, 24, 21, 0.42)',
                border: '1px solid rgba(212, 175, 55, 0.22)',
                flexShrink: 0,
                maxWidth: '58px',
              }}
            >
              <span className="text-[9px] tracking-[1px] font-bold text-[#e6d5a9]/40 select-none pointer-events-none">
                空位
              </span>
            </button>
          );
        }

        const ready = isSkillSlotReady(slot, currentStreak);
        const exhausted = slot.maxUses != null && slot.usedCount >= slot.maxUses;
        const streakLocked = !exhausted && slot.currentCooldown === 0 && slot.requiredStreak != null && currentStreak < slot.requiredStreak;
        const canTap = ready && !disabled && Boolean(onCastSkill);
        const isLeader = i === 0;

        return (
          <button
            key={i}
            type="button"
            data-testid={`battle-skill-slot-${i}`}
            disabled={!canTap}
            onClick={() => canTap && onCastSkill?.(i)}
            title={`${slot.name}・${slot.skillName}：${slot.skillDesc}`}
            aria-label={`${slot.name} 主動技 ${slot.skillName}${ready ? '（可發動）' : exhausted ? '（本場已用）' : `（冷卻 ${slot.currentCooldown} 回合）`}`}
            className={`aspect-square h-[92%] rounded-xl flex items-center justify-center relative overflow-hidden transition-all ${
              canTap
                ? 'cursor-pointer active:scale-92 hover:brightness-110'
                : 'cursor-default opacity-80'
            }`}
            style={{
              backgroundColor: '#10201b',
              border: canTap
                ? `2px solid ${isLeader ? '#fde047' : '#4ade80'}`
                : '1.5px solid rgba(212, 175, 55, 0.34)',
              boxShadow: canTap
                ? (isLeader
                    ? '0 0 14px rgba(250, 204, 21, 0.55), inset 0 0 8px rgba(250, 204, 21, 0.25)'
                    : '0 0 12px rgba(74, 222, 128, 0.48), inset 0 0 8px rgba(74, 222, 128, 0.20)')
                : '0 2px 6px rgba(0,0,0,0.35)',
              flexShrink: 0,
              maxWidth: '60px',
            }}
          >
            {/* 角色背景與立繪 */}
            {slot.bg && (
              <img
                src={slot.bg}
                alt=""
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
                style={slot.bgPos ? { objectPosition: slot.bgPos } : undefined}
              />
            )}
            {slot.avatar ? (
              <img
                src={slot.avatar}
                alt={slot.name}
                draggable={false}
                className="relative z-10 w-full h-full object-cover object-top scale-[1.22] pointer-events-none"
              />
            ) : (
              <span
                className="relative z-10 text-[18px] font-black text-[#f5e3ad] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] -mt-2 pointer-events-none"
                style={{ fontFamily: "'LXGW WenKai Mono TC', serif" }}
              >
                {slot.name.slice(0, 1)}
              </span>
            )}

            {/* 主將徽記 */}
            {isLeader && (
              <span className="absolute top-0.5 left-0.5 z-20 px-1 rounded bg-[#d4af37] text-[#0e1513] text-[7.5px] font-black leading-tight pointer-events-none">
                隊
              </span>
            )}

            {/* 底部技能名標籤 */}
            <span
              className="absolute bottom-0 left-0 right-0 z-20 py-0.5 text-[8.5px] font-black tracking-tight text-center truncate px-0.5 pointer-events-none"
              style={{
                background: 'linear-gradient(to top, rgba(6, 15, 12, 0.94) 65%, rgba(6, 15, 12, 0.45) 100%)',
                color: canTap ? '#fef08a' : '#d6d0c0',
              }}
            >
              {slot.skillName}
            </span>

            {/* 冷卻中／連擊充能中／已用遮罩 */}
            {!ready && (
              <div className="absolute inset-0 z-30 bg-black/62 flex items-center justify-center pointer-events-none">
                <span className="text-[10.5px] font-black text-[#f0d484] drop-shadow-[0_1px_3px_#000] tabular-nums">
                  {exhausted ? '已用' : streakLocked ? `${slot.requiredStreak}連啟` : `${slot.currentCooldown}`}
                </span>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default SkillPanel;
