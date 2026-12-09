import { SCHOOLS_BY_EMAIL_DOMAIN } from '../config/auth';
import type { UserData } from './firebase';

/* ============================================================================
 * 《文言地城》廟堂三榜系統（全服・全區十八區・全學）
 *
 * 規則：
 * - 全服：顯示全港玩家前 50 名（姓名、學校、地區、積分、等級、常用五人隊伍）
 * - 全區：涵蓋香港十八區中學排名，點擊任何一間學校（含本校及他校）均可查閱該校前 50 名玩家資訊
 * - 全學：直達本校前 50 名校內排名與常用五人隊伍
 * ============================================================================ */

export const SCHOOL_VISIBLE_LIMIT = 50;
export const GLOBAL_VISIBLE_LIMIT = 50;

/** 香港十八區清單（依港島、九龍、新界排列） */
export const HK_DISTRICTS = [
  '中西區',
  '灣仔區',
  '東區',
  '南區',
  '油尖旺區',
  '深水埗區',
  '九龍城區',
  '黃大仙區',
  '觀塘區',
  '葵青區',
  '荃灣區',
  '屯門區',
  '元朗區',
  '北區',
  '大埔區',
  '沙田區',
  '西貢區',
  '離島區',
] as const;

export type HkDistrict = (typeof HK_DISTRICTS)[number];

export interface GuildMemberRecord {
  id: string;
  rank: number;
  displayName: string;
  schoolName: string;
  district: HkDistrict;
  score: number;
  level: number;
  /** 常用隊伍 5 名角色 ID（對應 PARTY_ROSTER 1..17） */
  favoriteParty: readonly [number, number, number, number, number];
}

export interface SchoolGuildSummary {
  id: string;
  domain: string;
  schoolName: string;
  district: HkDistrict;
  isOwnSchool: boolean;
  totalScore: number;
  memberCount: number;
  /** 全港十八區總排位 */
  rank: number;
  /** 該校可見玩家名單（本校與他校一律支援查閱前 50 名） */
  visibleMembers: GuildMemberRecord[];
  visibleCap: number;
}

const SURNAMES = [
  '陳', '林', '黃', '張', '李', '王', '吳', '劉', '蔡', '楊',
  '許', '鄭', '謝', '郭', '洪', '邱', '曾', '廖', '賴', '徐',
  '周', '葉', '蘇', '莊', '呂', '江', '何', '蕭', '羅', '高',
  '潘', '簡', '朱', '鍾', '游', '彭', '詹', '胡', '施', '沈',
  '余', '盧', '梁', '趙', '顏', '柯', '翁', '魏', '孫', '歐陽',
] as const;

const PARTY_TEMPLATES: readonly [number, number, number, number, number][] = [
  [3, 1, 2, 7, 10],
  [7, 6, 8, 3, 1],
  [10, 2, 1, 11, 13],
  [13, 12, 14, 15, 17],
  [1, 2, 3, 4, 5],
  [9, 3, 15, 16, 17],
  [7, 1, 2, 10, 13],
  [15, 17, 13, 10, 7],
];

interface SeedSchoolDef {
  domain: string;
  schoolName: string;
  district: HkDistrict;
  baseScore: number;
  memberCount: number;
  seedOffset: number;
}

