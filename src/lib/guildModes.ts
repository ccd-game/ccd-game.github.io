import type { PartyRosterEntry } from './partySystem';

/* ============================================================================
 * 《文言地城》共鬥（公會首領戰）與 週末公會戰（七校戰國城池據點戰）核心規則模組
 * 純函數＋資料模型，供江湖大廳預覽彈窗、廟堂公會頁及日後實戰直接共用。
 * ============================================================================ */

export interface CoopBossRule {
  id: string;
  label: string;
  description: string;
  /** 禁止出戰的角色標籤關鍵字（對照 CharacterProfile.era / role / name） */
  bannedFactionKeyword: string;
}

export interface CoopBossSeason {
  seasonId: string;
  bossName: string;
  bossTitle: string;
  levelRefId: number;
  maxHp: number;
  currentHp: number;
  enhancedAtk: number;
  restriction: CoopBossRule;
  rewardPoolJiyuan: number;
  durationLabel: string;
  participantsCount: number;
  schoolTotalDamage: number;
}

export const ACTIVE_COOP_BOSS_PREVIEW: CoopBossSeason = {
  seasonId: 'boss-2026-s1',
  bossName: '廉頗・百戰霸威',
  bossTitle: '公會強化首領',
  levelRefId: 9,
  maxHp: 250000,
  currentHp: 118400,
  enhancedAtk: 380,
  restriction: {
    id: 'ban-shu',
    label: '本期禁制：禁止「蜀國」角色出戰',
    description: '首領開啟「絕蜀陣勢」，陣中不得編入蜀漢陣營豪傑（如諸葛亮），其餘朝代豪傑照常出陣。',
    bannedFactionKeyword: '蜀',
  },
  rewardPoolJiyuan: 12000,
  durationLabel: '每雙週五 18:00 至 週日 22:00 開放',
  participantsCount: 38,
  schoolTotalDamage: 131600,
};

/** 判斷角色在當期公會首領禁制下是否可出戰 */
export function isCharAllowedInCoopBoss(
  char: Pick<PartyRosterEntry, 'name' | 'chapter' | 'tags'>,
  season: Pick<CoopBossSeason, 'restriction'>,
): boolean {
  const kw = season.restriction.bannedFactionKeyword.trim();
  if (!kw) return true;
  const hay = `${char.name}${char.chapter}${char.tags.join('')}`;
  return !hay.includes(kw);
}

export interface BossDividendResult {
  /** 玩家傷害佔全校總傷害百分比（0..100，保留 1 位小數） */
  contributionPct: number;
  /** 依輸出％比例分得之機緣分紅 */
  dividendJiyuan: number;
  /** 擊倒保底參與獎勵 */
  baseClearReward: number;
  /** 合計實得機緣 */
  totalReward: number;
}

/**
 * 公會首領戰分紅計算：
 * 輸出％貢獻愈高，分紅愈高；全校合力擊倒後按比例派發分紅＋參與保底。
 */
export function computeBossDividend(
  playerDamage: number,
  schoolTotalDamage: number,
  rewardPoolJiyuan: number,
  baseClearReward = 150,
): BossDividendResult {
  const safePlayer = Math.max(0, playerDamage);
  const safeTotal = Math.max(safePlayer, schoolTotalDamage);
  const safePool = Math.max(0, rewardPoolJiyuan);
  if (safePlayer <= 0 || safeTotal <= 0) {
    return { contributionPct: 0, dividendJiyuan: 0, baseClearReward: 0, totalReward: 0 };
  }
  const ratio = Math.min(1, safePlayer / safeTotal);
  const contributionPct = Math.round(ratio * 1000) / 10;
  const dividendJiyuan = Math.round(safePool * ratio);
  return {
    contributionPct,
    dividendJiyuan,
    baseClearReward,
    totalReward: dividendJiyuan + baseClearReward,
  };
}

/* ============================================================================
 * 週末公會戰：隨機七校戰國城池據點戰（為期兩天）
 * ============================================================================ */

export const GUILD_WAR_SCHOOL_COUNT = 7;
export const GUILD_WAR_DAYS = 2;
export const GUILD_WAR_SLOTS_PER_STRONGHOLD = 12;
export const GUILD_WAR_REFILL_HOURS = [12, 15, 18, 21] as const;
export const GUILD_WAR_MAX_CHARGES = 4;

export interface GuildWarStronghold {
  id: string;
  name: string;
  kind: 'capital' | 'fortress';
  /** SVG 沙盤相對座標（0..100） */
  x: number;
  y: number;
  ownerSchoolName: string;
  /** 據點內 12 格駐守（對應十二篇章）已佈防數 */
  garrisonFilled: number;
  /** 佔領每小時戰功分 */
  pointsPerHour: number;
}

