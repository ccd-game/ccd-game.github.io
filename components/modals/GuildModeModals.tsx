import React, { useMemo, useState } from 'react';
import { LEVELS_DATA } from '../../data/levels';
import { PARTY_ROSTER } from '../../src/lib/partySystem';
import {
  ACTIVE_COOP_BOSS_PREVIEW,
  GUILD_WAR_MAX_CHARGES,
  GUILD_WAR_REFILL_HOURS,
  GUILD_WAR_SLOTS_PER_STRONGHOLD,
  GUILD_WAR_ZONE_PREVIEW,
  computeBossDividend,
  evaluateGuildWarAttack,
  isCharAllowedInCoopBoss,
} from '../../src/lib/guildModes';
import { GuofengButton, GuofengCard, GuofengModalShell } from '../ui/GuofengUI';

export const CoopBossPreviewModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const season = ACTIVE_COOP_BOSS_PREVIEW;
  const hpPct = Math.round((season.currentHp / season.maxHp) * 100);
  const [simContributionPct, setSimContributionPct] = useState(12);

  const bannedChars = useMemo(
    () => PARTY_ROSTER.filter((c) => !isCharAllowedInCoopBoss(c, season)),
    [season],
  );

  const simDamage = Math.round((season.schoolTotalDamage * simContributionPct) / 100);
  const dividend = useMemo(
    () =>
      computeBossDividend(simDamage, season.schoolTotalDamage, season.rewardPoolJiyuan, undefined, {
        bossMaxHp: season.maxHp,
        participantsCount: season.participantsCount,
      }),
    [simDamage, season.schoolTotalDamage, season.rewardPoolJiyuan, season.maxHp, season.participantsCount],
  );

  return (
    <GuofengModalShell
      title="共鬥・公會首領戰"
      subtitle="暫未開放｜全校協作共討強化首領・按輸出％分紅"
      onClose={onClose}
      footer={
        <GuofengButton variant="cancel" size="sm" onClick={onClose}>
          返回
        </GuofengButton>
      }
    >
      <div className="space-y-3.5 text-xs">
        {/* 首領狀態橫幅 */}
        <GuofengCard variant="inset" ornate={false} className="p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <span className="text-[10px] font-bold tracking-widest text-[#f87171]">
                {season.bossTitle}
              </span>
              <h4 className="text-[15px] font-black tracking-[0.12em]" style={{ color: 'var(--gf-gold-bright)' }}>
                {season.bossName}
              </h4>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full border border-red-400/50 bg-red-950/50 text-red-200 font-bold">
              超高血攻・ATK {season.enhancedAtk}
            </span>
          </div>

          <div className="mb-1.5 flex items-center justify-between text-[10.5px]" style={{ color: 'var(--text-sub)' }}>
            <span>全校共討血量</span>
            <span className="font-mono font-bold" style={{ color: 'var(--text-main)' }}>
              {season.currentHp.toLocaleString()} / {season.maxHp.toLocaleString()} ({hpPct}%)
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full overflow-hidden bg-black/40 border border-[#d4af37]/30">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${hpPct}%`,
                background: 'linear-gradient(90deg, #b91c1c 0%, #ef4444 55%, #f59e0b 100%)',
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] opacity-80" style={{ color: 'var(--text-sub)' }}>
            <span>開放時段：{season.durationLabel}</span>
            <span>校內出陣：{season.participantsCount} 人</span>
          </div>
        </GuofengCard>

        {/* 本期特殊禁制規則 */}
        <div className="rounded-xl border border-amber-400/45 bg-amber-950/25 p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 font-black text-[12px]" style={{ color: 'var(--gf-gold-bright)' }}>
            <span>⚠</span>
            <span>{season.restriction.label}</span>
          </div>
          <p className="text-[11px] leading-relaxed opacity-85" style={{ color: 'var(--text-main)' }}>
            {season.restriction.description}
          </p>
          {bannedChars.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {bannedChars.map((c) => (
                <span
                  key={c.id}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-red-950/60 border border-red-400/40 text-red-200 font-bold"
                >
                  禁出陣：{c.name}（{c.tags.join('／')}）
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 輸出％分紅機制試算 */}
        <GuofengCard variant="inset" ornate={false} className="p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-black tracking-wider text-[11.5px]" style={{ color: 'var(--text-main)' }}>
              擊倒分紅機制（輸出％愈高分紅愈高）
            </span>
            <span className="text-[10px] font-bold" style={{ color: 'var(--gf-gold-bright)' }}>
              獎池 {season.rewardPoolJiyuan.toLocaleString()} 機緣
            </span>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px]" style={{ color: 'var(--text-sub)' }}>
              <span>試算個人輸出貢獻：</span>
              <span className="font-black" style={{ color: 'var(--gf-gold-bright)' }}>
                {dividend.contributionPct}%（{simDamage.toLocaleString()} 傷害）
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              value={simContributionPct}
              onChange={(e) => setSimContributionPct(Number(e.target.value))}
              aria-label="試算個人輸出貢獻百分比"
              className="w-full accent-[#d4af37]"
            />
            <div className="text-[9.5px] opacity-75" style={{ color: 'var(--text-sub)' }}>
              已套防獨吞安全鎖：單人分紅上限 25%・滿 8 人解鎖全額獎池・達 1% 血量獲保底
              {dividend.cappedByPlayerLimit && (
                <span className="ml-1 text-amber-400 font-bold">（已觸發 25% 封頂）</span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 pt-1 text-center">
            <div className="rounded-lg bg-black/20 p-1.5 border border-[#d4af37]/20">
              <div className="text-[9.5px] opacity-70" style={{ color: 'var(--text-sub)' }}>參與保底</div>
              <div className="text-[12px] font-black" style={{ color: 'var(--text-main)' }}>+{dividend.baseClearReward}</div>
            </div>
            <div className="rounded-lg bg-black/20 p-1.5 border border-[#d4af37]/20">
              <div className="text-[9.5px] opacity-70" style={{ color: 'var(--text-sub)' }}>輸出分紅</div>
              <div className="text-[12px] font-black" style={{ color: 'var(--gf-gold-bright)' }}>+{dividend.dividendJiyuan}</div>
            </div>
            <div className="rounded-lg bg-black/20 p-1.5 border border-[#d4af37]/35">
              <div className="text-[9.5px] opacity-70" style={{ color: 'var(--text-sub)' }}>合計機緣</div>
              <div className="text-[12px] font-black text-emerald-400">+{dividend.totalReward}</div>
            </div>
          </div>
        </GuofengCard>
      </div>
    </GuofengModalShell>
  );
};

export const GuildWarPreviewModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const zone = GUILD_WAR_ZONE_PREVIEW;
  const [selectedId, setSelectedId] = useState(zone.strongholds[0].id);
  const [attackerSimScore, setAttackerSimScore] = useState(7600);
  const defenderBestScore = 9200;

  const selectedStronghold = useMemo(
    () => zone.strongholds.find((s) => s.id === selectedId) ?? zone.strongholds[0],
    [zone.strongholds, selectedId],
  );

  const simResult = useMemo(
    () => evaluateGuildWarAttack(attackerSimScore, defenderBestScore, 100),
    [attackerSimScore],
  );

  return (
    <GuofengModalShell
      title="公會戰・七校戰國據點戰"
      subtitle="暫未開放｜週末隨機七校配對・兩日城池攻防"
      onClose={onClose}
      footer={
        <GuofengButton variant="cancel" size="sm" onClick={onClose}>
          返回
        </GuofengButton>
      }
    >
      <div className="space-y-3.5 text-xs">
        {/* 戰國城池道路沙盤 */}
        <GuofengCard variant="inset" ornate={false} className="p-2.5">
          <div className="flex items-center justify-between mb-1.5 px-1">
            <span className="font-black text-[11px] tracking-widest" style={{ color: 'var(--gf-gold-bright)' }}>
              {zone.zoneName}
            </span>
            <span className="text-[9.5px] opacity-75" style={{ color: 'var(--text-sub)' }}>
              點擊城池檢視十二篇章駐防格
            </span>
          </div>

          <div className="relative w-full h-[156px] rounded-xl overflow-hidden border border-[#d4af37]/30 bg-gradient-to-br from-[#0e1b24] via-[#13252a] to-[#0a1419]">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
              {zone.roads.map(([aId, bId]) => {
                const a = zone.strongholds.find((s) => s.id === aId);
                const b = zone.strongholds.find((s) => s.id === bId);
                if (!a || !b) return null;
                return (
                  <line
                    key={`${aId}-${bId}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="rgba(212,175,55,0.55)"
                    strokeWidth="1.2"
                    strokeDasharray="2.2 1.8"
                  />
                );
              })}
            </svg>

            {zone.strongholds.map((s) => {
              const active = s.id === selectedStronghold.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded-lg border text-center transition-transform active:scale-95 ${
                    active ? 'scale-105 z-10' : 'opacity-90'
                  }`}
                  style={{
                    left: `${s.x}%`,
                    top: `${s.y}%`,
                    backgroundColor: active ? 'rgba(34, 54, 44, 0.96)' : 'rgba(13, 24, 29, 0.90)',
                    borderColor: active ? '#f0d484' : 'rgba(212,175,55,0.45)',
                    boxShadow: active ? '0 0 14px rgba(212,175,55,0.42)' : 'none',
                  }}
                >
                  <div className="text-[10px] font-black whitespace-nowrap text-[#f5e6be]">
                    {s.kind === 'capital' ? '👑 ' : '🏯 '}
                    {s.name}
                  </div>
                  <div className="text-[8.5px] text-amber-200/80 whitespace-nowrap">
                    {s.garrisonFilled}/{GUILD_WAR_SLOTS_PER_STRONGHOLD} 篇
                  </div>
                </button>
              );
            })}
          </div>

          {/* 選中據點的十二篇章格預覽 */}
          <div className="mt-2.5 px-1 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-black" style={{ color: 'var(--text-main)' }}>
                {selectedStronghold.name}（現佔：{selectedStronghold.ownerSchoolName}）
              </span>
              <span className="text-[10px] font-bold" style={{ color: 'var(--gf-gold-bright)' }}>
                +{selectedStronghold.pointsPerHour}/時
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {LEVELS_DATA.slice(0, GUILD_WAR_SLOTS_PER_STRONGHOLD).map((lv, idx) => (
                <div
                  key={lv.id}
                  className="px-1.5 py-1 rounded border text-[9px] truncate text-center"
                  style={{
                    borderColor: idx < selectedStronghold.garrisonFilled ? 'rgba(212,175,55,0.38)' : 'rgba(148,163,184,0.2)',
                    backgroundColor: idx < selectedStronghold.garrisonFilled ? 'rgba(212,175,55,0.10)' : 'rgba(0,0,0,0.14)',
                    color: 'var(--text-main)',
                  }}
                  title={`第 ${idx + 1} 格：${lv.title}`}
                >
                  {lv.title}
                </div>
              ))}
            </div>
          </div>
        </GuofengCard>

        {/* 週末進攻次數補充時刻表 */}
        <div className="rounded-xl border border-[#d4af37]/30 bg-black/15 p-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-black" style={{ color: 'var(--text-main)' }}>
            <span>週末進攻次數補給（上限累積 {GUILD_WAR_MAX_CHARGES} 次）</span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {GUILD_WAR_REFILL_HOURS.map((hr) => (
              <span
                key={hr}
                className="text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold"
                style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)' }}
              >
                {String(hr).padStart(2, '0')}:00 +1次
              </span>
            ))}
          </div>
          <p className="text-[10.5px] opacity-80 leading-relaxed" style={{ color: 'var(--text-sub)' }}>
            玩家可自由報名「防守」或「進攻」據點；同戰區隨機配對 {zone.matchedSchools.length} 間學校展開兩日總體戰。
          </p>
        </div>

        {/* 篇章對決扣血公式試算 */}
        <GuofengCard variant="inset" ornate={false} className="p-3 space-y-2">
          <div className="text-[11px] font-black" style={{ color: 'var(--text-main)' }}>
            攻城對決結算試算（對比對手該篇最優表現 {defenderBestScore.toLocaleString()} 分）
          </div>
          <div className="flex items-center justify-between text-[10.5px]" style={{ color: 'var(--text-sub)' }}>
            <span>己方本次挑戰分數：</span>
            <span className="font-mono font-black" style={{ color: 'var(--gf-gold-bright)' }}>
              {attackerSimScore.toLocaleString()} 分
            </span>
          </div>
          <input
            type="range"
            min={2000}
            max={12000}
            step={200}
            value={attackerSimScore}
            onChange={(e) => setAttackerSimScore(Number(e.target.value))}
            aria-label="試算己方本次挑戰分數"
            className="w-full accent-[#d4af37]"
          />
          <div className="rounded-lg border px-2.5 py-2 text-[11px] space-y-1" style={{ borderColor: 'var(--gf-card-border)' }}>
            {simResult.outcome === 'win' ? (
              <div className="font-bold text-emerald-400">
                ★ 判定勝出！超越對手紀錄 → 拔除該格駐防，並可【連續挑戰】下一格（連戰仍耗 1 次進攻次數）！
              </div>
            ) : simResult.damagePct === 0 ? (
              <div className="text-amber-300">
                ⚔ 未達 25% 有效傷害門檻（無效刮痧），敵方血量維持 {simResult.remainingHpPct}%。
              </div>
            ) : (
              <div style={{ color: 'var(--text-main)' }}>
                ⚔ 消耗扣血：按「己方分數 ÷ 敵方最優分」扣減{' '}
                <strong style={{ color: 'var(--gf-gold-bright)' }}>{simResult.damagePct}%</strong> 血量（單次上限 85%，剩餘{' '}
                <strong>{simResult.remainingHpPct}%</strong>）。
              </div>
            )}
            <div className="text-[9.5px] opacity-70" style={{ color: 'var(--text-sub)' }}>
              規則摘要：超越最優＝拔城且可連戰（仍耗 1 次）｜未超越＝比例扣血（25% 起效、單擊上限 85%）｜空城＝佔領不可連戰
            </div>
          </div>
        </GuofengCard>
      </div>
    </GuofengModalShell>
  );
};
