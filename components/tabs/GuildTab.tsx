import React, { useEffect, useMemo, useState } from 'react';
import { subscribeToRanking, watchAuthState, type UserData } from '../../src/lib/firebase';
import { ROSTER_BY_ID } from '../../src/lib/partySystem';
import {
  HK_DISTRICTS,
  buildGlobalPlayers,
  buildSchoolGuilds,
  type GuildMemberRecord,
  type HkDistrict,
  type SchoolGuildSummary,
} from '../../src/lib/schoolGuild';
import { GuofengButton, GuofengCard, GuofengSectionHeader } from '../ui/GuofengUI';

interface GuildTabProps {
  theme: 'light' | 'dark';
  ownSchoolName: string;
  ownSchoolDomain: string;
}

type MiaotangView =
  | { kind: 'hub' }
  | { kind: 'global' }
  | { kind: 'district' }
  | { kind: 'school'; schoolId: string; returnTo: 'hub' | 'district' };

const MiniPartyRow: React.FC<{ party: readonly number[] }> = ({ party }) => (
  <div className="flex items-center gap-1">
    {party.map((cid, idx) => {
      const entry = ROSTER_BY_ID[cid];
      if (!entry) return null;
      return (
        <div
          key={`${cid}-${idx}`}
          title={`${idx === 0 ? '隊長：' : ''}${entry.name}`}
          className={`relative w-6 h-6 rounded-md overflow-hidden border flex items-center justify-center shrink-0 ${
            idx === 0 ? 'border-[#f0d484]' : 'border-[#d4af37]/40'
          }`}
          style={{ backgroundColor: '#12211c' }}
        >
          {entry.avatar ? (
            <img
              src={entry.avatar}
              alt={entry.name}
              draggable={false}
              className="w-full h-full object-cover object-top scale-125"
            />
          ) : (
            <span className="text-[10px] font-black text-[#f5e3ad]">{entry.name.slice(0, 1)}</span>
          )}
        </div>
      );
    })}
  </div>
);

const MemberRow: React.FC<{ member: GuildMemberRecord; showSchool?: boolean }> = ({
  member,
  showSchool = false,
}) => (
  <div
    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border"
    style={{
      borderColor: member.rank <= 3 ? 'rgba(212, 175, 55, 0.45)' : 'var(--gf-card-inner-border)',
      backgroundColor: member.rank <= 3 ? 'rgba(212, 175, 55, 0.08)' : 'rgba(0, 0, 0, 0.08)',
    }}
  >
    <div className="flex items-center gap-2 min-w-0">
      <span
        className="w-6 h-6 rounded-full text-[10.5px] font-mono font-black flex items-center justify-center shrink-0 border"
        style={{
          borderColor: member.rank <= 3 ? '#f0d484' : 'var(--gf-card-border)',
          color: member.rank <= 3 ? '#f0d484' : 'var(--text-sub)',
          backgroundColor: member.rank === 1 ? 'rgba(212, 175, 55, 0.24)' : 'transparent',
        }}
      >
        {member.rank}
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-black truncate" style={{ color: 'var(--text-main)' }}>
            {member.displayName}
          </span>
          <span className="text-[9.5px] font-mono opacity-65" style={{ color: 'var(--text-sub)' }}>
            Lv.{member.level}
          </span>
        </div>
        {showSchool && (
          <div className="text-[9.5px] opacity-75 truncate" style={{ color: 'var(--text-sub)' }}>
            {member.district}・{member.schoolName}
          </div>
        )}
        <div className="text-[10px] font-mono font-bold" style={{ color: 'var(--gf-gold-bright)' }}>
          {member.score.toLocaleString()} 分
        </div>
      </div>
    </div>

    <div className="shrink-0 flex flex-col items-end gap-0.5">
      <span className="text-[8.5px] opacity-60" style={{ color: 'var(--text-sub)' }}>常用隊伍</span>
      <MiniPartyRow party={member.favoriteParty} />
    </div>
  </div>
);

/**
 * 廟堂頁（精簡三卡排行殿）：
 * 1. 全服：全港玩家前 50 名個人排名
 * 2. 全區：香港十八區中學排名（點擊本校或他校皆可查閱該校前 50 名玩家資訊）
 * 3. 全學：本校校內前 50 名排名
 * （不放置共鬥／公會戰，保持廟堂視覺純粹）
 */
