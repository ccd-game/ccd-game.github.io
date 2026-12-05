import { describe, expect, it } from 'vitest';
import {
  PARTY_STORAGE_KEY,
  computeCharacterStats,
  computePartySummary,
  createDefaultPartyState,
  equipItemForCharacter,
  findEquipmentOwner,
  getOwnedPartyRoster,
  loadPartyState,
  promoteToLeader,
  resetActivePreset,
  savePartyState,
  setActivePreset,
  setSlotCharacter,
  swapPartySlots,
  unequipSlotForCharacter,
  type StorageLike,
} from './partySystem';

function memoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v); },
  };
}

describe('partySystem（廟堂五人隊伍與裝備配置）', () => {
  it('預設陣容含 5 槽與有效主將技、總戰力', () => {
    const state = createDefaultPartyState();
    const summary = computePartySummary(state.presets[0].slots, state.equipmentByChar);
    expect(summary.memberCount).toBe(5);
    expect(summary.leaderId).toBe(3); // 柳宗元
    expect(summary.leaderSkill?.name).toBe('萬化冥合');
    expect(summary.totalHp).toBeGreaterThan(4500);
    expect(summary.totalAtk).toBeGreaterThan(450);
  });

  it('setSlotCharacter 自動互換重複角色並支援移出空槽', () => {
    let state = createDefaultPartyState();
    // 預設 [3, 1, 2, 7, 10]；把 7（孔子）放到 Slot 0 → 與 3（柳宗元）互換
    state = setSlotCharacter(state, 0, 7);
    expect(state.presets[0].slots).toEqual([7, 1, 2, 3, 10]);

    // 移出 Slot 4
    state = setSlotCharacter(state, 4, null);
    expect(state.presets[0].slots).toEqual([7, 1, 2, 3, null]);

    // 放入原本不在陣中的 13（李白）
    state = setSlotCharacter(state, 4, 13);
    expect(state.presets[0].slots).toEqual([7, 1, 2, 3, 13]);
  });

  it('promoteToLeader 可一鍵將隊員升為主將並即時更新共鳴提示', () => {
    let state = createDefaultPartyState();
    state = promoteToLeader(state, 3); // 孔子（index 3）升為主將
    expect(state.presets[0].slots[0]).toBe(7);
    const summary = computePartySummary(state.presets[0].slots, state.equipmentByChar);
    expect(summary.leaderSkill?.name).toBe('至聖先師');
    expect(summary.synergyNote).toContain('儒家共鳴');
  });

  it('equipItemForCharacter 強制唯一持有並自動自原持有者移轉，且正確加總屬性', () => {
    let state = createDefaultPartyState();
    // 預設 wp_biyu_xiao 由 3（柳宗元）佩戴；給 7（孔子）穿戴 wp_chunchiu_bi 後再轉給柳宗元
    state = equipItemForCharacter(state, 7, 'wp_chunchiu_bi');
    expect(findEquipmentOwner(state, 'wp_chunchiu_bi')).toBe(7);

    state = equipItemForCharacter(state, 3, 'wp_chunchiu_bi');
    expect(findEquipmentOwner(state, 'wp_chunchiu_bi')).toBe(3);
    expect(state.equipmentByChar[7].weapon).toBeNull();
    expect(state.equipmentByChar[3].weapon).toBe('wp_chunchiu_bi');

    const stats = computeCharacterStats(3, state.equipmentByChar[3]);
    // 柳宗元 850/78 + 春秋朱筆(120/28) + 西山霧隱珮(100/10) + 師說傳道卷(95/12)
    expect(stats.totalHp).toBe(850 + 120 + 100 + 95);
    expect(stats.totalAtk).toBe(78 + 28 + 10 + 12);

    // 卸下兵刃
    state = unequipSlotForCharacter(state, 3, 'weapon');
    expect(state.equipmentByChar[3].weapon).toBeNull();
  });

  it('支援三組陣容持久化與損毀資料安全降級', () => {
    const store = memoryStorage();
    let state = createDefaultPartyState();
    state = setActivePreset(state, 2); // 陣容三（李白單人）
    const soloSummary = computePartySummary(state.presets[2].slots, state.equipmentByChar);
    expect(soloSummary.memberCount).toBe(1);
    expect(soloSummary.synergyNote).toContain('單人上陣');

    savePartyState(state, store);
    const loaded = loadPartyState(store);
    expect(loaded.activePreset).toBe(2);
    expect(loaded.presets[2].slots).toEqual([13, null, null, null, null]);

    // 損毀 JSON 安全還原預設
    store.setItem(PARTY_STORAGE_KEY, '{bad');
    expect(loadPartyState(store).presets[0].slots).toEqual([3, 1, 2, 7, 10]);
  });

  it('遊客模式開通全部 17 位聖賢，並支援拖放互換與重置陣容', () => {
    expect(getOwnedPartyRoster(true)).toHaveLength(17);
    expect(getOwnedPartyRoster(false)).toHaveLength(6);

    let state = createDefaultPartyState();
    state = swapPartySlots(state, 0, 4);
    expect(state.presets[0].slots).toEqual([10, 1, 2, 7, 3]);

    state = resetActivePreset(state);
    expect(state.presets[0].slots).toEqual([3, 1, 2, 7, 10]);
  });
});
