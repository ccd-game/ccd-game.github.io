import { describe, expect, it } from 'vitest';
import {
  applySkillDamageBoost,
  castBattleSkill,
  emptyBattleBuffs,
  initBattleSkillSlots,
  isSkillSlotReady,
  pickDistractorIndicesToEliminate,
  tickBattleSkillsAfterTurn,
} from './battleSkills';

describe('battleSkills（戰鬥主動技引擎）', () => {
  it('依廟堂五槽陣容初始化主動技並支援全部 17 位聖賢', () => {
    const slots = initBattleSkillSlots([3, 1, 5, 7, 10]);
    expect(slots).toHaveLength(5);
    expect(slots[0]?.skillName).toBe('頹然就醉');
    expect(slots[1]?.skillName).toBe('怒髮衝冠');
    expect(slots[2]?.skillName).toBe('傳道解惑');
    expect(slots[3]?.skillName).toBe('天下歸仁');
    expect(slots[4]?.skillName).toBe('北定中原');
    expect(slots.every((s) => isSkillSlotReady(s))).toBe(true);
  });

  it('藺相如「怒髮衝冠」提供文鋒加成並於冷卻與回合後正確遞減', () => {
    const slots = initBattleSkillSlots([1, null, null, null, null]);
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
    expect(applySkillDamageBoost(100, res.buffs)).toBe(160);
    expect(isSkillSlotReady(res.slots[0])).toBe(false);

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
    let slots = initBattleSkillSlots([7, 1, 10, null, null]);
    let buffs = emptyBattleBuffs();

    // 施放藺相如 → 進冷卻
    const r1 = castBattleSkill({ slots, slotIndex: 1, buffs, maxPlayerHp: 1000, options: [], answers: [], usedIndices: new Set(), toastId: 1 });
    slots = r1.slots; buffs = r1.buffs;
    expect(slots[1]?.currentCooldown).toBeGreaterThan(0);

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
