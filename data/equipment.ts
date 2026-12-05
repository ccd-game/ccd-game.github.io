/**
 * 《文言地城》裝備典庫（三槽：兵刃 weapon / 佩飾 relic / 典籍 tome）
 *
 * 數值平衡契約（依 reply-005 & decision-003-005 校準）：
 * - 絕品同槽 ATK／HP 均高於或等於該槽最佳珍品（零倒掛）
 * - 三槽滿配總加成控管於角色基礎約 35–55%（不膨脹）
 * - 裝備數值與答對時間分／12 秒防作弊下限零耦合（採方案 A）
 */

export type EquipSlot = 'weapon' | 'relic' | 'tome';
export type EquipRarity = 'common' | 'rare' | 'epic';

export interface EquipmentItem {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: EquipRarity;
  hpBonus: number;
  atkBonus: number;
  /** 簡潔典故描述 */
  flavor: string;
  /** 對應篇章出處 */
  sourceChapter: string;
}

export const EQUIP_SLOT_META: Record<EquipSlot, { label: string; short: string; emptyHint: string }> = {
  weapon: { label: '兵刃', short: '刃', emptyHint: '未佩兵刃' },
  relic:  { label: '佩飾', short: '佩', emptyHint: '未佩法寶' },
  tome:   { label: '典籍', short: '典', emptyHint: '未攜典籍' },
};

export const EQUIP_RARITY_META: Record<EquipRarity, { label: string; color: string; bgDark: string; bgLight: string }> = {
  common: { label: '凡品', color: '#94a3b8', bgDark: 'rgba(148, 163, 184, 0.14)', bgLight: 'rgba(100, 116, 139, 0.12)' },
  rare:   { label: '珍品', color: '#4ade80', bgDark: 'rgba(74, 222, 128, 0.14)',  bgLight: 'rgba(22, 163, 74, 0.12)' },
  epic:   { label: '絕品', color: '#f0d484', bgDark: 'rgba(212, 175, 55, 0.20)',  bgLight: 'rgba(180, 134, 11, 0.15)' },
};