const GuildTab: React.FC<GuildTabProps> = ({ theme, ownSchoolName, ownSchoolDomain }) => {
  const [liveUsers, setLiveUsers] = useState<(UserData & { id: string })[]>([]);
  const [isGuest, setIsGuest] = useState(false);
  const [view, setView] = useState<MiaotangView>({ kind: 'hub' });
  const [selectedDistrict, setSelectedDistrict] = useState<HkDistrict | 'ALL'>('ALL');

  useEffect(() => watchAuthState((s) => {
    setIsGuest(s.status === 'guest' || s.isGuest === true);
  }), []);

  useEffect(() => {
    if (isGuest) return;
    const unsub = subscribeToRanking((data) => setLiveUsers(data), 50);
    return () => unsub();
  }, [isGuest]);

  const schools = useMemo(
    () => buildSchoolGuilds(ownSchoolDomain, ownSchoolName, liveUsers),
    [ownSchoolDomain, ownSchoolName, liveUsers],
  );

  const ownGuild = useMemo(
    () => schools.find((s) => s.isOwnSchool) ?? schools[0],
    [schools],
  );

  const globalPlayers = useMemo(() => buildGlobalPlayers(schools), [schools]);

  const filteredSchools = useMemo(() => {
    if (selectedDistrict === 'ALL') return schools;
    return schools.filter((s) => s.district === selectedDistrict);
  }, [schools, selectedDistrict]);

  const inspectedSchool: SchoolGuildSummary | null = useMemo(() => {
    if (view.kind !== 'school') return null;
    return schools.find((s) => s.id === view.schoolId) ?? null;
  }, [view, schools]);

  // ── 子頁 A：全服（全港玩家前 50 名） ──
  if (view.kind === 'global') {
    return (
      <div
        className="flex-1 flex flex-col px-4 pt-2 pb-4 overflow-y-auto custom-scrollbar tab-slide-active"
        data-testid="miaotang-global-view"
        style={{ backgroundColor: 'transparent' }}
      >
        <div className="mb-3 flex items-center justify-between gap-2 shrink-0">
          <GuofengButton variant="back" data-testid="miaotang-back-hub" onClick={() => setView({ kind: 'hub' })}>
            返回廟堂
          </GuofengButton>
          <span
            className="text-[10.5px] font-black px-2.5 py-1 rounded-full border"
            style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)', backgroundColor: 'var(--gf-back-bg)' }}
          >
            全服・全港前 50 名
          </span>
        </div>

        <GuofengSectionHeader title="全服金榜" tag="全港玩家" className="mb-2.5 shrink-0" />
        <div className="space-y-2 pb-2" data-testid="miaotang-global-list">
          {globalPlayers.map((m) => (
            <MemberRow key={m.id} member={m} showSchool />
          ))}
        </div>
      </div>
    );
  }

  // ── 子頁 B：全區（香港十八區中學排名；點任何學校皆看前 50 名） ──
  if (view.kind === 'district') {
    return (
      <div
        className="flex-1 flex flex-col px-4 pt-2 pb-4 overflow-y-auto custom-scrollbar tab-slide-active"
        data-testid="miaotang-district-view"
        style={{ backgroundColor: 'transparent' }}
      >
        <div className="mb-3 flex items-center justify-between gap-2 shrink-0">
          <GuofengButton variant="back" data-testid="miaotang-back-hub" onClick={() => setView({ kind: 'hub' })}>
            返回廟堂
          </GuofengButton>
          <span
            className="text-[10.5px] font-black px-2.5 py-1 rounded-full border"
            style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)', backgroundColor: 'var(--gf-back-bg)' }}
          >
            全區・十八區中學
          </span>
        </div>

        {/* 十八區橫向篩選列 */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2.5 shrink-0 custom-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedDistrict('ALL')}
            className="shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-black border transition-all"
            style={{
              background: selectedDistrict === 'ALL' ? 'var(--gf-gold-metal)' : 'var(--gf-back-bg)',
              color: selectedDistrict === 'ALL' ? '#14110b' : 'var(--text-main)',
              borderColor: selectedDistrict === 'ALL' ? '#f7e3a1' : 'var(--gf-card-border)',
            }}
          >
            全部十八區
          </button>
          {HK_DISTRICTS.map((dist) => {
            const active = selectedDistrict === dist;
            return (
              <button
                key={dist}
                type="button"
                onClick={() => setSelectedDistrict(dist)}
                className="shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition-all"
                style={{
                  background: active ? 'var(--gf-gold-metal)' : 'var(--gf-back-bg)',
                  color: active ? '#14110b' : 'var(--text-sub)',
                  borderColor: active ? '#f7e3a1' : 'var(--gf-card-border)',
                }}
              >
                {dist}
              </button>
            );
          })}
        </div>

        <div className="space-y-2 pb-2" data-testid="miaotang-district-list">
          {filteredSchools.map((school) => (
            <button
              key={school.id}
              type="button"
              data-testid={`guild-school-row-${school.id}`}
              onClick={() => setView({ kind: 'school', schoolId: school.id, returnTo: 'district' })}
              className="gf-card w-full p-3 text-left transition-transform active:scale-[0.985]"
            >
              <span className="gf-card-inner-frame" aria-hidden="true" />
              <div className="relative z-[3] flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full border flex items-center justify-center text-xs font-mono font-black shrink-0"
                    style={{
                      borderColor: school.rank <= 3 ? '#f0d484' : 'var(--gf-card-border)',
                      color: school.rank <= 3 ? '#f0d484' : 'var(--text-sub)',
                      backgroundColor: school.rank === 1 ? 'rgba(212, 175, 55, 0.20)' : 'transparent',
                    }}
                  >
                    {school.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-black truncate" style={{ color: 'var(--text-main)' }}>
                        {school.schoolName}
                      </span>
                      <span
                        className="text-[8.5px] px-1.5 py-0.5 rounded border font-bold shrink-0"
                        style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)' }}
                      >
                        {school.district}
                      </span>
                      {school.isOwnSchool && (
                        <span className="text-[8.5px] px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-400/50 text-emerald-300 font-bold shrink-0">
                          本校
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] opacity-70 mt-0.5" style={{ color: 'var(--text-sub)' }}>
                      點擊查閱該校前 50 名玩家與常用隊伍 ▸
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[13.5px] font-mono font-black" style={{ color: 'var(--gf-gold-bright)' }}>
                    {school.totalScore.toLocaleString()}
                  </div>
                  <div className="text-[9px] opacity-60" style={{ color: 'var(--text-sub)' }}>
                    {school.memberCount} 人
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ── 子頁 C：全學／單校詳情（本校與他校均顯示前 50 名） ──
  if (view.kind === 'school' && inspectedSchool) {
    return (
      <div
        className="flex-1 flex flex-col px-4 pt-2 pb-4 overflow-y-auto custom-scrollbar tab-slide-active"
        data-testid="guild-school-detail"
        style={{ backgroundColor: 'transparent' }}
      >
        <div className="mb-3 flex items-center justify-between gap-2 shrink-0">
          <GuofengButton
            variant="back"
            data-testid="guild-back-to-list"
            onClick={() => setView({ kind: view.returnTo })}
          >
            {view.returnTo === 'district' ? '返回十八區' : '返回廟堂'}
          </GuofengButton>
          <span
            className="text-[10.5px] font-black px-2.5 py-1 rounded-full border"
            style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)', backgroundColor: 'var(--gf-back-bg)' }}
          >
            {inspectedSchool.isOwnSchool ? '本校前 50 名' : '該校前 50 名'}
          </span>
        </div>

        <GuofengCard variant="elevated" className="p-3.5 mb-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[15.5px] font-black tracking-[0.1em] truncate" style={{ color: 'var(--text-main)' }}>
                  {inspectedSchool.schoolName}
                </span>
                <span className="text-[9px] px-1.5 py-0.5 rounded border font-bold shrink-0" style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)' }}>
                  {inspectedSchool.district}
                </span>
              </div>
              <div className="text-[10.5px] opacity-75 mt-0.5" style={{ color: 'var(--text-sub)' }}>
                十八區校際排位第 {inspectedSchool.rank} 名・在冊 {inspectedSchool.memberCount} 人
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[9.5px] opacity-65" style={{ color: 'var(--text-sub)' }}>學校總分</div>
              <div className="text-[16px] font-mono font-black" style={{ color: 'var(--gf-gold-bright)' }}>
                {inspectedSchool.totalScore.toLocaleString()}
              </div>
            </div>
          </div>
        </GuofengCard>

        <div className="space-y-2 pb-2" data-testid="guild-member-list">
          {inspectedSchool.visibleMembers.map((m) => (
            <MemberRow key={m.id} member={m} />
          ))}
        </div>
      </div>
    );
  }

  // ── 廟堂主視圖：三大精簡金榜卡片（全服／全區／全學） ──
  const topGlobal = globalPlayers[0];
  const cards = [
    {
      id: 'global' as const,
      title: '全服',
      subtitle: '全港玩家排名・個人總榜',
      badge: '全港前 50',
      detail: topGlobal
        ? `現任榜首：${topGlobal.displayName}（${topGlobal.schoolName}・${topGlobal.score.toLocaleString()} 分）`
        : '查閱全港修煉者積分、等級與常用隊伍',
      gradient:
        theme === 'dark'
          ? 'linear-gradient(135deg, rgba(24, 46, 38, 0.96) 0%, rgba(12, 24, 20, 0.96) 55%, rgba(62, 46, 16, 0.72) 100%)'
          : 'linear-gradient(135deg, rgba(250, 245, 232, 0.96) 0%, rgba(238, 229, 205, 0.94) 55%, rgba(212, 175, 55, 0.28) 100%)',
      onClick: () => setView({ kind: 'global' }),
    },
    {
      id: 'district' as const,
      title: '全區',
      subtitle: '香港十八區中學排名',
      badge: `十八區・${schools.length} 校`,
      detail: `覆蓋港九新界十八區中學總分，點選本校或他校均可檢視該校前 50 名玩家`,
      gradient:
        theme === 'dark'
          ? 'linear-gradient(135deg, rgba(16, 36, 44, 0.96) 0%, rgba(12, 24, 28, 0.96) 55%, rgba(24, 62, 54, 0.72) 100%)'
          : 'linear-gradient(135deg, rgba(244, 248, 245, 0.96) 0%, rgba(226, 238, 232, 0.94) 55%, rgba(45, 108, 86, 0.22) 100%)',
      onClick: () => setView({ kind: 'district' }),
    },
    {
      id: 'school' as const,
      title: '全學',
      subtitle: ownGuild ? `${ownGuild.schoolName}・校內排名` : '校內排名',
      badge: ownGuild ? `第 ${ownGuild.rank} 名` : '本校前 50',
      detail: ownGuild
        ? `本校總積分 ${ownGuild.totalScore.toLocaleString()}・在冊 ${ownGuild.memberCount} 人，查閱同窗前 50 名常用隊伍`
        : '查閱本校前 50 名同窗積分與常用隊伍',
      gradient:
        theme === 'dark'
          ? 'linear-gradient(135deg, rgba(22, 42, 34, 0.96) 0%, rgba(14, 26, 22, 0.96) 55%, rgba(42, 74, 52, 0.72) 100%)'
          : 'linear-gradient(135deg, rgba(249, 246, 236, 0.96) 0%, rgba(235, 240, 228, 0.94) 55%, rgba(182, 146, 62, 0.24) 100%)',
      onClick: () => ownGuild && setView({ kind: 'school', schoolId: ownGuild.id, returnTo: 'hub' }),
    },
  ];

  return (
    <div
      className="flex-1 flex flex-col px-4 pt-2 pb-4 overflow-y-auto custom-scrollbar tab-slide-active"
      data-testid="guild-tab"
      style={{ backgroundColor: 'transparent' }}
    >
      <GuofengSectionHeader
        title="廟堂金榜"
        tag="三榜論道"
        className="mb-3 shrink-0"
      />

      <div className="flex-1 flex flex-col gap-3.5 justify-start">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            data-testid={`miaotang-card-${card.id}`}
            onClick={card.onClick}
            className="gf-card gf-card--elevated group relative w-full min-h-[144px] flex-1 max-h-[176px] text-left transition-transform active:scale-[0.985]"
            style={{ background: card.gradient }}
          >
            <span className="gf-card-inner-frame" aria-hidden="true" />
            <span className="gf-corner gf-corner--tl" aria-hidden="true" />
            <span className="gf-corner gf-corner--tr" aria-hidden="true" />
            <span className="gf-corner gf-corner--bl" aria-hidden="true" />
            <span className="gf-corner gf-corner--br" aria-hidden="true" />

            <div className="relative z-[3] h-full p-4 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2
                    className="text-[24px] leading-none font-black tracking-[0.16em]"
                    style={{ fontFamily: 'var(--font-display)', color: 'var(--text-main)' }}
                  >
                    {card.title}
                  </h2>
                  <p className="mt-1.5 text-[11.5px] font-bold tracking-[0.12em]" style={{ color: 'var(--gf-gold-bright)' }}>
                    {card.subtitle}
                  </p>
                </div>

                <span
                  className="shrink-0 px-2.5 py-1 rounded-full text-[10px] font-black tracking-[0.12em] border"
                  style={{
                    backgroundColor: 'var(--gf-back-bg)',
                    borderColor: 'var(--gf-card-border)',
                    color: 'var(--gf-gold-bright)',
                  }}
                >
                  {card.badge}
                </span>
              </div>

              <div className="flex items-end justify-between gap-3 pt-3">
                <p className="text-[10.5px] leading-snug opacity-80 max-w-[76%]" style={{ color: 'var(--text-sub)' }}>
                  {card.detail}
                </p>
                <span
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10.5px] font-black tracking-widest border transition-transform group-hover:translate-x-0.5"
                  style={{
                    background: 'var(--gf-gold-metal)',
                    color: '#14110b',
                    borderColor: '#f7e3a1',
                  }}
                >
                  查閱 <span aria-hidden="true">▸</span>
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default React.memo(GuildTab);
