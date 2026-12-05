import { SCHOOLS_BY_EMAIL_DOMAIN } from '../config/auth';
import type { UserData } from './firebase';

/* ============================================================================
 * 《文言地城》學校公會系統（廟堂頁核心資料與可見範圍規則）
 *
 * 規則：
 * - 以學校為公會單位，顯示本校與友校之公會總積分與名次；
 * - 本校公會：可查閱前 50 名校內玩家名稱、積分、等級與常用五人隊伍；
 * - 其他學校：僅可查閱前 3 名代表玩家名稱、積分、等級與常用五人隊伍。
 * ============================================================================ */

export const OWN_SCHOOL_VISIBLE_LIMIT = 50;
export const OTHER_SCHOOL_VISIBLE_LIMIT = 3;

export interface GuildMemberRecord {
  id: string;
  rank: number;
  displayName: string;
  score: number;
  level: number;
  /** 常用隊伍 5 名角色 ID（對應 PARTY_ROSTER 1..17） */
  favoriteParty: readonly [number, number, number, number, number];
}

export interface SchoolGuildSummary {
  id: string;
  domain: string;
  schoolName: string;
  isOwnSchool: boolean;
  totalScore: number;
  memberCount: number;
  rank: number;
  /** 依是否為本校裁切後的可見名單（本校最多 50 人、友校最多 3 人） */
  visibleMembers: GuildMemberRecord[];
  /** 名單顯示上限標示 */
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
  baseScore: number;
  memberCount: number;
  seedOffset: number;
}

const PARTNER_SCHOOL_SEEDS: readonly SeedSchoolDef[] = [
  { domain: 'wbss.edu.hk', schoolName: SCHOOLS_BY_EMAIL_DOMAIN['wbss.edu.hk'] ?? '救世軍卜維廉中學', baseScore: 468200, memberCount: 64, seedOffset: 0 },
  { domain: 'ktwy.edu.hk', schoolName: '觀塘文淵中學', baseScore: 452900, memberCount: 58, seedOffset: 7 },
  { domain: 'stlt.edu.hk', schoolName: '沙田蘭亭中學', baseScore: 439400, memberCount: 53, seedOffset: 13 },
  { domain: 'hkyy.edu.hk', schoolName: '港島岳陽書院', baseScore: 421800, memberCount: 49, seedOffset: 19 },
  { domain: 'klcp.edu.hk', schoolName: '九龍城青松中學', baseScore: 408500, memberCount: 46, seedOffset: 23 },
  { domain: 'tmcb.edu.hk', schoolName: '屯門赤壁中學', baseScore: 394100, memberCount: 42, seedOffset: 29 },
  { domain: 'twsy.edu.hk', schoolName: '慈雲山書院', baseScore: 381600, memberCount: 39, seedOffset: 31 },
];

function buildDeterministicMembers(
  school: SeedSchoolDef,
  count: number,
  liveUsers: readonly (UserData & { id: string })[],
): GuildMemberRecord[] {
  const out: GuildMemberRecord[] = [];
  const seenNames = new Set<string>();

  // 優先納入同校真實 Firestore 上榜玩家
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
      score: Math.max(0, Math.round(u.score ?? 0)),
      level: Math.max(1, Math.round(u.level ?? 1)),
      favoriteParty: tpl,
    });
  }

  // 補足校內示範名單（確保本校完整展示前 50 名、友校展示前 3 名）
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
    const decay = idx * 185 + ((idx * 37 + school.seedOffset * 13) % 90);
    const score = Math.max(1200, topBase - decay);
    const level = Math.max(1, Math.min(30, Math.round(score / 620)));
    const tpl = PARTY_TEMPLATES[(idx + school.seedOffset) % PARTY_TEMPLATES.length];
    out.push({
      id: `${school.domain}-m-${idx + 1}`,
      rank: idx + 1,
      displayName: name,
      score,
      level,
      favoriteParty: tpl,
    });
  }

  out.sort((a, b) => b.score - a.score);
  return out.map((m, i) => ({ ...m, rank: i + 1 }));
}

/** 嚴格依「本校前 50 名／友校前 3 名」規則裁切學校公會成員名單 */
export function getVisibleLimitForSchool(isOwnSchool: boolean): number {
  return isOwnSchool ? OWN_SCHOOL_VISIBLE_LIMIT : OTHER_SCHOOL_VISIBLE_LIMIT;
}

/** 建立所有學校公會列表（依總分排序，並對本校開放前 50 名、他校開放前 3 名） */
export function buildSchoolGuilds(
  ownSchoolDomain = 'wbss.edu.hk',
  ownSchoolName?: string,
  liveUsers: readonly (UserData & { id: string })[] = [],
): SchoolGuildSummary[] {
  const normalizedOwnDomain = ownSchoolDomain.toLowerCase();
  const seeds: SeedSchoolDef[] = PARTNER_SCHOOL_SEEDS.map((s) => ({ ...s }));

  if (!seeds.some((s) => s.domain === normalizedOwnDomain)) {
    seeds.unshift({
      domain: normalizedOwnDomain,
      schoolName: ownSchoolName?.trim() || normalizedOwnDomain,
      baseScore: 468200,
      memberCount: 55,
      seedOffset: 3,
    });
  }

  const guilds = seeds.map((seed) => {
    const isOwnSchool = seed.domain === normalizedOwnDomain;
    const cap = getVisibleLimitForSchool(isOwnSchool);
    const matchingLive = liveUsers.filter(
      (u) => (u.schoolDomain ?? '').toLowerCase() === seed.domain,
    );
    const visibleMembers = buildDeterministicMembers(seed, cap, matchingLive);
    const liveBonus = matchingLive.reduce((sum, u) => sum + Math.max(0, u.score ?? 0), 0);

    return {
      id: seed.domain,
      domain: seed.domain,
      schoolName: isOwnSchool && ownSchoolName?.trim() ? ownSchoolName.trim() : seed.schoolName,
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
