/**
 * 《文言地城》戰鬥主動技純邏輯引擎（與廟堂 5 人隊伍實時聯動，不依賴 React／Firebase）。
 *
 * - 讀取廟堂目前出戰 5 格角色，對應 data/characters.ts 的真實主動技。
 * - 提供純狀態轉換函式（施放技能、計算排偽干擾字、回合結束冷卻推進、回復生命純輔助函式），
 *   確保不破壞 battleRules.test.ts 對 Boss 扣血路徑的契約鎖定。
 */
import { CHARACTER_DETAILS } from '../../data/characters';
import { CORRECT_ANSWER_DAMAGE } from '../../constants';
import { SPEED_MAX_MULTIPLIER } from './speedMultiplier';
import type { GameState } from '../../types';
import { PARTY_SIZE, ROSTER_BY_ID, type PartySlots } from './partySystem';

/**
 * 實戰傷害帽（防作弊 12 秒硬鎖保護，對齊 reply-006 §2.2）：
 * 任何主動技文鋒加成後的單擊傷害均封頂於 CORRECT_ANSWER_DAMAGE × SPEED_MAX_MULTIPLIER（300），
 * 數學嚴格保證 MIN_HITS_TO_WIN = 4，絕不會令正常快答玩家因開技低於 12 秒而被拒記分。
 */
export const MAX_SKILL_HIT_DAMAGE = CORRECT_ANSWER_DAMAGE * SPEED_MAX_MULTIPLIER;

/** 強力排偽技（排除 ≥ 3 個干擾字）須達此連破門檻才可施放（防「不會就排光」） */
export const ELIMINATE_STREAK_GATE = 2;

export interface BattleSkillSlot {
  slotIndex: number;
  charId: number;
  name: string;
  skillName: string;
  skillDesc: string;
  avatar?: string;
  bg?: string;
  bgPos?: string;
  tags: readonly string[];
  breakthrough?: number;
  maxCooldown: number;
  currentCooldown: number;
  usedCount: number;
  /** 若有每場使用上限（如孔子「天下歸仁」每場 1 次） */
  maxUses?: number;
  /** 若需連破門檻（如強力排偽技須連破 2 題） */
  requiredStreak?: number;
}

export interface SkillCastToast {
  id: number;
  caster: string;
  skillName: string;
  summary: string;
}

export interface BattleSkillBuffs {
  /** 當前攻擊力加成百分比（如 60 代表 +60%） */
  atkBonusPct: number;
  /** 剩餘強化回合數 */
  atkBuffTurns: number;
  /** 本回合被「排偽」技能隱藏／排除的 InputPad 索引 */
  eliminatedIndices: number[];
}

interface SkillEffectSpec {
  cooldown: number;
  maxUses?: number;
  healRatio?: number;
  atkBonusPct?: number;
  atkTurns?: number;
  eliminateCount?: number;
  timerBonusSec?: number;
  refreshOthersCount?: number;
}

