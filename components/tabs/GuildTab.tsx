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
import { GuofengButton, GuofengCard, GuofengModalShell, GuofengSectionHeader } from '../ui/GuofengUI';
import { anchorStyle } from '../home/heroUtils';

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

const PlayerProfileModal: React.FC<{
  member: GuildMemberRecord;
  onClose: () => void;
}> = ({ member, onClose }) => (
  <GuofengModalShell
    title="玩家資料卡"
    subtitle={`${member.district}・${member.schoolName}`}
    onClose={onClose}
    ariaLabel={`${member.displayName} 個人資料卡`}
    footer={
      <GuofengButton variant="confirm" size="sm" onClick={onClose}>
        關閉
      </GuofengButton>
    }
  >
    <div className="space-y-3" data-testid="player-profile-modal">
      <GuofengCard variant="inset" className="p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="w-6 h-6 rounded-full text-[11px] font-mono font-black flex items-center justify-center shrink-0 border"
                style={{
                  borderColor: member.rank <= 3 ? '#f0d484' : 'var(--gf-card-border)',
                  color: member.rank <= 3 ? 'var(--gf-gold-bright)' : 'var(--text-sub)',
                }}
              >
                {member.rank}
              </span>
              <span className="text-[16px] font-black truncate" style={{ color: 'var(--text-main)' }}>
                {member.displayName}
              </span>
              <span className="text-[11px] font-mono opacity-75" style={{ color: 'var(--text-sub)' }}>
                Lv.{member.level}
              </span>
            </div>
            <div className="text-[11px] opacity-75 mt-1 truncate" style={{ color: 'var(--text-sub)' }}>
              {member.district}・{member.schoolName}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[9.5px] opacity-65" style={{ color: 'var(--text-sub)' }}>個人總分</div>
            <div className="text-[16px] font-mono font-black" style={{ color: 'var(--gf-gold-bright)' }}>
              {member.score.toLocaleString()}
            </div>
          </div>
        </div>
      </GuofengCard>

      <div>
        <div className="text-[11.5px] font-black tracking-[0.18em] mb-2 px-0.5" style={{ color: 'var(--gf-gold-bright)' }}>
          常用隊伍
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {member.favoriteParty.map((cid, idx) => {
            const entry = ROSTER_BY_ID[cid];
            if (!entry) return null;
            const isLeader = idx === 0;
            return (
              <div
                key={`${cid}-${idx}`}
                className="flex flex-col items-center gap-1"
              >
                <div
                  className={`relative w-full aspect-square rounded-xl overflow-hidden border flex items-center justify-center ${
                    isLeader ? 'border-[#f0d484]' : 'border-[#d4af37]/45'
                  }`}
                  style={{
                    backgroundColor: '#12211c',
                    boxShadow: isLeader ? '0 0 10px rgba(212, 175, 55, 0.35)' : undefined,
                  }}
                >
                  {entry.bg && (
                    <img
                      src={entry.bg}
                      alt=""
                      draggable={false}
                      className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
                      style={entry.bgPos ? { objectPosition: entry.bgPos } : undefined}
                    />
                  )}
                  {entry.avatar ? (
                    <img
                      src={entry.avatar}
                      alt={entry.name}
                      draggable={false}
                      style={anchorStyle(entry.avatar, {
                        faceH: 0.44,
                        eyeY: 0.48,
                        faceX: 0,
                      })}
                      className="z-10 pointer-events-none"
                    />
                  ) : (
                    <span className="relative z-10 text-[18px] font-black text-[#f5e3ad]">
                      {entry.name.slice(0, 1)}
                    </span>
                  )}
                  {isLeader && (
                    <span className="absolute top-0.5 left-0.5 z-20 px-1 rounded bg-[#d4af37] text-[#141008] text-[7.5px] font-black leading-tight">
                      隊
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-black truncate w-full text-center" style={{ color: 'var(--text-main)' }}>
                  {entry.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  </GuofengModalShell>
);

const MemberRow: React.FC<{
  member: GuildMemberRecord;
  showSchool?: boolean;
  onSelect: (m: GuildMemberRecord) => void;
}> = ({ member, showSchool = false, onSelect }) => (
  <button
    type="button"
    data-testid={`miaotang-member-${member.id}`}
    onClick={() => onSelect(member)}
    className="gf-card w-full text-left flex items-center justify-between gap-2 px-3 py-2.5 transition-transform active:scale-[0.985]"
    style={{
      borderColor: member.rank <= 3 ? 'rgba(212, 175, 55, 0.62)' : undefined,
    }}
  >
    <div className="flex items-center gap-2.5 min-w-0">
      <span
        className="w-6 h-6 rounded-full text-[10.5px] font-mono font-black flex items-center justify-center shrink-0 border"
        style={{
          borderColor: member.rank <= 3 ? '#f0d484' : 'var(--gf-card-border)',
          color: member.rank <= 3 ? 'var(--gf-gold-bright)' : 'var(--text-sub)',
          backgroundColor: member.rank === 1 ? 'rgba(212, 175, 55, 0.20)' : 'transparent',
        }}
      >
        {member.rank}
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[13px] font-black truncate" style={{ color: 'var(--text-main)' }}>
            {member.displayName}
          </span>
          <span className="text-[10px] font-mono opacity-65" style={{ color: 'var(--text-sub)' }}>
            Lv.{member.level}
          </span>
        </div>
        {showSchool && (
          <div className="text-[10px] opacity-75 truncate" style={{ color: 'var(--text-sub)' }}>
            {member.district}・{member.schoolName}
          </div>
        )}
      </div>
    </div>

    <div className="shrink-0 flex items-center gap-2">
      <div className="text-right">
        <div className="text-[12.5px] font-mono font-black" style={{ color: 'var(--gf-gold-bright)' }}>
          {member.score.toLocaleString()} 分
        </div>
        <div className="text-[9px] opacity-60" style={{ color: 'var(--text-sub)' }}>
          檢視資料 ›
        </div>
      </div>
    </div>
  </button>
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
  const [inspectedMember, setInspectedMember] = useState<GuildMemberRecord | null>(null);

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
        <div className="mb-3 flex items-center justify-start gap-2 shrink-0">
          <GuofengButton variant="back" data-testid="miaotang-back-hub" onClick={() => setView({ kind: 'hub' })}>
            返回
          </GuofengButton>
        </div>

        <GuofengSectionHeader title="全服金榜" tag="全港玩家" className="mb-2.5 shrink-0" />
        <div className="space-y-2 pb-2" data-testid="miaotang-global-list">
          {globalPlayers.map((m) => (
            <MemberRow key={m.id} member={m} showSchool onSelect={setInspectedMember} />
          ))}
        </div>
        {inspectedMember && (
          <PlayerProfileModal member={inspectedMember} onClose={() => setInspectedMember(null)} />
        )}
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
        <div className="mb-3 flex items-center justify-start gap-2 shrink-0">
          <GuofengButton variant="back" data-testid="miaotang-back-hub" onClick={() => setView({ kind: 'hub' })}>
            返回
          </GuofengButton>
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
        <div className="mb-3 flex items-center justify-start gap-2 shrink-0">
          <GuofengButton
            variant="back"
            data-testid="guild-back-to-list"
            onClick={() => setView({ kind: view.returnTo })}
          >
            {view.returnTo === 'district' ? '返回' : '返回'}
          </GuofengButton>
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
            <MemberRow key={m.id} member={m} onSelect={setInspectedMember} />
          ))}
        </div>
        {inspectedMember && (
          <PlayerProfileModal member={inspectedMember} onClose={() => setInspectedMember(null)} />
        )}
      </div>
    );
  }

  // ── 廟堂主視圖：三大極簡金榜卡片（全服／全區／全校；移除冗餘標籤與說明文字，留白予畫作） ──
  const MODES_BASE = `${import.meta.env.BASE_URL}resources/ui/modes`;
  interface MiaotangCardMeta {
    id: 'global' | 'district' | 'school';
    title: string;
    artWebp: string;
    artPng: string;
    artNightWebp?: string;
    artNightPng?: string;
    objectPosition?: string;
    onClick: () => void;
  }
  const cards: MiaotangCardMeta[] = [
    {
      id: 'global',
      title: '全服',
      artWebp: `${MODES_BASE}/rank-global.webp`,
      artPng: `${MODES_BASE}/rank-global.png`,
      artNightWebp: `${MODES_BASE}/rank-global-night.webp`,
      artNightPng: `${MODES_BASE}/rank-global-night.png`,
      objectPosition: '50% 48%',
      onClick: () => setView({ kind: 'global' }),
    },
    {
      id: 'district',
      title: '全區',
      artWebp: `${MODES_BASE}/rank-district.webp`,
      artPng: `${MODES_BASE}/rank-district.png`,
      artNightWebp: `${MODES_BASE}/rank-district-night.webp`,
      artNightPng: `${MODES_BASE}/rank-district-night.png`,
      objectPosition: '50% 48%',
      onClick: () => setView({ kind: 'district' }),
    },
    {
      id: 'school',
      title: '全校',
      artWebp: `${MODES_BASE}/rank-school.webp`,
      artPng: `${MODES_BASE}/rank-school.png`,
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
        className="mb-3 shrink-0"
      />

      <div className="flex-1 flex flex-col gap-3.5 justify-start">
        {cards.map((card) => {
          const hasNightArt = Boolean(card.artNightWebp && card.artNightPng);
          const useNightArt = theme === 'dark' && hasNightArt;
          const activeWebp = useNightArt ? card.artNightWebp! : card.artWebp;
          const activePng = useNightArt ? card.artNightPng! : card.artPng;
          return (
          <button
            key={card.id}
            type="button"
            data-testid={`miaotang-card-${card.id}`}
            onClick={card.onClick}
            className="gf-card gf-card--banner group relative w-full min-h-[148px] flex-1 max-h-[180px] text-left transition-transform active:scale-[0.985]"
          >
            <picture
              key={`${card.id}-${useNightArt ? 'night' : 'day'}`}
              className="absolute inset-0 block w-full h-full pointer-events-none"
            >
              <source srcSet={activeWebp} type="image/webp" />
              <img
                src={activePng}
                alt=""
                draggable={false}
                style={card.objectPosition ? { objectPosition: card.objectPosition } : undefined}
                className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
                  theme === 'dark' && !hasNightArt ? 'brightness-[0.68] contrast-[1.08] saturate-[0.90]' : ''
                }`}
              />
            </picture>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  theme === 'dark'
                    ? 'linear-gradient(90deg, rgba(6,15,12,0.72) 0%, rgba(6,15,12,0.26) 44%, rgba(6,15,12,0.06) 100%)'
                    : 'linear-gradient(90deg, rgba(250,247,239,0.70) 0%, rgba(250,247,239,0.22) 38%, transparent 60%)',
              }}
              aria-hidden="true"
            />

            <div className="relative z-[3] h-full p-4 flex flex-col justify-start">
              <h2
                className="text-[26px] leading-none font-black tracking-[0.18em]"
                style={{
                  fontFamily: 'var(--font-display)',
                  color: theme === 'dark' ? '#fbf2d8' : '#1b2620',
                  textShadow:
                    theme === 'dark'
                      ? '0 2px 10px rgba(0, 0, 0, 0.88)'
                      : '0 1px 10px rgba(252, 249, 240, 0.95)',
                }}
              >
                {card.title}
              </h2>
            </div>
          </button>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(GuildTab);
