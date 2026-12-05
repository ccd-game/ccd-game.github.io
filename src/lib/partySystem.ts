/**
 * 《文言地城》廟堂隊伍與裝備配置系統（純邏輯＋本機儲存，不依賴 React／Firebase）。
 *
 * - 每組陣容固定 5 個位置：Slot 0 ＝ 主將（隊長），Slots 1–4 ＝ 副將（隊員）。
 * - 支援 3 組可切換預設陣容（陣容一／二／三）。
 * - 裝備以「角色 ID」綁定（`equipmentByChar`），角色換位或跨陣容時裝備隨身保留；
 *   同一件唯一裝備若已由另一名角色佩戴，改配時會自動移轉，避免分身複製。
 */
import { CHARACTER_DETAILS } from '../../data/characters';
import { EQUIPMENT_BY_ID, type EquipSlot } from '../../data/equipment';

export const PARTY_STORAGE_KEY = 'ccd_party_state_v1';
export const PARTY_SIZE = 5;
export const PRESET_COUNT = 3;

export interface PartyRosterEntry {
  id: number;
  name: string;
  chapter: string;
  /** 陣營／學派標籤（呼應隊長技共鳴，例如 孔子「儒家」、諸葛亮「漢／蜀」） */
  tags: readonly string[];
  avatar?: string;
  bg?: string;
  bgPos?: string;
}

const AV = `${import.meta.env.BASE_URL}resources/avatar`;
const BG = `${import.meta.env.BASE_URL}resources/background`;

/** 全部 17 位香港 DSE 十二篇範文名士（與 data/characters.ts 及 CharacterTab.tsx 編號 1–17 同步） */
export const PARTY_ROSTER: readonly PartyRosterEntry[] = [
  { id: 1,  name: '藺相如', chapter: '《廉頗藺相如列傳》', tags: ['趙', '文臣'], avatar: `${AV}/lin_xiang_ru/lin_xiang_ru_character.webp`, bg: `${BG}/lian_lin_bg.webp`, bgPos: '37.7% 32%' },
  { id: 2,  name: '廉頗',   chapter: '《廉頗藺相如列傳》', tags: ['趙', '武將'], avatar: `${AV}/lian_po/lian_po_character.webp`, bg: `${BG}/lian_lin_bg.webp`, bgPos: '66.3% 32%' },
  { id: 3,  name: '柳宗元', chapter: '《始得西山宴遊記》', tags: ['唐', '古文'], avatar: `${AV}/liu_zong_yuan/liu_zong_yuan.webp`, bg: `${BG}/bg_level_2.png` },
  { id: 4,  name: '范仲淹', chapter: '《岳陽樓記》',       tags: ['宋', '文臣'], bg: `${BG}/bg_level_2.png` },
  { id: 5,  name: '韓愈',   chapter: '《師說》',           tags: ['唐', '古文'], bg: `${BG}/bg_level_2.png` },
  { id: 6,  name: '荀子',   chapter: '《勸學》',           tags: ['儒家', '戰國'], bg: `${BG}/kong_zi_bg.webp` },
  { id: 7,  name: '孔子',   chapter: '《論仁、論孝、論君子》', tags: ['儒家', '春秋'], avatar: `${AV}/kong_zi/kong_zi_character.webp`, bg: `${BG}/kong_zi_bg.webp` },
  { id: 8,  name: '孟子',   chapter: '《魚我所欲也》',     tags: ['儒家', '戰國'], bg: `${BG}/kong_zi_bg.webp` },
  { id: 9,  name: '莊子',   chapter: '《逍遙遊》',         tags: ['道家', '戰國'], bg: `${BG}/bg_level_2.png` },
  { id: 10, name: '諸葛亮', chapter: '《出師表》',         tags: ['漢', '蜀'], bg: `${BG}/bg_level_9.webp` },
  { id: 11, name: '蘇洵',   chapter: '《六國論》',         tags: ['宋', '古文'], bg: `${BG}/bg_level_9.webp` },
  { id: 12, name: '王維',   chapter: '《山居秋暝》',       tags: ['唐', '詩佛'], bg: `${BG}/bg_level_11_1.webp` },
  { id: 13, name: '李白',   chapter: '《月下獨酌》',       tags: ['唐', '詩仙'], bg: `${BG}/bg_level_11_1.webp` },
  { id: 14, name: '杜甫',   chapter: '《登樓》',           tags: ['唐', '詩聖'], bg: `${BG}/bg_level_11_1.webp` },
  { id: 15, name: '蘇軾',   chapter: '《念奴嬌．赤壁懷古》', tags: ['宋', '豪放'], bg: `${BG}/bg_level_11_1.webp` },
  { id: 16, name: '李清照', chapter: '《聲聲慢．秋情》',   tags: ['宋', '婉約'], bg: `${BG}/bg_level_11_1.webp` },
  { id: 17, name: '辛棄疾', chapter: '《青玉案．元夕》',   tags: ['宋', '豪放'], bg: `${BG}/bg_level_11_1.webp` },
];

