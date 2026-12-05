import { describe, it, expect } from 'vitest';
import {
  GLOBAL_VISIBLE_LIMIT,
  HK_DISTRICTS,
  SCHOOL_VISIBLE_LIMIT,
  buildGlobalPlayers,
  buildSchoolGuilds,
  getVisibleLimitForSchool,
} from './schoolGuild';

describe('schoolGuild（廟堂三榜：全服／全區十八區／全學，各校皆顯示前 50 名）', () => {
  it('covers all 18 Hong Kong districts and enforces Top 50 visibility for BOTH own and other schools', () => {
    expect(HK_DISTRICTS).toHaveLength(18);
    expect(SCHOOL_VISIBLE_LIMIT).toBe(50);
    expect(getVisibleLimitForSchool()).toBe(50);

    const guilds = buildSchoolGuilds('wbss.edu.hk', '救世軍卜維廉中學');
    const own = guilds.find((g) => g.isOwnSchool)!;
    const others = guilds.filter((g) => !g.isOwnSchool);

    expect(own).toBeDefined();
    expect(own.schoolName).toBe('救世軍卜維廉中學');
    expect(own.district).toBe('黃大仙區');
    expect(own.visibleMembers).toHaveLength(50);

    // Every single one of the 18 districts is represented
    const coveredDistricts = new Set(guilds.map((g) => g.district));
    expect(coveredDistricts.size).toBe(18);

    // All other schools ALSO expose Top 50 players
    for (const o of others) {
      expect(o.visibleMembers).toHaveLength(50);
    }
  });

  it('builds Global HK Top 50 player ranking sorted descending by score', () => {
    const guilds = buildSchoolGuilds('wbss.edu.hk', '救世軍卜維廉中學');
    const globalTop = buildGlobalPlayers(guilds);

    expect(globalTop).toHaveLength(GLOBAL_VISIBLE_LIMIT);
    for (let i = 0; i < globalTop.length; i++) {
      expect(globalTop[i].rank).toBe(i + 1);
      expect(globalTop[i].favoriteParty).toHaveLength(5);
      if (i > 0) {
        expect(globalTop[i - 1].score).toBeGreaterThanOrEqual(globalTop[i].score);
      }
    }
  });

  it('ranks all 18-district schools descending by totalScore', () => {
    const guilds = buildSchoolGuilds('wbss.edu.hk', '救世軍卜維廉中學');
    for (let i = 1; i < guilds.length; i++) {
      expect(guilds[i - 1].totalScore).toBeGreaterThanOrEqual(guilds[i].totalScore);
      expect(guilds[i].rank).toBe(i + 1);
    }
  });
});