/** 全部 17 位聖賢主動技的實戰效果規格表（緊扣 data/characters.ts 敘述） */
export const CHARACTER_SKILL_SPECS: Readonly<Record<number, SkillEffectSpec>> = {
  1:  { cooldown: 6, atkBonusPct: 60, atkTurns: 3 },                         // 藺相如：怒髮衝冠
  2:  { cooldown: 5, atkBonusPct: 55, atkTurns: 2, healRatio: 0.15 },        // 廉頗：趙之良將
  3:  { cooldown: 5, healRatio: 0.30, timerBonusSec: 4 },                    // 柳宗元：頹然就醉
  4:  { cooldown: 6, healRatio: 0.30, timerBonusSec: 6 },                    // 范仲淹：先憂後樂
  5:  { cooldown: 5, eliminateCount: 4 },                                    // 韓愈：傳道解惑
  6:  { cooldown: 5, timerBonusSec: 10, atkBonusPct: 35, atkTurns: 1 },      // 荀子：鍥而不舍
  7:  { cooldown: 8, maxUses: 1, healRatio: 1.0 },                           // 孔子：天下歸仁（全滿，每場 1 次）
  8:  { cooldown: 7, healRatio: 0.25, atkBonusPct: 45, atkTurns: 2 },        // 孟子：舍生取義（對齊 desc CD 7）
  9:  { cooldown: 6, eliminateCount: 3, timerBonusSec: 8 },                  // 莊子：逍遙寢卧
  10: { cooldown: 7, refreshOthersCount: 2, timerBonusSec: 5 },              // 諸葛亮：北定中原
  11: { cooldown: 7, atkBonusPct: 75, atkTurns: 2 },                         // 蘇洵：抱薪救火（對齊 desc CD 7）
  12: { cooldown: 5, healRatio: 0.20, timerBonusSec: 8 },                    // 王維：清泉石上
  13: { cooldown: 7, atkBonusPct: 80, atkTurns: 3 },                         // 李白：影月三人
  14: { cooldown: 6, eliminateCount: 4, atkBonusPct: 40, atkTurns: 1 },      // 杜甫：登樓望遠
  15: { cooldown: 7, atkBonusPct: 65, atkTurns: 2, eliminateCount: 2 },      // 蘇軾：大江東去（對齊 desc CD 7）
  16: { cooldown: 6, eliminateCount: 5 },                                    // 李清照：尋尋覓覓
  17: { cooldown: 7, atkBonusPct: 70, atkTurns: 3 },                         // 辛棄疾：燈火闌珊
};

export function emptyBattleBuffs(): BattleSkillBuffs {
  return { atkBonusPct: 0, atkBuffTurns: 0, eliminatedIndices: [] };
}

export function resolveSkillDescForBreakthrough(desc: string, breakthrough: number = 0): string {
  const tier = Math.max(0, Math.min(5, Math.floor(breakthrough)));
  return desc.replace(/\d+(?:\.\d+)?(?:／\d+(?:\.\d+)?){5}/g, (match) => {
    const parts = match.split('／');
    return parts[tier] ?? match;
  });
}

function parseTierCooldown(desc: string, breakthrough: number, fallback: number): number {
  const m = desc.match(/冷卻\s*(\d+(?:／\d+){5})\s*回合/);
  if (!m) return fallback;
  const parts = m[1].split('／').map((n) => Number(n));
  const tier = Math.max(0, Math.min(5, Math.floor(breakthrough)));
  return Number.isFinite(parts[tier]) ? parts[tier] : fallback;
}

/** 依廟堂 5 槽陣容初始化戰鬥主動技列（固定 5 格，空槽為 null） */
export function initBattleSkillSlots(
  partySlots: PartySlots,
  breakthroughByChar: Readonly<Record<number, number>> = {},
): (BattleSkillSlot | null)[] {
  const out: (BattleSkillSlot | null)[] = [];
  for (let i = 0; i < PARTY_SIZE; i++) {
    const cid = partySlots[i];
    if (cid == null) {
      out.push(null);
      continue;
    }
    const roster = ROSTER_BY_ID[cid];
    const detail = CHARACTER_DETAILS[cid];
    const activeSkill = detail?.activeSkills?.[0];
    const spec = CHARACTER_SKILL_SPECS[cid];
    if (!roster || !activeSkill || !spec) {
      out.push(null);
      continue;
    }
    const bt = Math.max(0, Math.min(5, Math.floor(breakthroughByChar[cid] ?? 0)));
    const maxCd = parseTierCooldown(activeSkill.desc, bt, spec.cooldown);
    const requiredStreak = (spec.eliminateCount ?? 0) >= 3 ? ELIMINATE_STREAK_GATE : undefined;
    out.push({
      slotIndex: i,
      charId: cid,
      name: roster.name,
      skillName: activeSkill.name,
      skillDesc: activeSkill.desc,
      avatar: roster.avatar,
      bg: roster.bg,
      bgPos: roster.bgPos,
      tags: roster.tags,
      breakthrough: bt,
      maxCooldown: maxCd,
      currentCooldown: maxCd,
      usedCount: 0,
      maxUses: spec.maxUses,
      requiredStreak,
    });
  }
  return out;
}