/** 預設正式帳戶初始已解鎖角色；遊客模式（isGuest = true）默認開通全部 17 位角色 */
export const DEFAULT_UNLOCKED_CHAR_IDS = new Set<number>([1, 2, 3, 7, 10, 13]);

export function getOwnedPartyRoster(isGuest: boolean): readonly PartyRosterEntry[] {
  if (isGuest) return PARTY_ROSTER;
  return PARTY_ROSTER.filter((e) => DEFAULT_UNLOCKED_CHAR_IDS.has(e.id));
}

export const ROSTER_BY_ID: Readonly<Record<number, PartyRosterEntry>> = Object.fromEntries(
  PARTY_ROSTER.map((entry) => [entry.id, entry])
);

export type PartySlots = [number | null, number | null, number | null, number | null, number | null];

export interface CharacterLoadout {
  weapon: string | null;
  relic: string | null;
  tome: string | null;
}

export interface PartyPreset {
  name: string;
  slots: PartySlots;
}

export interface PartyState {
  activePreset: number;
  presets: PartyPreset[];
  equipmentByChar: Record<number, CharacterLoadout>;
}

export interface CharacterComputedStats {
  baseHp: number;
  baseAtk: number;
  bonusHp: number;
  bonusAtk: number;
  totalHp: number;
  totalAtk: number;
}

