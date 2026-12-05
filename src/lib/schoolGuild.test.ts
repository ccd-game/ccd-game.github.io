import { describe, it, expect } from 'vitest';
import {
  OTHER_SCHOOL_VISIBLE_LIMIT,
  OWN_SCHOOL_VISIBLE_LIMIT,
  buildSchoolGuilds,
  getVisibleLimitForSchool,
} from './schoolGuild';

describe('schoolGuild（廟堂以學校為單位之公會系統）', () => {
  it('enforces Top 50 visibility for own school and Top 3 visibility for other schools', () => {
    expect(OWN_SCHOOL_VISIBLE_LIMIT).toBe(50);
    expect(OTHER_SCHOOL_VISIBLE_LIMIT).toBe(3);
    expect(getVisibleLimitForSchool(true)).toBe(50);
    expect(getVisibleLimitForSchool(false)).toBe(3);

    const guilds = buildSchoolGuilds('wbss.edu.hk', '救世軍卜維廉中學');
    const own = guilds.find((g) => g.isOwnSchool)!;
    const others = guilds.filter((g) => !g.isOwnSchool);

    expect(own).toBeDefined();
    expect(own.schoolName).toBe('救世軍卜維廉中學');
    expect(own.visibleMembers).toHaveLength(50);
    expect(others.length).toBeGreaterThanOrEqual(5);

    for (const o of others) {
      expect(o.visibleMembers).toHaveLength(3);
    }
  });

  it('includes 5-character favorite party lineup and sorted scores for every visible member', () => {
    const guilds = buildSchoolGuilds('wbss.edu.hk', '救世軍卜維廉中學');
    for (const g of guilds) {
      for (let i = 0; i < g.visibleMembers.length; i++) {
        const m = g.visibleMembers[i];
        expect(m.favoriteParty).toHaveLength(5);
        expect(m.rank).toBe(i + 1);
        if (i > 0) {
          expect(g.visibleMembers[i - 1].score).toBeGreaterThanOrEqual(m.score);
        }
      }
    }
  });

  it('ranks schools descending by totalScore', () => {
    const guilds = buildSchoolGuilds('wbss.edu.hk', '救世軍卜維廉中學');
    for (let i = 1; i < guilds.length; i++) {
      expect(guilds[i - 1].totalScore).toBeGreaterThanOrEqual(guilds[i].totalScore);
      expect(guilds[i].rank).toBe(i + 1);
    }
  });
});
