import { describe, it, expect } from 'vitest';
import { PARTY_ROSTER } from './partySystem';
import {
  ACTIVE_COOP_BOSS_PREVIEW,
  COOP_DIVIDEND_PLAYER_CAP,
  GUILD_WAR_CHIP_CAP_PCT,
  GUILD_WAR_MAX_CHARGES,
  GUILD_WAR_REFILL_HOURS,
  GUILD_WAR_SLOTS_PER_STRONGHOLD,
  GUILD_WAR_ZONE_PREVIEW,
  addGuildWarCharges,
  applySameCellDiminishing,
  computeBossDividend,
  evaluateGuildWarAttack,
  isCharAllowedInCoopBoss,
} from './guildModes';

describe('guildModes — Co-op Boss Raid & Weekend 7-School Guild War (reply-008 hardened)', () => {
  it('enforces Co-op Boss faction ban strictly by tags (banning 蜀 without matching chapter strings)', () => {
    const zhuge = PARTY_ROSTER.find((c) => c.name === '諸葛亮')!;
    const kongzi = PARTY_ROSTER.find((c) => c.name === '孔子')!;
    expect(isCharAllowedInCoopBoss(zhuge, ACTIVE_COOP_BOSS_PREVIEW)).toBe(false);
    expect(isCharAllowedInCoopBoss(kongzi, ACTIVE_COOP_BOSS_PREVIEW)).toBe(true);
    // Future chapter containing '蜀' but non-蜀 tag must NOT be falsely banned
    expect(isCharAllowedInCoopBoss({ tags: ['唐', '詩仙'] }, ACTIVE_COOP_BOSS_PREVIEW)).toBe(true);
  });

  it('caps single-player Co-op Boss dividend at 25%, scales under 8 participants, and requires >= 1% boss HP for base reward', () => {
    const low = computeBossDividend(5000, 100000, 10000, 150, { bossMaxHp: 100000, participantsCount: 10 });
    const high = computeBossDividend(25000, 100000, 10000, 150, { bossMaxHp: 100000, participantsCount: 10 });
    expect(low.contributionPct).toBe(5);
    expect(high.contributionPct).toBe(25);
    expect(high.dividendJiyuan).toBeGreaterThan(low.dividendJiyuan);
    expect(low.totalReward).toBe(650);
    expect(high.totalReward).toBe(2650);

    // Solo player trying to swallow 100% of 12,000 pool → scaled by 1/8 = 1500, capped at 25% = 375 + 150 = 525
    const solo = computeBossDividend(250000, 250000, 12000, 150, { bossMaxHp: 250000, participantsCount: 1 });
    expect(solo.cappedByPlayerLimit).toBe(true);
    expect(solo.dividendJiyuan).toBe(Math.round(12000 * (1 / 8) * COOP_DIVIDEND_PLAYER_CAP));
    expect(solo.totalReward).toBe(525);

    // 1-damage freeloader (< 1% of bossMaxHp) receives 0 baseClearReward
    const freeloader = computeBossDividend(1, 250000, 12000, 150, { bossMaxHp: 250000, participantsCount: 20 });
    expect(freeloader.baseClearReward).toBe(0);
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

  it('grants win + chain attack on beating defender best, and blocks chain on empty garrison', () => {
    const win = evaluateGuildWarAttack(9200, 8800, 100);
    expect(win.outcome).toBe('win');
    expect(win.canChainAttack).toBe(true);
    expect(win.remainingHpPct).toBe(0);
    expect(win.garrisonDefeated).toBe(true);

    // Empty garrison (defenderBestScore === 0): claim only, NO free chain sweep
    const empty = evaluateGuildWarAttack(0, 0, 100);
    expect(empty.outcome).toBe('win');
    expect(empty.canChainAttack).toBe(false);
    expect(empty.garrisonDefeated).toBe(true);
  });

  it('applies exact score ratio chip with 25% floor, 85% single-hit cap, and same-cell diminishing helper', () => {
    // Below 25% ratio → ineffective scratch (0% damage)
    const scratch = evaluateGuildWarAttack(2000, 10000, 100);
    expect(scratch.outcome).toBe('chip');
    expect(scratch.damagePct).toBe(0);
    expect(scratch.remainingHpPct).toBe(100);

    // Normal ratio (6000 / 10000 = 60%)
    const first = evaluateGuildWarAttack(6000, 10000, 100);
    expect(first.outcome).toBe('chip');
    expect(first.canChainAttack).toBe(false);
    expect(first.damagePct).toBe(60);
    expect(first.remainingHpPct).toBe(40);
    expect(first.garrisonDefeated).toBe(false);

    // Near-tie (9900 / 10000) capped at 85% so non-winning hit never leaves 1% or one-shots
    const nearTie = evaluateGuildWarAttack(9900, 10000, 100);
    expect(nearTie.outcome).toBe('chip');
    expect(nearTie.damagePct).toBe(GUILD_WAR_CHIP_CAP_PCT);
    expect(nearTie.remainingHpPct).toBe(100 - GUILD_WAR_CHIP_CAP_PCT);

    // Follow-up chip finishes off remaining 40% HP
    const finish = evaluateGuildWarAttack(5000, 10000, first.remainingHpPct);
    expect(finish.remainingHpPct).toBe(0);
    expect(finish.garrisonDefeated).toBe(true);

    // Same-cell diminishing factors [1, 0.5, 0.25, 0]
    expect(applySameCellDiminishing(60, 0)).toBe(60);
    expect(applySameCellDiminishing(60, 1)).toBe(30);
    expect(applySameCellDiminishing(60, 2)).toBe(15);
    expect(applySameCellDiminishing(60, 3)).toBe(0);
  });
});
