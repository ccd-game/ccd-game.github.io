import { describe, expect, it } from 'vitest';
import { BOSS_MAX_HP } from '../../constants';
import { MIN_HITS_TO_WIN } from './scoring';
import {
  MAX_SKILL_HIT_DAMAGE,
  applySkillDamageBoost,
  castBattleSkill,
  emptyBattleBuffs,
  initBattleSkillSlots,
  isSkillSlotReady,
  pickDistractorIndicesToEliminate,
  resolveSkillDescForBreakthrough,
  tickBattleSkillsAfterTurn,
} from './battleSkills';

describe('battleSkills（戰鬥主動技引擎）', () => {
  it('依廟堂五槽陣容初始化主動技：全部技能依突破等級套用開場冷卻，且可依突破段數解析單一說明', () => {
    const slots = initBattleSkillSlots([3, 1, 5, 7, 10], { 7: 5 });
    expect(slots).toHaveLength(5);
    expect(slots[0]?.skillName).toBe('頹然就醉');
    expect(slots[1]?.skillName).toBe('怒髮衝冠');
    expect(slots[2]?.skillName).toBe('不拘於時');
    expect(slots[3]?.skillName).toBe('天下歸仁');
    expect(slots[4]?.skillName).toBe('北定中原');

    expect(isSkillSlotReady(slots[0])).toBe(false);
    expect(isSkillSlotReady(slots[1])).toBe(false);
    expect(slots[0]?.currentCooldown).toBe(slots[0]?.maxCooldown);
    expect(slots[1]?.currentCooldown).toBe(slots[1]?.maxCooldown);
    expect(slots[3]?.maxCooldown).toBe(5);
    expect(slots[3]?.currentCooldown).toBe(5);

    const resolved = resolveSkillDescForBreakthrough('攻擊力＋50／60／70／80／90／100％，冷卻 10／9／8／7／6／5 回合。', 2);
    expect(resolved).toBe('攻擊力＋70％，冷卻 8 回合。');
  });

  it('文鋒加成受 MAX_SKILL_HIT_DAMAGE（300）封頂保護，數學保證至少 MIN_HITS_TO_WIN（4）擊才可擊倒 Boss', () => {
    expect(MAX_SKILL_HIT_DAMAGE).toBe(300);
    expect(MAX_SKILL_HIT_DAMAGE * (MIN_HITS_TO_WIN - 1)).toBeLessThan(BOSS_MAX_HP);

    const slots = initBattleSkillSlots([1, null, null, null, null]).map((s) => (s ? { ...s, currentCooldown: 0 } : null));
    const res = castBattleSkill({
      slots,
      slotIndex: 0,
      buffs: emptyBattleBuffs(),
      maxPlayerHp: 1000,
      options: ['天', '地'],
      answers: ['天'],
      usedIndices: new Set(),
      toastId: 1,
    });
    expect(res.casted).toBe(true);
    expect(res.buffs.atkBonusPct).toBe(60);
    expect(res.buffs.atkBuffTurns).toBe(3);
    // 一般傷害（100）享受完整 +60% → 160；高速 300 傷害受 300 封頂保護（絕不破 12 秒下限）
    expect(applySkillDamageBoost(100, res.buffs)).toBe(160);
    expect(applySkillDamageBoost(300, res.buffs)).toBe(300);
    expect(isSkillSlotReady(res.slots[0])).toBe(false);

    // 韓愈（排偽 4 字）受連擊閘保護：CD 歸 0 後仍須連破 ≥ 2 題才就緒
    const hanSlots = initBattleSkillSlots([5, null, null, null, null]).map((s) => (s ? { ...s, currentCooldown: 0 } : null));
    expect(isSkillSlotReady(hanSlots[0], 0)).toBe(false);
    expect(isSkillSlotReady(hanSlots[0], 1)).toBe(false);
    expect(isSkillSlotReady(hanSlots[0], 2)).toBe(true);

    const ticked = tickBattleSkillsAfterTurn(res.slots, res.buffs);
    expect(ticked.slots[0]?.currentCooldown).toBe(5);
    expect(ticked.buffs.atkBuffTurns).toBe(2);
  });

  it('韓愈「傳道解惑」只排除干擾字，絕不誤刪正解字卡', () => {
    const options = ['天', '地', '人', '和', '風', '雨', '山', '水'];
    const picked = pickDistractorIndicesToEliminate(options, ['天地', '天人'], new Set(), [], 4);
    expect(picked).toHaveLength(4);
    const eliminatedChars = picked.map((i) => options[i]);
    expect(eliminatedChars).not.toContain('天');
    expect(eliminatedChars).not.toContain('地');
    expect(eliminatedChars).not.toContain('人');
  });

  it('孔子「天下歸仁」每場僅可用 1 次；諸葛亮「北定中原」可刷新隊友冷卻', () => {
    let slots = initBattleSkillSlots([7, 1, 10, null, null]).map((s) => (s ? { ...s, currentCooldown: 0 } : null));
    let buffs = emptyBattleBuffs();

    // 施放藺相如 → 進冷卻；推進 1 回合讓諸葛亮（開場 CD=1）就緒
    const r1 = castBattleSkill({ slots, slotIndex: 1, buffs, maxPlayerHp: 1000, options: [], answers: [], usedIndices: new Set(), toastId: 1 });
    const t1 = tickBattleSkillsAfterTurn(r1.slots, r1.buffs);
    slots = t1.slots; buffs = t1.buffs;
    expect(slots[1]?.currentCooldown).toBeGreaterThan(0);
    expect(isSkillSlotReady(slots[2])).toBe(true);

    // 施放諸葛亮 → 刷新藺相如冷卻
    const r2 = castBattleSkill({ slots, slotIndex: 2, buffs, maxPlayerHp: 1000, options: [], answers: [], usedIndices: new Set(), toastId: 2 });
    slots = r2.slots; buffs = r2.buffs;
    expect(slots[1]?.currentCooldown).toBe(0);

    // 施放孔子 → 回滿血且達到 maxUses=1，不可再次就緒
    const r3 = castBattleSkill({ slots, slotIndex: 0, buffs, maxPlayerHp: 1000, options: [], answers: [], usedIndices: new Set(), toastId: 3 });
    expect(r3.healAmount).toBe(1000);
    expect(isSkillSlotReady({ ...r3.slots[0]!, currentCooldown: 0 })).toBe(false);
  });
});
