import type { PartyRosterEntry } from './partySystem';

/* ============================================================================
 * 《文言地城》共鬥（公會首領戰）與 週末公會戰（七校戰國城池據點戰）核心規則模組
 * 純函數＋資料模型，已整合 reply-008 反方經濟／防灌水／防空城連刷安全鎖。
 * ============================================================================ */

export interface CoopBossRule {
  id: string;
  label: string;
  description: string;
  /** 禁止出戰的角色陣營標籤（僅精準比對 tags，避免篇章標題誤傷） */
  bannedFactionTag: string;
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

/** 共鬥單人分紅佔有效獎池上限（防單人獨吞整校獎池） */
export const COOP_DIVIDEND_PLAYER_CAP = 0.25;
/** 擊倒保底參與獎勵（須達傷害門檻方領） */
export const COOP_BASE_CLEAR_REWARD = 150;
/** 須造成至少 1% 首領總血量傷害方具保底資格（防 1 傷害蹭獎） */
export const COOP_MIN_DAMAGE_PCT_OF_BOSS = 0.01;
/** 滿 8 人出刀解鎖全額獎池；未滿按比例縮放 */
export const COOP_MIN_PARTICIPANTS_FOR_FULL_POOL = 8;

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
    bannedFactionTag: '蜀',
  },
  rewardPoolJiyuan: 12000,
  durationLabel: '每雙週五 18:00 至 週日 22:00 開放',
  participantsCount: 38,
  schoolTotalDamage: 131600,
};

/** 判斷角色在當期公會首領禁制下是否可出戰（嚴格比對陣營 tags，避免日後篇名如《蜀道難》誤禁） */
export function isCharAllowedInCoopBoss(
  char: Pick<PartyRosterEntry, 'tags'>,
  season: Pick<CoopBossSeason, 'restriction'>,
): boolean {
  const tag = season.restriction.bannedFactionTag.trim();
  if (!tag) return true;
  return !char.tags.some((t) => t === tag);
}

export interface BossDividendResult {
  /** 玩家傷害佔全校有效總傷害百分比（0..100，保留 1 位小數） */
  contributionPct: number;
  /** 依輸出％比例（套單人 25% 封頂＋人數規模縮放）分得之機緣分紅 */
  dividendJiyuan: number;
  /** 是否觸發單人 25% 分紅封頂 */
  cappedByPlayerLimit: boolean;
  /** 擊倒保底參與獎勵（達首領 1% 傷害門檻方得） */
  baseClearReward: number;
  /** 合計實得機緣 */
  totalReward: number;
}

/**
 * 公會首領戰分紅計算（依 reply-008 反方安全契約加固）：
 * - 有效傷害夾限於 bossMaxHp，杜絕超殺尾刀灌水；
 * - 未滿 8 人出刀時有效獎池按 participants/8 縮放；
 * - 單人分紅不得超過有效獎池 25%；
 * - 須造成 ≥ 1% 首領最大血量傷害方具保底參與獎資格。
 */
