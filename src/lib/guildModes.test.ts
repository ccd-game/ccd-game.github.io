import { describe, it, expect } from 'vitest';
import { PARTY_ROSTER } from './partySystem';
import {
  ACTIVE_COOP_BOSS_PREVIEW,
  GUILD_WAR_MAX_CHARGES,
  GUILD_WAR_REFILL_HOURS,
  GUILD_WAR_SLOTS_PER_STRONGHOLD,
  GUILD_WAR_ZONE_PREVIEW,
  addGuildWarCharges,
  computeBossDividend,
  evaluateGuildWarAttack,
  isCharAllowedInCoopBoss,
} from './guildModes';

describe('guildModes — Co-op Boss Raid & Weekend 7-School Guild War', () => {
  it('enforces Co-op Boss faction ban (banning 蜀 characters like 諸葛亮)', () => {
    const zhuge = PARTY_ROSTER.find((c) => c.name === '諸葛亮')!;
    const kongzi = PARTY_ROSTER.find((c) => c.name === '孔子')!;
    expect(isCharAllowedInCoopBoss(zhuge, ACTIVE_COOP_BOSS_PREVIEW)).toBe(false);
    expect(isCharAllowedInCoopBoss(kongzi, ACTIVE_COOP_BOSS_PREVIEW)).toBe(true);
  });

  it('scales Co-op Boss dividend monotonically with damage contribution percentage', () => {
    const low = computeBossDividend(5000, 100000, 10000, 100);
    const high = computeBossDividend(25000, 100000, 10000, 100);
    expect(low.contributionPct).toBe(5);
    expect(high.contributionPct).toBe(25);
    expect(high.dividendJiyuan).toBeGreaterThan(low.dividendJiyuan);
    expect(low.totalReward).toBe(600);
    expect(high.totalReward).toBe(2600);
    expect(computeBossDividend(0, 100000, 10000).totalReward).toBe(0);
  });

  it('caps weekend Guild War attack charges at 4 across 12/15/18/21 refill schedule', () => {
    expect(GUILD_WAR_REFILL_HOURS).toEqual([12, 15, 18, 21]);
    expect(GUILD_WAR_MAX_CHARGES).toBe(4);
    expect(addGuildWarCharges(2, 1)).toBe(3);
    expect(addGuildWarCharges(3, 4)).toBe(4);
  });

  it('configures 7 schools, Capital + 3 fortresses, road links, and 12 chapter slots', () => {
    expect(GUILD_WAR_ZONE_PREVIEW.matchedSchools).toHaveLength(7);
    expect(GUILD_WAR_SLOTS_PER_STRONGHOLD).toBe(12);
    expect(GUILD_WAR_ZONE_PREVIEW.strongholds.some((s) => s.kind === 'capital')).toBe(true);
    expect(GUILD_WAR_ZONE_PREVIEW.strongholds.length).toBeGreaterThanOrEqual(3);
    expect(GUILD_WAR_ZONE_PREVIEW.roads.length).toBeGreaterThanOrEqual(3);
  });

  it('grants win + consecutive chain attack when attacker score beats defender best score', () => {
    const res = evaluateGuildWarAttack(9200, 8800, 100);
    expect(res.outcome).toBe('win');
    expect(res.canChainAttack).toBe(true);
    expect(res.remainingHpPct).toBe(0);
    expect(res.garrisonDefeated).toBe(true);
  });

  it('deals proportional HP% damage (attackerScore / defenderBestScore) when score is lower', () => {
    const first = evaluateGuildWarAttack(6000, 10000, 100);
    expect(first.outcome).toBe('chip');
    expect(first.canChainAttack).toBe(false);
    expect(first.damagePct).toBe(60);
    expect(first.remainingHpPct).toBe(40);
    expect(first.garrisonDefeated).toBe(false);

    // Follow-up chip attack finishes off the remaining 40% HP
    const finish = evaluateGuildWarAttack(5000, 10000, first.remainingHpPct);
    expect(finish.outcome).toBe('chip');
    expect(finish.damagePct).toBe(50);
    expect(finish.remainingHpPct).toBe(0);
    expect(finish.garrisonDefeated).toBe(true);
  });
});
