import { describe, expect, it } from 'vitest';
import {
  MAX_BREAKTHROUGH,
  PARTY_STORAGE_KEY,
  computeCharacterStats,
  computePartySummary,
  createDefaultPartyState,
  equipItemForCharacter,
  findEquipmentOwner,
  getBreakthroughLevel,
  getOwnedPartyRoster,
  loadPartyState,
  promoteToLeader,
  ratedCombatStat,
  resetActivePreset,
  savePartyState,
  setActivePreset,
  setSlotCharacter,
  swapPartySlots,
  unequipSlotForCharacter,
  upgradeBreakthrough,
  type StorageLike,
} from './partySystem';
import { EQUIP_SLOTS_ORDER, EQUIPMENT_BY_ID } from '../../data/equipment';

function memoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v); },
  };
}

describe('partySystem（豪杰五人隊伍、四件裝備與突破系統）', () => {
  it('預設陣容含 5 槽與有效主將技、總戰力', () => {
    const state = createDefaultPartyState();
    const summary = computePartySummary(state.presets[0].slots, state.equipmentByChar, state.breakthroughByChar);
    expect(summary.memberCount).toBe(5);
    expect(summary.leaderId).toBe(3); // 柳宗元
    expect(summary.leaderSkill?.name).toBe('萬化冥合');
    expect(summary.totalHp).toBeGreaterThan(4500);
    expect(summary.totalAtk).toBeGreaterThan(450);
  });

  it('預設配裝均存在於典庫、槽位相符且不重複', () => {
    const state = createDefaultPartyState();
    const ownedItems = new Set<string>();
    for (const loadout of Object.values(state.equipmentByChar)) {
      for (const slot of EQUIP_SLOTS_ORDER) {
        const itemId = loadout[slot];
        if (itemId === null) continue;
        expect(EQUIPMENT_BY_ID[itemId]?.slot).toBe(slot);
        expect(ownedItems.has(itemId)).toBe(false);
        ownedItems.add(itemId);
      }
    }
  });

  it('setSlotCharacter 自動互換重複角色並支援移出空槽', () => {
    let state = createDefaultPartyState();
    state = setSlotCharacter(state, 0, 7);
    expect(state.presets[0].slots).toEqual([7, 1, 2, 3, 10]);

    state = setSlotCharacter(state, 4, null);
    expect(state.presets[0].slots).toEqual([7, 1, 2, 3, null]);

    state = setSlotCharacter(state, 4, 13);
    expect(state.presets[0].slots).toEqual([7, 1, 2, 3, 13]);
  });

  it('promoteToLeader 可一鍵將隊員升為主將並即時更新共鳴提示', () => {
    let state = createDefaultPartyState();
    state = promoteToLeader(state, 3);
    expect(state.presets[0].slots[0]).toBe(7);
    const summary = computePartySummary(state.presets[0].slots, state.equipmentByChar, state.breakthroughByChar);
    expect(summary.leaderSkill?.name).toBe('至聖先師');
    expect(summary.synergyNote).toContain('儒家共鳴');
  });

  it('四件裝備（帽／衣／武／寶）強制唯一持有、自動移轉並正確加總屬性與突破加成', () => {
    let state = createDefaultPartyState();
    const weaponId = 'eq-jue-1-weapon';
    state = equipItemForCharacter(state, 7, weaponId);
    expect(findEquipmentOwner(state, weaponId)).toBe(7);

    state = equipItemForCharacter(state, 3, weaponId);
    expect(findEquipmentOwner(state, weaponId)).toBe(3);
    expect(state.equipmentByChar[7].weapon).toBeNull();
    expect(state.equipmentByChar[3].weapon).toBe(weaponId);

    // 穿戴絕品冠帽與衣袍
    state = equipItemForCharacter(state, 3, 'eq-jue-2-hat');
    state = equipItemForCharacter(state, 3, 'eq-jue-2-armor');

    const statsBt0 = computeCharacterStats(3, state.equipmentByChar[3], 0);
    // 柳宗元 850/78 + 當前典庫中的帽、衣、武、寶屬性。
    expect(statsBt0.totalHp).toBe(850 + 118 + 205 + 25 + 92);
    expect(statsBt0.totalAtk).toBe(78 + 10 + 11 + 35 + 18);

    // 突破至 5 破夾限驗證
    let btState = state;
    for (let i = 0; i < 8; i++) {
      btState = upgradeBreakthrough(btState, 3);
    }
    expect(getBreakthroughLevel(btState, 3)).toBe(MAX_BREAKTHROUGH);
    const statsBt5 = computeCharacterStats(3, btState.equipmentByChar[3], getBreakthroughLevel(btState, 3));
    expect(statsBt5.totalHp).toBeGreaterThan(statsBt0.totalHp);
    expect(statsBt5.totalAtk).toBeGreaterThan(statsBt0.totalAtk);

    // 卸下兵武
    state = unequipSlotForCharacter(state, 3, 'weapon');
    expect(state.equipmentByChar[3].weapon).toBeNull();
  });

  it('支援三組陣容＋突破持久化，並對舊版三槽存檔與損毀資料安全降級', () => {
    const store = memoryStorage();
    let state = createDefaultPartyState();
    state = setActivePreset(state, 2);
    state = upgradeBreakthrough(state, 13);
    const soloSummary = computePartySummary(state.presets[2].slots, state.equipmentByChar, state.breakthroughByChar);
    expect(soloSummary.memberCount).toBe(1);
    expect(soloSummary.synergyNote).toContain('單人上陣');

    savePartyState(state, store);
    const loaded = loadPartyState(store);
    expect(loaded.activePreset).toBe(2);
    expect(loaded.presets[2].slots).toEqual([13, null, null, null, null]);
    expect(getBreakthroughLevel(loaded, 13)).toBe(1);

    // 舊版三槽 JSON（含 tome）安全遷移，不崩潰
    store.setItem(
      PARTY_STORAGE_KEY,
      JSON.stringify({
        activePreset: 0,
        presets: [{ name: '陣容一', slots: [3, 1, 2, 7, 10] }],
        equipmentByChar: { '3': { weapon: 'eq-jue-1-weapon', relic: 'eq-jue-1-treasure', tome: 'tm_shishuo' } },
      }),
    );
    const migrated = loadPartyState(store);
    expect(migrated.equipmentByChar[3].weapon).toBe('eq-jue-1-weapon');
    expect(migrated.equipmentByChar[3].relic).toBe('eq-jue-1-treasure');
    expect(migrated.equipmentByChar[3].helm).toBeNull();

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

    // 共鬥／公會戰軟頂換算（0.5 裝備 / 0.5 突破 / 1.6x 基礎封頂）
    expect(ratedCombatStat(1200, 480, 615)).toBe(1747);
    expect(ratedCombatStat(100, 500, 500)).toBe(160);
  });
});