export interface PartySummary {
  memberCount: number;
  totalHp: number;
  totalAtk: number;
  leaderId: number | null;
  leaderSkill: { name: string; desc: string } | null;
  synergyNote: string | null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function emptyLoadout(): CharacterLoadout {
  return { weapon: null, relic: null, tome: null };
}

export function createDefaultPartyState(): PartyState {
  return {
    activePreset: 0,
    presets: [
      { name: '陣容一', slots: [3, 1, 2, 7, 10] },
      { name: '陣容二', slots: [7, 3, 1, 2, null] },
      { name: '陣容三', slots: [13, null, null, null, null] },
    ],
    equipmentByChar: {
      3: { weapon: 'wp_biyu_xiao', relic: 'rl_xishan_fu', tome: 'tm_shishuo' },
      1: { weapon: 'wp_qingtong_jian', relic: null, tome: null },
      2: { weapon: 'wp_jingji_zhan', relic: null, tome: null },
      // 依 reply-005：預設配裝不塞三絕品，保留絕品供玩家自行配置
      7: { weapon: null, relic: 'rl_yueyang_ling', tome: 'tm_quanxue' },
      10: { weapon: null, relic: 'rl_mo_yu', tome: 'tm_liuguo_ce' },
      13: { weapon: null, relic: null, tome: 'tm_zhujian' },
    },
  };
}

export function getCharacterLoadout(state: PartyState, charId: number): CharacterLoadout {
  return state.equipmentByChar[charId] ?? emptyLoadout();
}

export function computeCharacterStats(charId: number, loadout: CharacterLoadout): CharacterComputedStats {
  const detail = CHARACTER_DETAILS[charId];
  const baseHp = detail?.stats.hp ?? 800;
  const baseAtk = detail?.stats.atk ?? 80;
  let bonusHp = 0;
  let bonusAtk = 0;
  for (const slot of ['weapon', 'relic', 'tome'] as const) {
    const itemId = loadout[slot];
    const item = itemId ? EQUIPMENT_BY_ID[itemId] : undefined;
    if (item && item.slot === slot) {
      bonusHp += item.hpBonus;
      bonusAtk += item.atkBonus;
    }
  }
  return {
    baseHp,
    baseAtk,
    bonusHp,
    bonusAtk,
    totalHp: baseHp + bonusHp,
    totalAtk: baseAtk + bonusAtk,
  };
}

/** 計算整支五人隊伍的總戰力、主將技與即時標籤共鳴提示 */
export function computePartySummary(slots: PartySlots, equipmentByChar: Record<number, CharacterLoadout>): PartySummary {
  let memberCount = 0;
  let totalHp = 0;
  let totalAtk = 0;
  const activeIds: number[] = [];

  for (const cid of slots) {
    if (cid == null || !ROSTER_BY_ID[cid]) continue;
    memberCount += 1;
    activeIds.push(cid);
    const st = computeCharacterStats(cid, equipmentByChar[cid] ?? emptyLoadout());
    totalHp += st.totalHp;
    totalAtk += st.totalAtk;
  }

  const leaderId = slots[0] != null && ROSTER_BY_ID[slots[0]] ? slots[0] : null;
  const leaderSkill = leaderId != null ? (CHARACTER_DETAILS[leaderId]?.leaderSkill ?? null) : null;

  let synergyNote: string | null = null;
  if (leaderId === 7) {
    const count = activeIds.filter((id) => ROSTER_BY_ID[id]?.tags.includes('儒家')).length;
    synergyNote = `儒家共鳴：隊中 ${count} 名「儒家」聖賢（展示加成；實戰傷害依答題速度與主動技計算）`;
  } else if (leaderId === 10) {
    const count = activeIds.filter((id) => {
      const t = ROSTER_BY_ID[id]?.tags ?? [];
      return t.includes('漢') || t.includes('蜀');
    }).length;
    synergyNote = `漢蜀共鳴：目前陣中 ${count} 名「漢／蜀」聖賢（更多蜀漢名士待後續擴充）`;
  } else if (leaderId === 13) {
    synergyNote =
      memberCount === 1
        ? '獨酌無親：單人上陣（陣容編隊展示生效）'
        : memberCount >= 4
          ? `獨酌無親：目前上陣 ${memberCount} 人，已無單人陣容加成`
          : `獨酌無親：目前上陣 ${memberCount} 人（減員可提升單人陣容氣勢）`;
  } else if (leaderId != null) {
    synergyNote = `主將「${ROSTER_BY_ID[leaderId].name}」鎮陣中（上陣 ${memberCount}／${PARTY_SIZE} 人；進戰自動攜帶主動技）`;
  }

  return { memberCount, totalHp, totalAtk, leaderId, leaderSkill, synergyNote };
}

/** 設定某槽位的角色：若角色已在別的槽位，自動互換（絕不重複）；傳入 null 則移出該位 */
export function setSlotCharacter(state: PartyState, slotIndex: number, charId: number | null): PartyState {
  if (slotIndex < 0 || slotIndex >= PARTY_SIZE) return state;
  if (charId !== null && !ROSTER_BY_ID[charId]) return state;

  const presetIdx = state.activePreset;
  const preset = state.presets[presetIdx];
  if (!preset) return state;

  const nextSlots = [...preset.slots] as PartySlots;
  if (charId === null) {
    nextSlots[slotIndex] = null;
  } else {
    const existingIdx = nextSlots.indexOf(charId);
    if (existingIdx === slotIndex) return state;
    if (existingIdx >= 0) {
      // 互換兩槽
      const prevAtTarget = nextSlots[slotIndex];
      nextSlots[slotIndex] = charId;
      nextSlots[existingIdx] = prevAtTarget;
    } else {
      nextSlots[slotIndex] = charId;
    }
  }

  const nextPresets = state.presets.map((p, i) => (i === presetIdx ? { ...p, slots: nextSlots } : p));
  return { ...state, presets: nextPresets };
}

/** 將某位隊員一鍵升為主將（與 Slot 0 互換） */
export function promoteToLeader(state: PartyState, slotIndex: number): PartyState {
  if (slotIndex <= 0 || slotIndex >= PARTY_SIZE) return state;
  const preset = state.presets[state.activePreset];
  if (!preset || preset.slots[slotIndex] == null) return state;
  const nextSlots = [...preset.slots] as PartySlots;
  [nextSlots[0], nextSlots[slotIndex]] = [nextSlots[slotIndex], nextSlots[0]];
  const nextPresets = state.presets.map((p, i) => (i === state.activePreset ? { ...p, slots: nextSlots } : p));
  return { ...state, presets: nextPresets };
}

/** 查詢某件裝備目前由哪位角色佩戴（無則回傳 null） */
export function findEquipmentOwner(state: PartyState, itemId: string): number | null {
  const item = EQUIPMENT_BY_ID[itemId];
  if (!item) return null;
  for (const [cidStr, loadout] of Object.entries(state.equipmentByChar)) {
    if (loadout[item.slot] === itemId) return Number(cidStr);
  }
  return null;
}

/** 為指定角色穿戴裝備：自動檢查槽位並從原持有者移轉（保持唯一持有） */
export function equipItemForCharacter(state: PartyState, charId: number, itemId: string): PartyState {
  if (!ROSTER_BY_ID[charId]) return state;
  const item = EQUIPMENT_BY_ID[itemId];
  if (!item) return state;

  const nextMap: Record<number, CharacterLoadout> = {};
  for (const [k, v] of Object.entries(state.equipmentByChar)) {
    const cid = Number(k);
    // 若其他角色正持有同一件裝備，自動卸下完成移轉
    if (cid !== charId && v[item.slot] === itemId) {
      nextMap[cid] = { ...v, [item.slot]: null };
    } else {
      nextMap[cid] = { ...v };
    }
  }

  const prev = nextMap[charId] ?? emptyLoadout();
  nextMap[charId] = { ...prev, [item.slot]: itemId };
  return { ...state, equipmentByChar: nextMap };
}

/** 卸下指定角色某槽位裝備 */
export function unequipSlotForCharacter(state: PartyState, charId: number, slot: EquipSlot): PartyState {
  const prev = state.equipmentByChar[charId];
  if (!prev || prev[slot] === null) return state;
  return {
    ...state,
    equipmentByChar: {
      ...state.equipmentByChar,
      [charId]: { ...prev, [slot]: null },
    },
  };
}

/** 切換目前編輯的陣容編號（0..PRESET_COUNT-1） */
export function setActivePreset(state: PartyState, presetIndex: number): PartyState {
  if (presetIndex < 0 || presetIndex >= state.presets.length) return state;
  return { ...state, activePreset: presetIndex };
}

/** 重置目前陣容：保留主將位或恢復該預設初始陣容（呼應 P&D 右上「重置」） */
export function resetActivePreset(state: PartyState): PartyState {
  const def = createDefaultPartyState().presets[state.activePreset];
  if (!def) return state;
  const nextPresets = state.presets.map((p, i) =>
    i === state.activePreset ? { ...p, slots: [...def.slots] as PartySlots } : p
  );
  return { ...state, presets: nextPresets };
}

/** 依兩槽索引直接互換位置（拖放用，支援空槽與有角槽互換） */
export function swapPartySlots(state: PartyState, fromIndex: number, toIndex: number): PartyState {
  if (fromIndex === toIndex) return state;
  if (fromIndex < 0 || fromIndex >= PARTY_SIZE || toIndex < 0 || toIndex >= PARTY_SIZE) return state;
  const preset = state.presets[state.activePreset];
  if (!preset) return state;
  const nextSlots = [...preset.slots] as PartySlots;
  [nextSlots[fromIndex], nextSlots[toIndex]] = [nextSlots[toIndex], nextSlots[fromIndex]];
  const nextPresets = state.presets.map((p, i) => (i === state.activePreset ? { ...p, slots: nextSlots } : p));
  return { ...state, presets: nextPresets };
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function sanitizeSlots(raw: unknown, fallback: PartySlots): PartySlots {
  if (!Array.isArray(raw)) return [...fallback] as PartySlots;
  const seen = new Set<number>();
  const out: (number | null)[] = [];
  for (let i = 0; i < PARTY_SIZE; i++) {
    const v = raw[i];
    if (typeof v === 'number' && ROSTER_BY_ID[v] && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    } else {
      out.push(null);
    }
  }
  return out as PartySlots;
}

export function loadPartyState(storage: StorageLike | null = defaultStorage()): PartyState {
  const defaults = createDefaultPartyState();
  if (!storage) return defaults;
  try {
    const raw = storage.getItem(PARTY_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PartyState>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const presets: PartyPreset[] = defaults.presets.map((def, i) => {
      const src = Array.isArray(parsed.presets) ? parsed.presets[i] : undefined;
      return {
        name: typeof src?.name === 'string' && src.name.trim() ? src.name.trim().slice(0, 8) : def.name,
        slots: sanitizeSlots(src?.slots, def.slots),
      };
    });

    const activePreset =
      typeof parsed.activePreset === 'number' &&
      Number.isInteger(parsed.activePreset) &&
      parsed.activePreset >= 0 &&
      parsed.activePreset < PRESET_COUNT
        ? parsed.activePreset
        : 0;

    // 清理裝備對映並強制唯一持有
    const usedItems = new Set<string>();
    const equipmentByChar: Record<number, CharacterLoadout> = {};
    const rawEquip = parsed.equipmentByChar && typeof parsed.equipmentByChar === 'object' ? parsed.equipmentByChar : {};
    for (const entry of PARTY_ROSTER) {
      const src = (rawEquip as Record<string, Partial<CharacterLoadout> | undefined>)[String(entry.id)];
      const loadout = emptyLoadout();
      for (const slot of ['weapon', 'relic', 'tome'] as const) {
        const itemId = src?.[slot];
        if (typeof itemId === 'string' && EQUIPMENT_BY_ID[itemId]?.slot === slot && !usedItems.has(itemId)) {
          usedItems.add(itemId);
          loadout[slot] = itemId;
        }
      }
      equipmentByChar[entry.id] = loadout;
    }

    return { activePreset, presets, equipmentByChar };
  } catch {
    return defaults;
  }
}

export function savePartyState(state: PartyState, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(PARTY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 靜默略過配額或無痕限制
  }
}