export function computeBossDividend(
  playerDamage: number,
  schoolTotalDamage: number,
  rewardPoolJiyuan: number,
  baseClearReward = COOP_BASE_CLEAR_REWARD,
  opts?: { bossMaxHp?: number; participantsCount?: number },
): BossDividendResult {
  const maxHp = Math.max(1, opts?.bossMaxHp ?? Math.max(schoolTotalDamage, playerDamage, 1));
  const safePlayer = Math.min(Math.max(0, playerDamage), maxHp);
  const safeTotal = Math.min(Math.max(safePlayer, schoolTotalDamage), maxHp);
  const participants = Math.max(1, opts?.participantsCount ?? COOP_MIN_PARTICIPANTS_FOR_FULL_POOL);
  const poolScale = Math.min(1, participants / COOP_MIN_PARTICIPANTS_FOR_FULL_POOL);
  const safePool = Math.max(0, rewardPoolJiyuan) * poolScale;

  if (safePlayer <= 0 || safeTotal <= 0) {
    return {
      contributionPct: 0,
      dividendJiyuan: 0,
      cappedByPlayerLimit: false,
      baseClearReward: 0,
      totalReward: 0,
    };
  }

  const ratio = Math.min(1, safePlayer / safeTotal);
  const contributionPct = Math.round(ratio * 1000) / 10;
  const cappedByPlayerLimit = ratio > COOP_DIVIDEND_PLAYER_CAP;
  const cappedRatio = Math.min(ratio, COOP_DIVIDEND_PLAYER_CAP);
  const dividendJiyuan = Math.round(safePool * cappedRatio);
  const earnedBase = safePlayer >= maxHp * COOP_MIN_DAMAGE_PCT_OF_BOSS ? baseClearReward : 0;

  return {
    contributionPct,
    dividendJiyuan,
    cappedByPlayerLimit,
    baseClearReward: earnedBase,
    totalReward: dividendJiyuan + earnedBase,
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

/** 未超越對手最優紀錄時：分數比低於 25% 視為無效刮痧（扣 0%） */
export const GUILD_WAR_CHIP_SCORE_RATIO_FLOOR = 0.25;
/** 未超越對手最優紀錄時：單次比例扣血上限 85%（保留「己方分數÷敵方最優分」直覺，同時防 99% 近似一擊拔城） */
export const GUILD_WAR_CHIP_CAP_PCT = 85;
/** 空防（守方最優分＝0）僅作佔領，不啟用連戰，防止沿空格清圖 */
export const GUILD_WAR_EMPTY_IS_CLAIM_ONLY = true;
/** 連續挑戰免除額外冷卻，但仍須消耗 1 次進攻次數 */
export const GUILD_WAR_CHAIN_CONSUMES_CHARGE = true;
/** 每個補給時段若該防禦格未受攻擊，自動回復防禦血量 10% */
export const GUILD_WAR_DEFENSE_REGEN_PCT = 10;
/** 同一玩家重複對同一防禦格刮痧之遞減係數（第 1/2/3/4+ 次） */
export const GUILD_WAR_SAME_CELL_CHIP_FACTORS = [1, 0.5, 0.25, 0] as const;

export interface GuildWarStronghold {
  id: string;
  name: string;
  kind: 'capital' | 'fortress';
  /** SVG 沙盤相對座標（0..100，留邊避免 390px 裁切） */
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
  zoneName: '戰國七雄・示範戰區',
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
      name: '函谷關',
      kind: 'fortress',
      x: 24,
      y: 22,
      ownerSchoolName: '觀塘文淵中學',
      garrisonFilled: 11,
      pointsPerHour: 650,
    },
    {
      id: 'east-city',
      name: '臨淄城',
      kind: 'fortress',
      x: 75,
      y: 34,
      ownerSchoolName: '沙田蘭亭中學',
      garrisonFilled: 10,
      pointsPerHour: 650,
    },
    {
      id: 'south-fort',
      name: '邯鄲砦',
      kind: 'fortress',
      x: 42,
      y: 80,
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

/** 同一玩家對同一格重複刮痧時之遞減計算（第 1 次 100%、第 2 次 50%、第 3 次 25%、第 4 次起 0%） */
export function applySameCellDiminishing(baseDamagePct: number, priorChipCount: number): number {
  const idx = Math.max(0, Math.min(GUILD_WAR_SAME_CELL_CHIP_FACTORS.length - 1, Math.floor(priorChipCount)));
  const factor = GUILD_WAR_SAME_CELL_CHIP_FACTORS[idx];
  return Math.round(Math.max(0, baseDamagePct) * factor * 10) / 10;
}

export interface GuildWarAttackResult {
  /** win＝結算分數超越對手最優紀錄（或空防佔領）；chip＝分數未超，按比例扣減敵方血量 */
  outcome: 'win' | 'chip';
  /** 是否可連續挑戰下一格（連戰仍消耗 1 次進攻次數；空防佔領不可連戰） */
  canChainAttack: boolean;
  /** 本次對敵方防禦格造成之血量扣減％（0..100，保留 1 位小數） */
  damagePct: number;
  /** 扣血後敵方剩餘血量％（0..100） */
  remainingHpPct: number;
  /** 敵方防禦格是否被攻破 */
  garrisonDefeated: boolean;
}

/**
 * 公會戰進攻結算判定：
 * - 空防（defenderBestScore === 0）：直接佔領（win），但 canChainAttack = false（防沿空格免費清圖）；
 * - 若己方結算分數 > 敵方最優表現分數：判勝（扣光殘血、可連續挑戰，仍耗 1 次進攻次數）；
 * - 若己方結算分數 <= 敵方最優表現分數：按「己方該次分數 / 敵方最優表現分數」扣血；
 *   低於 25% 門檻視為無效刮痧（扣 0%），單次未勝扣血上限封頂 85%。
 */
export function evaluateGuildWarAttack(
  attackerScore: number,
  defenderBestScore: number,
  defenderCurrentHpPct = 100,
): GuildWarAttackResult {
  const atk = Math.max(0, attackerScore);
  const defBest = Math.max(0, defenderBestScore);
  const startHp = Math.min(100, Math.max(0, defenderCurrentHpPct));

  if (defBest === 0) {
    return {
      outcome: 'win',
      canChainAttack: !GUILD_WAR_EMPTY_IS_CLAIM_ONLY,
      damagePct: Math.round(startHp * 10) / 10,
      remainingHpPct: 0,
      garrisonDefeated: true,
    };
  }

  if (atk > defBest) {
    return {
      outcome: 'win',
      canChainAttack: true,
      damagePct: Math.round(startHp * 10) / 10,
      remainingHpPct: 0,
      garrisonDefeated: true,
    };
  }

  const rawRatio = atk / defBest;
  if (rawRatio < GUILD_WAR_CHIP_SCORE_RATIO_FLOOR) {
    return {
      outcome: 'chip',
      canChainAttack: false,
      damagePct: 0,
      remainingHpPct: startHp,
      garrisonDefeated: false,
    };
  }

  const damagePct = Math.min(
    GUILD_WAR_CHIP_CAP_PCT,
    Math.min(100, Math.round(rawRatio * 1000) / 10),
  );
  const remainingHpPct = Math.max(0, Math.round((startHp - damagePct) * 10) / 10);
  return {
    outcome: 'chip',
    canChainAttack: false,
    damagePct,
    remainingHpPct,
    garrisonDefeated: remainingHpPct <= 0,
  };
}
