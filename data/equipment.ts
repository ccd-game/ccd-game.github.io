/**
 * 《文言地城》裝備典庫（四槽：帽 helm / 衣 armor / 武 weapon / 寶 relic）
 *
 * 五階品級（高→低）：無雙 (mythic) ＞ 絕世 (epic) ＞ 英雄 (hero) ＞ 豪杰 (rare) ＞ 賢才 (common)
 * 遊戲默認全裝備開通，32 件孤件美術資產全數對應 `resources/ui/equipment/*.webp`。
 */

export type EquipSlot = 'helm' | 'armor' | 'weapon' | 'relic';
export type EquipRarity = 'common' | 'rare' | 'hero' | 'epic' | 'mythic';

export const EQUIP_SLOTS_ORDER: readonly EquipSlot[] = ['helm', 'armor', 'weapon', 'relic'];

export interface EquipmentItem {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: EquipRarity;
  hpBonus: number;
  atkBonus: number;
  /** 對應美術資產檔名（位於 public/resources/ui/equipment/） */
  image: string;
  /** 所屬套裝名稱 */
  setName: string;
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

export const EQUIP_RARITY_META: Record<
  EquipRarity,
  { label: string; color: string; colorLight?: string; bgDark: string; bgLight: string }
> = {
  common: { label: '賢才', color: '#cbd5e1', colorLight: '#475569', bgDark: 'rgba(148, 163, 184, 0.14)', bgLight: 'rgba(100, 116, 139, 0.12)' },
  rare:   { label: '豪杰', color: '#facc15', colorLight: '#a16207', bgDark: 'rgba(250, 204, 21, 0.14)',  bgLight: 'rgba(202, 138, 4, 0.12)' },
  hero:   { label: '英雄', color: '#fb923c', colorLight: '#c2410c', bgDark: 'rgba(249, 115, 22, 0.16)', bgLight: 'rgba(234, 88, 12, 0.12)' },
  epic:   { label: '絕世', color: '#f87171', colorLight: '#b91c1c', bgDark: 'rgba(239, 68, 68, 0.18)',  bgLight: 'rgba(220, 38, 38, 0.12)' },
  mythic: { label: '無雙', color: '#c084fc', colorLight: '#7e22ce', bgDark: 'rgba(168, 85, 247, 0.20)', bgLight: 'rgba(147, 51, 234, 0.12)' },
};

export const EQUIPMENT_CATALOG: readonly EquipmentItem[] = [
  // ══ 無雙．臥薪（春秋 · 越王勾踐） ══
  { id: 'eq-v2-qieyun-guan', name: '切雲冠', slot: 'helm', rarity: 'mythic', hpBonus: 165, atkBonus: 14, image: 'resources/ui/equipment/eq-v2-qieyun-guan.webp', setName: '無雙．臥薪', flavor: '高冠切雲，氣蓋山河。', sourceChapter: '《楚辭》' },
  { id: 'eq-wushuang-weapon', name: '越王勾踐劍', slot: 'weapon', rarity: 'mythic', hpBonus: 45, atkBonus: 46, image: 'resources/ui/equipment/eq-wushuang-weapon.webp', setName: '無雙．臥薪', flavor: '千年不鏽，鳥篆銘文，越王佩劍。', sourceChapter: '春秋文物' },
  { id: 'eq-v2-xi-jia', name: '犀甲', slot: 'armor', rarity: 'mythic', hpBonus: 280, atkBonus: 14, image: 'resources/ui/equipment/eq-v2-xi-jia.webp', setName: '無雙．臥薪', flavor: '七屬犀皮合甲，堅韌禦矢。', sourceChapter: '《考工記》' },
  { id: 'eq-ws-chunqiu-wu-treasure-5tier-r9', name: '鳥篆劍璏', slot: 'relic', rarity: 'mythic', hpBonus: 110, atkBonus: 26, image: 'resources/ui/equipment/eq-ws-chunqiu-wu-treasure-5tier-r9.webp', setName: '無雙．臥薪', flavor: '錯金鳥篆劍鞘玉璏，古越秘寶。', sourceChapter: '春秋文物' },

  // ══ 無雙．完璧（戰國 · 趙 藺相如） ══
  { id: 'eq-v2-weimao-guan', name: '委貌冠', slot: 'helm', rarity: 'mythic', hpBonus: 170, atkBonus: 13, image: 'resources/ui/equipment/eq-v2-weimao-guan.webp', setName: '無雙．完璧', flavor: '士大夫禮冠，從容折衝尊俎。', sourceChapter: '《廉頗藺相如列傳》' },
  { id: 'eq-v2-zhanguoce', name: '《戰國策》', slot: 'weapon', rarity: 'mythic', hpBonus: 55, atkBonus: 44, image: 'resources/ui/equipment/eq-v2-zhanguoce.webp', setName: '無雙．完璧', flavor: '縱橫捭闔，一言興邦。', sourceChapter: '《戰國策》' },
  { id: 'eq-v2-shenyi', name: '深衣', slot: 'armor', rarity: 'mythic', hpBonus: 270, atkBonus: 15, image: 'resources/ui/equipment/eq-v2-shenyi.webp', setName: '無雙．完璧', flavor: '交領右衽，寬袖博帶，君子威儀。', sourceChapter: '《禮記·深衣》' },
  { id: 'eq-v2-heshi-bi', name: '和氏璧', slot: 'relic', rarity: 'mythic', hpBonus: 130, atkBonus: 24, image: 'resources/ui/equipment/eq-v2-heshi-bi.webp', setName: '無雙．完璧', flavor: '價值連城，完璧歸趙。', sourceChapter: '《廉頗藺相如列傳》' },

  // ══ 無雙．始皇（秦 · 秦始皇） ══
  { id: 'eq-v2-shierliu-mian', name: '十二旒冕', slot: 'helm', rarity: 'mythic', hpBonus: 185, atkBonus: 14, image: 'resources/ui/equipment/eq-v2-shierliu-mian.webp', setName: '無雙．始皇', flavor: '玄漆鎏金，十二玉旒，天子至貴。', sourceChapter: '《史記·秦始皇本紀》' },
  { id: 'eq-v2-qinyong-tongjian', name: '秦俑坑銅劍', slot: 'weapon', rarity: 'mythic', hpBonus: 40, atkBonus: 48, image: 'resources/ui/equipment/eq-v2-qinyong-tongjian.webp', setName: '無雙．始皇', flavor: '八面漢劍祖型，鉻鹽氧化千年寒鋒。', sourceChapter: '秦兵馬俑' },
  { id: 'eq-v2-shihuang-gunfu', name: '玄黑十二章袞服', slot: 'armor', rarity: 'mythic', hpBonus: 295, atkBonus: 14, image: 'resources/ui/equipment/eq-v2-shihuang-gunfu.webp', setName: '無雙．始皇', flavor: '水德尚黑，日月星辰十二章紋。', sourceChapter: '《史記·秦始皇本紀》' },
  { id: 'eq-v2-zuyu-pei', name: '組玉佩', slot: 'relic', rarity: 'mythic', hpBonus: 120, atkBonus: 25, image: 'resources/ui/equipment/eq-v2-zuyu-pei.webp', setName: '無雙．始皇', flavor: '玉珩雙璜，步履鳴佩。', sourceChapter: '秦漢禮制' },

  // ══ 無雙．飛將（三國 · 呂布） ══
  { id: 'eq-ws-sanguo-wu-hat-5tier-r9', name: '三叉束髮紫金冠', slot: 'helm', rarity: 'mythic', hpBonus: 160, atkBonus: 16, image: 'resources/ui/equipment/eq-ws-sanguo-wu-hat-5tier-r9.webp', setName: '無雙．飛將', flavor: '雙雉尾拂雲，飛將威震中原。', sourceChapter: '《三國演義》' },
  { id: 'eq-ws-sanguo-wu-weapon-5tier-r8', name: '方天畫戟', slot: 'weapon', rarity: 'mythic', hpBonus: 35, atkBonus: 50, image: 'resources/ui/equipment/eq-ws-sanguo-wu-weapon-5tier-r8.webp', setName: '無雙．飛將', flavor: '雙月牙利刃，橫掃千軍。', sourceChapter: '《三國演義》' },
  { id: 'eq-ws-sanguo-wu-armor-5tier-r8', name: '獸面吞頭連環鎧', slot: 'armor', rarity: 'mythic', hpBonus: 285, atkBonus: 16, image: 'resources/ui/equipment/eq-ws-sanguo-wu-armor-5tier-r8.webp', setName: '無雙．飛將', flavor: '玄鐵鎏金獸首護肩，萬夫莫敵。', sourceChapter: '《三國演義》' },
  { id: 'eq-ws-sanguo-wu-treasure-5tier-r9', name: '赤兔馬', slot: 'relic', rarity: 'mythic', hpBonus: 115, atkBonus: 28, image: 'resources/ui/equipment/eq-ws-sanguo-wu-treasure-5tier-r9.webp', setName: '無雙．飛將', flavor: '人中呂布，馬中赤兔。', sourceChapter: '《三國志·呂布傳》' },

  // ══ 絕世．武聖（三國 · 關羽） ══
  { id: 'eq-js-sanguo-wu-hat-5tier-r6', name: '儒將青巾帽', slot: 'helm', rarity: 'epic', hpBonus: 120, atkBonus: 11, image: 'resources/ui/equipment/eq-js-sanguo-wu-hat-5tier-r6.webp', setName: '絕世．武聖', flavor: '深松綠巾幘，夜讀《春秋》之儒將風骨。', sourceChapter: '《三國演義》' },
  { id: 'eq-js-sanguo-wu-weapon-5tier-r7', name: '青龍偃月刀', slot: 'weapon', rarity: 'epic', hpBonus: 30, atkBonus: 36, image: 'resources/ui/equipment/eq-js-sanguo-wu-weapon-5tier-r7.webp', setName: '絕世．武聖', flavor: '冷豔鋸，八十二斤青龍刀。', sourceChapter: '《三國演義》' },
  { id: 'eq-js-sanguo-wu-armor-5tier-r2', name: '綠錦戰袍', slot: 'armor', rarity: 'epic', hpBonus: 215, atkBonus: 12, image: 'resources/ui/equipment/eq-js-sanguo-wu-armor-5tier-r2.webp', setName: '絕世．武聖', flavor: '松綠織金戰袍，義薄雲天。', sourceChapter: '《三國演義》' },
  { id: 'eq-js-sanguo-wu-treasure-5tier-r8', name: '漢壽亭侯印', slot: 'relic', rarity: 'epic', hpBonus: 95, atkBonus: 20, image: 'resources/ui/equipment/eq-js-sanguo-wu-treasure-5tier-r8.webp', setName: '絕世．武聖', flavor: '龜鈕金印，忠義千秋。', sourceChapter: '《三國志·關羽傳》' },

  // ══ 絕世．霸吳（春秋 · 夫差／伍員） ══
  { id: 'eq-jue-1-hat', name: '吳宮素鹿皮弁', slot: 'helm', rarity: 'epic', hpBonus: 115, atkBonus: 10, image: 'resources/ui/equipment/eq-jue-1-hat.webp', setName: '絕世．霸吳', flavor: '前後合掌素鹿皮弁，會弁如星。', sourceChapter: '《周禮·弁師》' },
  { id: 'eq-jue-1-weapon', name: '吳王屬鏤劍', slot: 'weapon', rarity: 'epic', hpBonus: 25, atkBonus: 35, image: 'resources/ui/equipment/eq-jue-1-weapon.webp', setName: '絕世．霸吳', flavor: '夫差賜伍子胥之名劍。', sourceChapter: '《左傳·哀公十一年》' },
  { id: 'eq-jue-1-armor', name: '姑蘇漆組甲', slot: 'armor', rarity: 'epic', hpBonus: 210, atkBonus: 11, image: 'resources/ui/equipment/eq-jue-1-armor.webp', setName: '絕世．霸吳', flavor: '玄漆皮甲綴護心鏡，吳師精銳。', sourceChapter: '《左傳》' },
  { id: 'eq-jue-1-treasure', name: '吳相螭鈕金印', slot: 'relic', rarity: 'epic', hpBonus: 90, atkBonus: 19, image: 'resources/ui/equipment/eq-jue-1-treasure.webp', setName: '絕世．霸吳', flavor: '盤螭金印，霸吳權柄。', sourceChapter: '春秋文物' },

  // ══ 絕世．折檻（西漢 · 朱雲） ══
  { id: 'eq-jue-2-hat', name: '三梁進賢冠', slot: 'helm', rarity: 'epic', hpBonus: 118, atkBonus: 10, image: 'resources/ui/equipment/eq-jue-2-hat.webp', setName: '絕世．折檻', flavor: '三梁高冠，直臣凜然正氣。', sourceChapter: '《漢書·朱雲傳》' },
  { id: 'eq-jue-2-weapon', name: '《論語》', slot: 'weapon', rarity: 'epic', hpBonus: 35, atkBonus: 33, image: 'resources/ui/equipment/eq-jue-2-weapon.webp', setName: '絕世．折檻', flavor: '韋編三絕，半部治天下。', sourceChapter: '《論語》' },
  { id: 'eq-jue-2-armor', name: '直臣素緣襜褕', slot: 'armor', rarity: 'epic', hpBonus: 205, atkBonus: 11, image: 'resources/ui/equipment/eq-jue-2-armor.webp', setName: '絕世．折檻', flavor: '靛青素緣直領儒袍，折檻不屈。', sourceChapter: '《漢書·朱雲傳》' },
  { id: 'eq-jue-2-treasure', name: '折檻漆木奏匣', slot: 'relic', rarity: 'epic', hpBonus: 92, atkBonus: 18, image: 'resources/ui/equipment/eq-jue-2-treasure.webp', setName: '絕世．折檻', flavor: '封存諫書之玄漆木匣。', sourceChapter: '《漢書·朱雲傳》' },

  // ══ 絕世．蔡侯（戰國 · 蔡聲侯產） ══
  { id: 'eq-jue-4-hat', name: '蔡侯玉璂皮弁', slot: 'helm', rarity: 'epic', hpBonus: 116, atkBonus: 11, image: 'resources/ui/equipment/eq-jue-4-hat.webp', setName: '絕世．蔡侯', flavor: '暖駝鹿皮綴青碧玉璂，諸侯禮冠。', sourceChapter: '戰國文物' },
  { id: 'eq-jue-4-weapon', name: '蔡侯產劍', slot: 'weapon', rarity: 'epic', hpBonus: 25, atkBonus: 34, image: 'resources/ui/equipment/eq-jue-4-weapon.webp', setName: '絕世．蔡侯', flavor: '蔡聲侯產銘文青銅名劍。', sourceChapter: '戰國文物' },
  { id: 'eq-jue-4-armor', name: '蔡國青銅組甲', slot: 'armor', rarity: 'epic', hpBonus: 220, atkBonus: 10, image: 'resources/ui/equipment/eq-jue-4-armor.webp', setName: '絕世．蔡侯', flavor: '細密青銅札片配高立領，堅實護頸。', sourceChapter: '戰國文物' },
  { id: 'eq-jue-4-treasure', name: '錯金帶鉤', slot: 'relic', rarity: 'epic', hpBonus: 88, atkBonus: 20, image: 'resources/ui/equipment/eq-jue-4-treasure.webp', setName: '絕世．蔡侯', flavor: '龍首錯金銀帶鉤，束帶佩劍。', sourceChapter: '戰國文物' },
];

export const EQUIPMENT_BY_ID: Record<string, EquipmentItem> = Object.fromEntries(
  EQUIPMENT_CATALOG.map((item) => [item.id, item])
);

export function getEquipmentBySlot(slot: EquipSlot): EquipmentItem[] {
  return EQUIPMENT_CATALOG.filter((item) => item.slot === slot);
}
