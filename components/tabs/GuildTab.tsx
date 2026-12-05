import React, { useEffect, useMemo, useState } from 'react';
import { subscribeToRanking, watchAuthState, type UserData } from '../../src/lib/firebase';
import { ROSTER_BY_ID } from '../../src/lib/partySystem';
import {
  buildSchoolGuilds,
  type GuildMemberRecord,
  type SchoolGuildSummary,
} from '../../src/lib/schoolGuild';
import { GuofengButton, GuofengCard, GuofengSectionHeader } from '../ui/GuofengUI';
import { CoopBossPreviewModal, GuildWarPreviewModal } from '../modals/GuildModeModals';

interface GuildTabProps {
  theme: 'light' | 'dark';
  ownSchoolName: string;
  ownSchoolDomain: string;
}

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

const MemberRow: React.FC<{ member: GuildMemberRecord }> = ({ member }) => (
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
        <div className="text-[10px] font-mono font-bold" style={{ color: 'var(--gf-gold-bright)' }}>
          {member.score.toLocaleString()} 分
        </div>
      </div>
    </div>

    <div className="shrink-0 flex flex-col items-end gap-0.5">
      <span className="text-[8.5px] opacity-60" style={{ color: 'var(--text-sub)' }}>示範隊伍</span>
      <MiniPartyRow party={member.favoriteParty} />
    </div>
  </div>
);

/**
 * 廟堂頁（學校公會總部）：
 * - 以學校為單位呈現本校與友校總積分排名
 * - 本校可查閱前 50 名校內玩家名稱與常用五人隊伍
 * - 其他學校可查閱前 3 名代表玩家名稱與常用五人隊伍
 * - 內建「共鬥・公會首領戰」與「週末公會戰・七校據點戰」預覽入口
 */