export function isSkillSlotReady(slot: BattleSkillSlot | null, currentStreak: number = 0): boolean {
  if (!slot) return false;
  if (slot.currentCooldown > 0) return false;
  if (slot.maxUses != null && slot.usedCount >= slot.maxUses) return false;
  if (slot.requiredStreak != null && currentStreak < slot.requiredStreak) return false;
  return true;
}

/**
 * 挑選要被「排偽」技能隱藏的干擾字索引：
 * 嚴格保護所有可接受答案所需要的字元與出現次數，絕不誤刪正解字卡！
 */
export function pickDistractorIndicesToEliminate(
  options: readonly string[],
  answers: readonly string[],
  usedIndices: ReadonlySet<number>,
  alreadyEliminated: readonly number[],
  count: number
): number[] {
  if (count <= 0 || options.length === 0) return [];
  // 統計任一可接受答案對每個字元的最大需求次數
  const needed = new Map<string, number>();
  for (const ans of answers) {
    const freq = new Map<string, number>();
    for (const ch of Array.from(ans)) {
      freq.set(ch, (freq.get(ch) ?? 0) + 1);
    }
    for (const [ch, n] of freq.entries()) {
      needed.set(ch, Math.max(needed.get(ch) ?? 0, n));
    }
  }

  const elimSet = new Set(alreadyEliminated);
  // 先扣除未被使用且未被排除的答案保留配額
  const reserved = new Map<string, number>();
  const removable: number[] = [];
  for (let i = 0; i < options.length; i++) {
    if (usedIndices.has(i) || elimSet.has(i)) continue;
    const ch = options[i];
    const req = needed.get(ch) ?? 0;
    const kept = reserved.get(ch) ?? 0;
    if (kept < req) {
      reserved.set(ch, kept + 1);
    } else {
      removable.push(i);
    }
  }
  return removable.slice(0, count);
}

export interface CastSkillInput {
  slots: readonly (BattleSkillSlot | null)[];
  slotIndex: number;
  buffs: BattleSkillBuffs;
  maxPlayerHp: number;
  options: readonly string[];
  answers: readonly string[];
  usedIndices: ReadonlySet<number>;
  toastId: number;
  /** 當前連破數（供強力排偽技能連擊閘判定） */
  currentStreak?: number;
}

export interface CastSkillResult {
  casted: boolean;
  slots: (BattleSkillSlot | null)[];
  buffs: BattleSkillBuffs;
  healAmount: number;
  timerBonusSec: number;
  toast: SkillCastToast | null;
}