/** 十八區示範代表中學（本校「救世軍卜維廉中學」歸屬黃大仙區；全十八區皆有校可查） */
const DISTRICT_SCHOOL_SEEDS: readonly SeedSchoolDef[] = [
  { domain: 'wbss.edu.hk', schoolName: SCHOOLS_BY_EMAIL_DOMAIN['wbss.edu.hk'] ?? '救世軍卜維廉中學', district: '黃大仙區', baseScore: 468200, memberCount: 64, seedOffset: 0 },
  { domain: 'cw-wy.edu.hk', schoolName: '中西文淵書院', district: '中西區', baseScore: 459100, memberCount: 61, seedOffset: 3 },
  { domain: 'wc-lt.edu.hk', schoolName: '灣仔蘭亭中學', district: '灣仔區', baseScore: 448700, memberCount: 57, seedOffset: 5 },
  { domain: 'ea-yy.edu.hk', schoolName: '港島岳陽書院', district: '東區', baseScore: 441200, memberCount: 55, seedOffset: 7 },
  { domain: 'so-xs.edu.hk', schoolName: '南區西山書院', district: '南區', baseScore: 429600, memberCount: 52, seedOffset: 9 },
  { domain: 'ytm-ql.edu.hk', schoolName: '油尖青蓮中學', district: '油尖旺區', baseScore: 436400, memberCount: 54, seedOffset: 11 },
  { domain: 'ssp-sd.edu.hk', schoolName: '深水埗師說中學', district: '深水埗區', baseScore: 424900, memberCount: 51, seedOffset: 13 },
  { domain: 'kc-qs.edu.hk', schoolName: '九龍城青松中學', district: '九龍城區', baseScore: 454300, memberCount: 59, seedOffset: 15 },
  { domain: 'kt-wy.edu.hk', schoolName: '觀塘文淵中學', district: '觀塘區', baseScore: 452900, memberCount: 58, seedOffset: 17 },
  { domain: 'kw-qx.edu.hk', schoolName: '葵青勸學中學', district: '葵青區', baseScore: 418500, memberCount: 50, seedOffset: 19 },
  { domain: 'tw-dl.edu.hk', schoolName: '荃灣登樓書院', district: '荃灣區', baseScore: 414200, memberCount: 49, seedOffset: 21 },
  { domain: 'tm-cb.edu.hk', schoolName: '屯門赤壁中學', district: '屯門區', baseScore: 409800, memberCount: 48, seedOffset: 23 },
  { domain: 'yl-xy.edu.hk', schoolName: '元朗逍遙中學', district: '元朗區', baseScore: 403100, memberCount: 47, seedOffset: 25 },
  { domain: 'no-cs.edu.hk', schoolName: '北區出師書院', district: '北區', baseScore: 397400, memberCount: 45, seedOffset: 27 },
  { domain: 'tp-sj.edu.hk', schoolName: '大埔山居中學', district: '大埔區', baseScore: 411600, memberCount: 49, seedOffset: 29 },
  { domain: 'st-lt.edu.hk', schoolName: '沙田蘭亭中學', district: '沙田區', baseScore: 439400, memberCount: 56, seedOffset: 31 },
  { domain: 'sk-qy.edu.hk', schoolName: '西貢青玉書院', district: '西貢區', baseScore: 392800, memberCount: 44, seedOffset: 33 },
  { domain: 'is-ch.edu.hk', schoolName: '離島滄海書院', district: '離島區', baseScore: 386500, memberCount: 42, seedOffset: 35 },
];

function buildDeterministicMembers(
  school: SeedSchoolDef,
  count: number,
  liveUsers: readonly (UserData & { id: string })[],
): GuildMemberRecord[] {
  const out: GuildMemberRecord[] = [];
  const seenNames = new Set<string>();

  for (const u of liveUsers) {
    if (out.length >= count) break;
    const rawLabel = u.displayLabel?.trim() || u.name?.trim() || '';
    const who = rawLabel.includes(' ') ? rawLabel.slice(rawLabel.indexOf(' ') + 1) : rawLabel || '修煉同學';
    if (seenNames.has(who)) continue;
    seenNames.add(who);
    const tpl = PARTY_TEMPLATES[(out.length + school.seedOffset) % PARTY_TEMPLATES.length];
    out.push({
      id: u.id,
      rank: out.length + 1,
      displayName: who,
      schoolName: school.schoolName,
      district: school.district,
      score: Math.max(0, Math.round(u.score ?? 0)),
      level: Math.max(1, Math.round(u.level ?? 1)),
      favoriteParty: tpl,
    });
  }

  let cursor = 0;
  while (out.length < count) {
    const idx = out.length;
    const surname = SURNAMES[(idx * 3 + school.seedOffset + cursor) % SURNAMES.length];
    const suffixNum = idx >= 25 ? `（${idx - 24}）` : '';
    const name = `${surname}同學${suffixNum}`;
    cursor += 1;
    if (seenNames.has(name)) continue;
    seenNames.add(name);
    const topBase = Math.round(school.baseScore / 34);
    const decay = idx * 175 + ((idx * 37 + school.seedOffset * 13) % 85);
    const score = Math.max(1200, topBase - decay);
    const level = Math.max(1, Math.min(30, Math.round(score / 620)));
    const tpl = PARTY_TEMPLATES[(idx + school.seedOffset) % PARTY_TEMPLATES.length];
    out.push({
      id: `${school.domain}-m-${idx + 1}`,
      rank: idx + 1,
      displayName: name,
      schoolName: school.schoolName,
      district: school.district,
      score,
      level,
      favoriteParty: tpl,
    });
  }

  out.sort((a, b) => b.score - a.score);
  return out.map((m, i) => ({ ...m, rank: i + 1 }));
}