const GuildTab: React.FC<GuildTabProps> = ({ theme, ownSchoolName, ownSchoolDomain }) => {
  const [liveUsers, setLiveUsers] = useState<(UserData & { id: string })[]>([]);
  const [isGuest, setIsGuest] = useState(false);
  const [inspectSchoolId, setInspectSchoolId] = useState<string | null>(null);
  const [modeModal, setModeModal] = useState<'coop-boss' | 'guild-war' | null>(null);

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

  const inspectedGuild: SchoolGuildSummary | null = useMemo(
    () => (inspectSchoolId ? schools.find((s) => s.id === inspectSchoolId) ?? null : null),
    [inspectSchoolId, schools],
  );

  // ── 檢視單一學校名單子頁（本校前 50 名／他校前 3 名） ──
  if (inspectedGuild) {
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
            onClick={() => setInspectSchoolId(null)}
          >
            返回廟堂
          </GuofengButton>
          <span
            className="text-[10.5px] font-black px-2.5 py-1 rounded-full border"
            style={{
              borderColor: 'var(--gf-card-border)',
              color: 'var(--gf-gold-bright)',
              backgroundColor: 'var(--gf-back-bg)',
            }}
          >
            {inspectedGuild.isOwnSchool ? '本校前 50 名' : '友校前 3 名'}
          </span>
        </div>

        <GuofengCard variant="elevated" className="p-3.5 mb-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[16px] font-black tracking-[0.12em] truncate" style={{ color: 'var(--text-main)' }}>
                  {inspectedGuild.schoolName}
                </span>
                {inspectedGuild.isOwnSchool && (
                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-400/50 text-emerald-300 font-bold shrink-0">
                    本校
                  </span>
                )}
              </div>
              <div className="text-[11px] opacity-75 mt-0.5" style={{ color: 'var(--text-sub)' }}>
                本戰區排位第 {inspectedGuild.rank} 名（示範）・校內修煉 {inspectedGuild.memberCount} 人
              </div>
              <div className="text-[9.5px] opacity-70 mt-1" style={{ color: theme === 'dark' ? '#f0d484' : '#9a7218' }}>
                ※ 預覽階段含示範名單與示範隊伍，正式公會開放後將全面改接實時校內榜。
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[9.5px] opacity-65" style={{ color: 'var(--text-sub)' }}>學校總分</div>
              <div className="text-[16px] font-mono font-black" style={{ color: 'var(--gf-gold-bright)' }}>
                {inspectedGuild.totalScore.toLocaleString()}
              </div>
            </div>
          </div>
        </GuofengCard>

        <div className="space-y-2 pb-2" data-testid="guild-member-list">
          {inspectedGuild.visibleMembers.map((m) => (
            <MemberRow key={m.id} member={m} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex-1 flex flex-col px-4 pt-2 pb-4 overflow-y-auto custom-scrollbar tab-slide-active"
      data-testid="guild-tab"
      style={{ backgroundColor: 'transparent' }}
    >
      <GuofengSectionHeader
        title="廟堂・校際公會"
        tag="以校為盟"
        className="mb-3 shrink-0"
      />

      {/* ── 本校公會主卡 ── */}
      {ownGuild && (
        <GuofengCard variant="elevated" className="p-4 mb-3.5 shrink-0" data-testid="guild-own-card">
          <div className="flex items-start justify-between gap-2 mb-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/65 border border-emerald-400/50 text-emerald-300 font-black">
                  所屬學府
                </span>
                <span className="text-[10.5px] font-bold" style={{ color: 'var(--gf-gold-bright)' }}>
                  第 {ownGuild.rank} 名
                </span>
              </div>
              <h3 className="mt-1.5 text-[17px] font-black tracking-[0.14em] truncate" style={{ color: 'var(--text-main)' }}>
                {ownGuild.schoolName}
              </h3>
              <p className="text-[10.5px] opacity-75 mt-0.5" style={{ color: 'var(--text-sub)' }}>
                在冊同窗 {ownGuild.memberCount} 人・可查閱本校前 {ownGuild.visibleCap} 名常用隊伍
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[9.5px] opacity-70" style={{ color: 'var(--text-sub)' }}>公會總分</div>
              <div className="text-[18px] font-mono font-black" style={{ color: 'var(--gf-gold-bright)' }}>
                {ownGuild.totalScore.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <GuofengButton
              variant="confirm"
              size="sm"
              data-testid="guild-view-own-top50"
              onClick={() => setInspectSchoolId(ownGuild.id)}
              className="flex-1"
            >
              查閱本校前 50 名
            </GuofengButton>
          </div>
        </GuofengCard>
      )}

      {/* ── 公會玩法入口（共鬥 Boss ＋ 週末公會戰） ── */}
      <div className="grid grid-cols-2 gap-2.5 mb-4 shrink-0">
        <button
          type="button"
          data-testid="guild-open-coop-boss"
          onClick={() => setModeModal('coop-boss')}
          className="gf-card p-3 text-left transition-transform active:scale-[0.98]"
        >
          <span className="gf-card-inner-frame" aria-hidden="true" />
          <div className="relative z-[3]">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[13px] font-black tracking-[0.14em]" style={{ color: 'var(--gf-gold-bright)' }}>
                共鬥首領
              </span>
              <span className="text-[8.5px] px-1.5 py-0.5 rounded-full border border-amber-400/40 text-amber-300/90 font-bold">
                暫未開放
              </span>
            </div>
            <p className="mt-1 text-[10px] opacity-75 leading-snug" style={{ color: 'var(--text-sub)' }}>
              全校共討強化 Boss・按輸出％分紅
            </p>
          </div>
        </button>

        <button
          type="button"
          data-testid="guild-open-guild-war"
          onClick={() => setModeModal('guild-war')}
          className="gf-card p-3 text-left transition-transform active:scale-[0.98]"
        >
          <span className="gf-card-inner-frame" aria-hidden="true" />
          <div className="relative z-[3]">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[13px] font-black tracking-[0.14em]" style={{ color: 'var(--gf-gold-bright)' }}>
                週末公會戰
              </span>
              <span className="text-[8.5px] px-1.5 py-0.5 rounded-full border border-sky-400/40 text-sky-300/90 font-bold">
                暫未開放
              </span>
            </div>
            <p className="mt-1 text-[10px] opacity-75 leading-snug" style={{ color: 'var(--text-sub)' }}>
              隨機七校兩日戰國城池據點攻防
            </p>
          </div>
        </button>
      </div>

      {/* ── 各校公會積分榜（本校可看前 50 名，他校可看前 3 名） ── */}
      <GuofengSectionHeader
        title="本戰區學府榜（示範）"
        tag={`共 ${schools.length} 校`}
        className="mb-2.5 shrink-0"
      />

      <div className="space-y-2 pb-2" data-testid="guild-school-list">
        {schools.map((school) => (
          <button
            key={school.id}
            type="button"
            data-testid={`guild-school-row-${school.id}`}
            onClick={() => setInspectSchoolId(school.id)}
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
                    {school.isOwnSchool && (
                      <span className="text-[8.5px] px-1.5 py-0.2 rounded bg-emerald-950/60 border border-emerald-400/50 text-emerald-300 font-bold shrink-0">
                        本校
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] opacity-70" style={{ color: 'var(--text-sub)' }}>
                    點擊查閱{school.isOwnSchool ? '本校前 50 名' : '前 3 名強豪'}與常用隊伍 ▸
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

      {modeModal === 'coop-boss' && (
        <CoopBossPreviewModal onClose={() => setModeModal(null)} />
      )}
      {modeModal === 'guild-war' && (
        <GuildWarPreviewModal onClose={() => setModeModal(null)} />
      )}
    </div>
  );
};

export default React.memo(GuildTab);