export function castBattleSkill(input: CastSkillInput): CastSkillResult {
  const { slots, slotIndex, buffs, maxPlayerHp, options, answers, usedIndices, toastId, currentStreak = 0 } = input;
  const caster = slots[slotIndex] ?? null;
  if (!isSkillSlotReady(caster, currentStreak) || !caster) {
    return { casted: false, slots: [...slots], buffs, healAmount: 0, timerBonusSec: 0, toast: null };
  }
  const spec = CHARACTER_SKILL_SPECS[caster.charId];
  if (!spec) {
    return { casted: false, slots: [...slots], buffs, healAmount: 0, timerBonusSec: 0, toast: null };
  }

  const nextSlots = slots.map((s, i) => {
    if (!s) return null;
    if (i === slotIndex) {
      return {
        ...s,
        currentCooldown: s.maxCooldown,
        usedCount: s.usedCount + 1,
      };
    }
    return { ...s };
  });

  const parts: string[] = [];
  let healAmount = 0;
  let timerBonusSec = 0;
  let nextAtkBonus = buffs.atkBonusPct;
  let nextAtkTurns = buffs.atkBuffTurns;
  let nextEliminated = [...buffs.eliminatedIndices];

  if (spec.healRatio && spec.healRatio > 0) {
    healAmount = Math.round(maxPlayerHp * spec.healRatio);
    parts.push(spec.healRatio >= 1 ? '氣血全滿' : `氣血 +${healAmount}`);
  }

  if (spec.atkBonusPct && spec.atkTurns) {
    nextAtkBonus = Math.max(nextAtkBonus, spec.atkBonusPct);
    nextAtkTurns = Math.max(nextAtkTurns, spec.atkTurns);
    parts.push(`文鋒 +${spec.atkBonusPct}%（${spec.atkTurns}回合）`);
  }

  if (spec.eliminateCount && spec.eliminateCount > 0) {
    const picked = pickDistractorIndicesToEliminate(
      options,
      answers,
      usedIndices,
      nextEliminated,
      spec.eliminateCount
    );
    if (picked.length > 0) {
      nextEliminated = [...nextEliminated, ...picked];
      parts.push(`排去 ${picked.length} 個干擾字`);
    }
  }

  if (spec.timerBonusSec && spec.timerBonusSec > 0) {
    timerBonusSec = spec.timerBonusSec;
    parts.push(`倒數 +${spec.timerBonusSec} 秒`);
  }

  if (spec.refreshOthersCount && spec.refreshOthersCount > 0) {
    let refreshed = 0;
    for (let i = 0; i < nextSlots.length && refreshed < spec.refreshOthersCount; i++) {
      const s = nextSlots[i];
      if (i !== slotIndex && s && s.currentCooldown > 0) {
        s.currentCooldown = 0;
        refreshed += 1;
      }
    }
    parts.push(refreshed > 0 ? `刷新 ${refreshed} 名隊友冷卻` : '隊友皆已就緒');
  }

  return {
    casted: true,
    slots: nextSlots,
    buffs: {
      atkBonusPct: nextAtkBonus,
      atkBuffTurns: nextAtkTurns,
      eliminatedIndices: nextEliminated,
    },
    healAmount,
    timerBonusSec,
    toast: {
      id: toastId,
      caster: caster.name,
      skillName: caster.skillName,
      summary: parts.join(' · ') || '技能發動',
    },
  };
}

/** 回合結算（進入下一題時）推進所有主動技冷卻與增益回合，並清空本題排偽列表 */
export function tickBattleSkillsAfterTurn(
  slots: readonly (BattleSkillSlot | null)[],
  buffs: BattleSkillBuffs
): { slots: (BattleSkillSlot | null)[]; buffs: BattleSkillBuffs } {
  const nextSlots = slots.map((s) =>
    s ? { ...s, currentCooldown: Math.max(0, s.currentCooldown - 1) } : null
  );
  const nextTurns = Math.max(0, buffs.atkBuffTurns - 1);
  return {
    slots: nextSlots,
    buffs: {
      atkBonusPct: nextTurns > 0 ? buffs.atkBonusPct : 0,
      atkBuffTurns: nextTurns,
      eliminatedIndices: [],
    },
  };
}

/** 套用主動技文鋒加成後的傷害（受 MAX_SKILL_HIT_DAMAGE 軟頂保護，確保 ≥ MIN_HITS_TO_WIN） */
export function applySkillDamageBoost(baseDamage: number, buffs: BattleSkillBuffs): number {
  if (buffs.atkBonusPct <= 0 || buffs.atkBuffTurns <= 0) return baseDamage;
  const boosted = Math.max(0, Math.round(baseDamage * (1 + buffs.atkBonusPct / 100)));
  return Math.min(Math.max(baseDamage, MAX_SKILL_HIT_DAMAGE), boosted);
}

/** 純狀態更新輔助：套用主動技回復氣血與延長倒數（不碰 Boss 扣血路徑） */
export function applySkillStateDelta(
  prev: GameState,
  healAmount: number,
  timerBonusSec: number,
  maxTurnTime: number
): GameState {
  if (healAmount <= 0 && timerBonusSec <= 0) return prev;
  const nextHp = healAmount > 0 ? Math.min(prev.maxPlayerHp, prev.playerHp + healAmount) : prev.playerHp;
  const nextTimer = timerBonusSec > 0 ? Math.min(maxTurnTime, prev.timer + timerBonusSec) : prev.timer;
  return {
    ...prev,
    playerHp: nextHp,
    timer: nextTimer,
  };
}