/** 本校與其他學校皆支援查閱前 50 名玩家資訊 */
export function getVisibleLimitForSchool(): number {
  return SCHOOL_VISIBLE_LIMIT;
}

/** 建立全港十八區學校公會列表（每校皆可檢視前 50 名玩家名稱、積分、等級與隊伍） */
export function buildSchoolGuilds(
  ownSchoolDomain = 'wbss.edu.hk',
  ownSchoolName?: string,
  liveUsers: readonly (UserData & { id: string })[] = [],
): SchoolGuildSummary[] {
  const normalizedOwnDomain = ownSchoolDomain.toLowerCase();
  const seeds: SeedSchoolDef[] = DISTRICT_SCHOOL_SEEDS.map((s) => ({ ...s }));

  if (!seeds.some((s) => s.domain === normalizedOwnDomain)) {
    seeds.unshift({
      domain: normalizedOwnDomain,
      schoolName: ownSchoolName?.trim() || normalizedOwnDomain,
      district: '黃大仙區',
      baseScore: 468200,
      memberCount: 55,
      seedOffset: 2,
    });
  }

  const guilds = seeds.map((seed) => {
    const isOwnSchool = seed.domain === normalizedOwnDomain;
    const cap = getVisibleLimitForSchool();
    const resolvedSchoolName = isOwnSchool && ownSchoolName?.trim() ? ownSchoolName.trim() : seed.schoolName;
    const resolvedSeed = { ...seed, schoolName: resolvedSchoolName };
    const matchingLive = liveUsers.filter(
      (u) => (u.schoolDomain ?? '').toLowerCase() === seed.domain,
    );
    const visibleMembers = buildDeterministicMembers(resolvedSeed, cap, matchingLive);
    const liveBonus = matchingLive.reduce((sum, u) => sum + Math.max(0, u.score ?? 0), 0);

    return {
      id: seed.domain,
      domain: seed.domain,
      schoolName: resolvedSchoolName,
      district: seed.district,
      isOwnSchool,
      totalScore: seed.baseScore + liveBonus,
      memberCount: Math.max(seed.memberCount, matchingLive.length),
      rank: 0,
      visibleMembers,
      visibleCap: cap,
    };
  });

  guilds.sort((a, b) => b.totalScore - a.totalScore);
  return guilds.map((g, i) => ({ ...g, rank: i + 1 }));
}

/** 彙整全港前 50 名個人玩家榜（全服） */
export function buildGlobalPlayers(
  schools: readonly SchoolGuildSummary[],
  limit = GLOBAL_VISIBLE_LIMIT,
): GuildMemberRecord[] {
  const pool: GuildMemberRecord[] = [];
  for (const s of schools) {
    // 每校取前 6 名尖子參與全服總排，確保 18 區均有機會上榜
    pool.push(...s.visibleMembers.slice(0, 6));
  }
  pool.sort((a, b) => b.score - a.score);
  return pool.slice(0, limit).map((m, i) => ({ ...m, rank: i + 1 }));
}