export interface GuildWarZonePreview {
  zoneName: string;
  scheduleLabel: string;
  matchedSchools: string[];
  strongholds: GuildWarStronghold[];
  roads: ReadonlyArray<readonly [string, string]>;
}

export const GUILD_WAR_ZONE_PREVIEW: GuildWarZonePreview = {
  zoneName: '戰國七雄・甲組戰區',
  scheduleLabel: '每週六 12:00 至 週日 22:00（為期兩日）',
  matchedSchools: [
    '救世軍卜維廉中學',
    '慈雲山書院',
    '觀塘文淵中學',
    '沙田蘭亭中學',
    '九龍城青松中學',
    '港島岳陽書院',
    '屯門赤壁中學',
  ],
  strongholds: [
    {
      id: 'capital',
      name: '王都・文淵京',
      kind: 'capital',
      x: 50,
      y: 48,
      ownerSchoolName: '救世軍卜維廉中學',
      garrisonFilled: 12,
      pointsPerHour: 1200,
    },
    {
      id: 'north-pass',
      name: '函谷雄關',
      kind: 'fortress',
      x: 24,
      y: 22,
      ownerSchoolName: '觀塘文淵中學',
      garrisonFilled: 11,
      pointsPerHour: 650,
    },
    {
      id: 'east-city',
      name: '臨淄重鎮',
      kind: 'fortress',
      x: 80,
      y: 34,
      ownerSchoolName: '沙田蘭亭中學',
      garrisonFilled: 10,
      pointsPerHour: 650,
    },
    {
      id: 'south-fort',
      name: '邯鄲南砦',
      kind: 'fortress',
      x: 42,
      y: 82,
      ownerSchoolName: '港島岳陽書院',
      garrisonFilled: 9,
      pointsPerHour: 650,
    },
  ],
  roads: [
    ['capital', 'north-pass'],
    ['capital', 'east-city'],
    ['capital', 'south-fort'],
    ['north-pass', 'east-city'],
    ['east-city', 'south-fort'],
  ],
};

/** 計算累積進攻次數（12/15/18/21 時各補 1 次，上限 4 次） */
export function addGuildWarCharges(currentCharges: number, refillCount: number): number {
  const cur = Math.max(0, Math.floor(currentCharges));
  const add = Math.max(0, Math.floor(refillCount));
  return Math.min(GUILD_WAR_MAX_CHARGES, cur + add);
}

export interface GuildWarAttackResult {
  /** win＝結算分數超越對手最優紀錄並直接獲勝；chip＝分數未超，按比例扣減敵方血量 */
  outcome: 'win' | 'chip';
  /** 是否可不耗額外冷卻直接連續挑戰下一格對手 */
  canChainAttack: boolean;
  /** 本次對敵方防禦格造成之血量扣減％（0..100，保留 1 位小數） */
  damagePct: number;
  /** 扣血後敵方剩餘血量％（0..100） */
  remainingHpPct: number;
  /** 敵方防禦格是否被攻破（含直接獲勝或殘血扣至 0%） */
  garrisonDefeated: boolean;
}

/**
 * 公會戰進攻結算判定：
 * - 挑戰對手所守篇章 Boss，以該對手該篇通關「最優表現分數」為準；
 * - 若己方結算分數 > 敵方最優表現分數：判勝（扣血 100%，可連續挑戰）；
 * - 若己方結算分數 <= 敵方最優表現分數：不連戰，改為扣血，扣減％＝「己方該次分數 / 敵方最優表現分數」。
 */
export function evaluateGuildWarAttack(
  attackerScore: number,
  defenderBestScore: number,
  defenderCurrentHpPct = 100,
): GuildWarAttackResult {
  const atk = Math.max(0, attackerScore);
  const defBest = Math.max(0, defenderBestScore);
  const startHp = Math.min(100, Math.max(0, defenderCurrentHpPct));

  if (defBest === 0 || atk > defBest) {
    return {
      outcome: 'win',
      canChainAttack: true,
      damagePct: Math.round(startHp * 10) / 10,
      remainingHpPct: 0,
      garrisonDefeated: true,
    };
  }

  const rawRatio = atk / defBest;
  const damagePct = Math.min(100, Math.round(rawRatio * 1000) / 10);
  const remainingHpPct = Math.max(0, Math.round((startHp - damagePct) * 10) / 10);
  return {
    outcome: 'chip',
    canChainAttack: false,
    damagePct,
    remainingHpPct,
    garrisonDefeated: remainingHpPct <= 0,
  };
}
