/**
 * 《文言地城》裝備典庫（四槽：帽 helm / 衣 armor / 武 weapon / 寶 relic）
 *
 * 數值平衡契約（依 reply-005 & decision-003-005 校準）：
 * - 四槽絕品 ATK／HP 下限均高於或等於同槽珍品上限（零倒掛）
 * - 裝備數值與答對時間分／12 秒防作弊下限零耦合（採方案 A）
 */

export type EquipSlot = 'helm' | 'armor' | 'weapon' | 'relic';
export type EquipRarity = 'common' | 'rare' | 'epic';

export const EQUIP_SLOTS_ORDER: readonly EquipSlot[] = ['helm', 'armor', 'weapon', 'relic'];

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
  helm:   { label: '冠帽', short: '帽', emptyHint: '未戴冠帽' },
  armor:  { label: '衣袍', short: '衣', emptyHint: '未著衣袍' },
  weapon: { label: '兵武', short: '武', emptyHint: '未佩兵武' },
  relic:  { label: '珍寶', short: '寶', emptyHint: '未佩珍寶' },
};

export const EQUIP_RARITY_META: Record<EquipRarity, { label: string; color: string; bgDark: string; bgLight: string }> = {
  common: { label: '凡品', color: '#94a3b8', bgDark: 'rgba(148, 163, 184, 0.14)', bgLight: 'rgba(100, 116, 139, 0.12)' },
  rare:   { label: '珍品', color: '#4ade80', bgDark: 'rgba(74, 222, 128, 0.14)',  bgLight: 'rgba(22, 163, 74, 0.12)' },
  epic:   { label: '絕品', color: '#f0d484', bgDark: 'rgba(212, 175, 55, 0.20)',  bgLight: 'rgba(180, 134, 11, 0.15)' },
};

export const EQUIPMENT_CATALOG: readonly EquipmentItem[] = [
  // ── 帽（Helm｜凡 +40/+3 / 珍 +75–80/+6–7 / 絕 +95–125/+9–12） ──
  {
    id: 'hl_jin_guan',
    name: '進賢金冠',
    slot: 'helm',
    rarity: 'epic',
    hpBonus: 110,
    atkBonus: 10,
    flavor: '君子正衣冠、尊瞻視，文德並茂。',
    sourceChapter: '《論仁、論孝、論君子》',
  },
  {
    id: 'hl_han_guan',
    name: '漢相青冠',
    slot: 'helm',
    rarity: 'epic',
    hpBonus: 95,
    atkBonus: 12,
    flavor: '先帝託孤之禮冠，謀定而後動。',
    sourceChapter: '《出師表》',
  },
  {
    id: 'hl_zhao_kui',
    name: '趙將兜鍪',
    slot: 'helm',
    rarity: 'epic',
    hpBonus: 125,
    atkBonus: 9,
    flavor: '百戰老將玄銅戰盔，堅守不移。',
    sourceChapter: '《廉頗藺相如列傳》',
  },
  {
    id: 'hl_qing_ze',
    name: '西山青幘',
    slot: 'helm',
    rarity: 'rare',
    hpBonus: 75,
    atkBonus: 7,
    flavor: '漫步永州幽壑所戴青布幘，淡泊明志。',
    sourceChapter: '《始得西山宴遊記》',
  },
  {
    id: 'hl_yueyang_guan',
    name: '洞庭竹冠',
    slot: 'helm',
    rarity: 'rare',
    hpBonus: 80,
    atkBonus: 6,
    flavor: '登樓遠眺銜遠山吞長江之清雅竹冠。',
    sourceChapter: '《岳陽樓記》',
  },
  {
    id: 'hl_bu_jin',
    name: '素色儒巾',
    slot: 'helm',
    rarity: 'common',
    hpBonus: 40,
    atkBonus: 3,
    flavor: '書生初行江湖之素巾，清爽整潔。',
    sourceChapter: '文言地城',
  },

  // ── 衣（Armor｜凡 +65/+3 / 珍 +120–130/+6–7 / 絕 +165–210/+9–12） ──
  {
    id: 'ar_xuan_jia',
    name: '玄鐵明光甲',
    slot: 'armor',
    rarity: 'epic',
    hpBonus: 210,
    atkBonus: 9,
    flavor: '北伐重甲，銀輝映日，氣血厚重無匹。',
    sourceChapter: '《出師表》',
  },
  {
    id: 'ar_xiang_pao',
    name: '雲錦上卿袍',
    slot: 'armor',
    rarity: 'epic',
    hpBonus: 180,
    atkBonus: 10,
    flavor: '澠池立功所賜錦袍，外柔內剛。',
    sourceChapter: '《廉頗藺相如列傳》',
  },
  {
    id: 'ar_he_chang',
    name: '逍遙鶴氅',
    slot: 'armor',
    rarity: 'epic',
    hpBonus: 165,
    atkBonus: 12,
    flavor: '乘風御氣、徘徊無何有之鄉之羽衣。',
    sourceChapter: '《逍遙遊》',
  },
  {
    id: 'ar_shishuo_yi',
    name: '青衿傳道袍',
    slot: 'armor',
    rarity: 'rare',
    hpBonus: 120,
    atkBonus: 7,
    flavor: '師者傳道受業解惑之正色深衣。',
    sourceChapter: '《師說》',
  },
  {
    id: 'ar_quanxue_yi',
    name: '青藍勸學衫',
    slot: 'armor',
    rarity: 'rare',
    hpBonus: 130,
    atkBonus: 6,
    flavor: '青取之於藍而青於藍，歷練愈深。',
    sourceChapter: '《勸學》',
  },
  {
    id: 'ar_su_shan',
    name: '粗布書衫',
    slot: 'armor',
    rarity: 'common',
    hpBonus: 65,
    atkBonus: 3,
    flavor: '地城入門常服，輕便耐行。',
    sourceChapter: '文言地城',
  },

  // ── 武（Weapon｜凡 +12 / 珍 +18–22 / 絕 +28–34） ──
  {
    id: 'wp_qinglian_jian',
    name: '青蓮酒劍',
    slot: 'weapon',
    rarity: 'epic',
    hpBonus: 72,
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

  // ── 寶（Relic｜凡 +60 HP / 珍 +100–110 HP, +8–10 ATK / 絕 +140–160 HP, +12–16 ATK） ──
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
];

export const EQUIPMENT_BY_ID: Readonly<Record<string, EquipmentItem>> = Object.fromEntries(
  EQUIPMENT_CATALOG.map((item) => [item.id, item])
);

export function getEquipmentBySlot(slot: EquipSlot): EquipmentItem[] {
  return EQUIPMENT_CATALOG.filter((item) => item.slot === slot);
}