export const EQUIPMENT_CATALOG: readonly EquipmentItem[] = [
  // ── 兵刃（Weapon｜凡 +12 / 珍 +18–22 / 絕 +28–34） ──
  {
    id: 'wp_qinglian_jian',
    name: '青蓮酒劍',
    slot: 'weapon',
    rarity: 'epic',
    hpBonus: 60,
    atkBonus: 34,
    flavor: '舉杯邀明月，劍氣映清輝，鋒芒最銳。',
    sourceChapter: '《月下獨酌》',
  },
  {
    id: 'wp_yushan_lun',
    name: '羽扇綸巾',
    slot: 'weapon',
    rarity: 'epic',
    hpBonus: 90,
    atkBonus: 30,
    flavor: '運籌帷幄、北定中原之兵謀法器。',
    sourceChapter: '《出師表》',
  },
  {
    id: 'wp_chunchiu_bi',
    name: '春秋朱筆',
    slot: 'weapon',
    rarity: 'epic',
    hpBonus: 120,
    atkBonus: 28,
    flavor: '一字褒貶，筆落驚風雨，厚重兼攻。',
    sourceChapter: '《論語》',
  },
  {
    id: 'wp_jingji_zhan',
    name: '負荊鐵戟',
    slot: 'weapon',
    rarity: 'rare',
    hpBonus: 70,
    atkBonus: 22,
    flavor: '趙將百戰重戟，攻城野戰所向披靡。',
    sourceChapter: '《廉頗藺相如列傳》',
  },
  {
    id: 'wp_biyu_xiao',
    name: '永州翠玉簫',
    slot: 'weapon',
    rarity: 'rare',
    hpBonus: 50,
    atkBonus: 18,
    flavor: '清音破西山蒼茫暮色，輕靈洗鍊。',
    sourceChapter: '《始得西山宴遊記》',
  },
  {
    id: 'wp_qingtong_jian',
    name: '青銅古劍',
    slot: 'weapon',
    rarity: 'common',
    hpBonus: 20,
    atkBonus: 12,
    flavor: '地城初入之佩劍，樸實趁手。',
    sourceChapter: '文言地城',
  },

  // ── 佩飾（Relic｜凡 +60 HP / 珍 +100–110 HP, +8–10 ATK / 絕 +140–160 HP, +12–16 ATK） ──
  {
    id: 'rl_heshi_bi',
    name: '和氏璧',
    slot: 'relic',
    rarity: 'epic',
    hpBonus: 150,
    atkBonus: 14,
    flavor: '連城至寶，完璧歸趙之鎮國美玉。',
    sourceChapter: '《廉頗藺相如列傳》',
  },
  {
    id: 'rl_li_yue_huan',
    name: '禮樂雙環',
    slot: 'relic',
    rarity: 'epic',
    hpBonus: 160,
    atkBonus: 12,
    flavor: '克己復禮，溫潤守心，氣血大增。',
    sourceChapter: '《論語》',
  },
  {
    id: 'rl_wuhai_hu',
    name: '五石大瓠',
    slot: 'relic',
    rarity: 'epic',
    hpBonus: 140,
    atkBonus: 16,
    flavor: '慮以為大樽而浮於江湖，體悟無用之用。',
    sourceChapter: '《逍遙遊》',
  },
  {
    id: 'rl_yueyang_ling',
    name: '岳陽清風鈴',
    slot: 'relic',
    rarity: 'rare',
    hpBonus: 110,
    atkBonus: 8,
    flavor: '不以物喜，不以己悲，護持心境。',
    sourceChapter: '《岳陽樓記》',
  },
  {
    id: 'rl_xishan_fu',
    name: '西山霧隱珮',
    slot: 'relic',
    rarity: 'rare',
    hpBonus: 100,
    atkBonus: 10,
    flavor: '心凝形釋，與萬化冥合之青玉佩。',
    sourceChapter: '《始得西山宴遊記》',
  },
  {
    id: 'rl_mo_yu',
    name: '玄墨玉佩',
    slot: 'relic',
    rarity: 'common',
    hpBonus: 60,
    atkBonus: 4,
    flavor: '溫潤玄玉，略增文氣底蘊。',
    sourceChapter: '文言地城',
  },

  // ── 典籍（Tome｜凡 +50 HP, +6 ATK / 珍 +75–95 HP, +12–16 ATK / 絕 +115–135 HP, +18–22 ATK） ──
  {
    id: 'tm_chushibiao',
    name: '出師表真跡',
    slot: 'tome',
    rarity: 'epic',
    hpBonus: 115,
    atkBonus: 22,
    flavor: '臨表涕零，忠貞貫日，攻守兼備。',
    sourceChapter: '《出師表》',
  },
  {
    id: 'tm_lunyu_ben',
    name: '論語善本',
    slot: 'tome',
    rarity: 'epic',
    hpBonus: 135,
    atkBonus: 18,
    flavor: '仁孝君子之道，厚德載物。',
    sourceChapter: '《論語》',
  },
  {
    id: 'tm_liuguo_ce',
    name: '六國策論',
    slot: 'tome',
    rarity: 'rare',
    hpBonus: 75,
    atkBonus: 16,
    flavor: '弊在賂秦，辭鋒犀利，洞徹大局。',
    sourceChapter: '《六國論》',
  },
  {
    id: 'tm_shishuo',
    name: '師說傳道卷',
    slot: 'tome',
    rarity: 'rare',
    hpBonus: 95,
    atkBonus: 12,
    flavor: '傳道受業解惑，破除恥學之弊。',
    sourceChapter: '《師說》',
  },
  {
    id: 'tm_quanxue',
    name: '勸學青簡',
    slot: 'tome',
    rarity: 'rare',
    hpBonus: 85,
    atkBonus: 14,
    flavor: '積土成山，鍥而不舍，日積月累。',
    sourceChapter: '《勸學》',
  },
  {
    id: 'tm_zhujian',
    name: '古文竹簡',
    slot: 'tome',
    rarity: 'common',
    hpBonus: 50,
    atkBonus: 6,
    flavor: '常讀古文善本，溫故知新。',
    sourceChapter: '文言地城',
  },
];

export const EQUIPMENT_BY_ID: Readonly<Record<string, EquipmentItem>> = Object.fromEntries(
  EQUIPMENT_CATALOG.map((item) => [item.id, item])
);

export function getEquipmentBySlot(slot: EquipSlot): EquipmentItem[] {
  return EQUIPMENT_CATALOG.filter((item) => item.slot === slot);
}
