import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CHARACTER_DETAILS } from '../../data/characters';
import {
  EQUIP_RARITY_META,
  EQUIP_SLOT_META,
  EQUIPMENT_BY_ID,
  getEquipmentBySlot,
  type EquipSlot,
} from '../../data/equipment';
import {
  PARTY_ROSTER,
  PARTY_SIZE,
  ROSTER_BY_ID,
  computeCharacterStats,
  computePartySummary,
  equipItemForCharacter,
  findEquipmentOwner,
  getCharacterLoadout,
  loadPartyState,
  promoteToLeader,
  savePartyState,
  setActivePreset,
  setSlotCharacter,
  unequipSlotForCharacter,
  type PartyRosterEntry,
  type PartyState,
} from '../../src/lib/partySystem';

interface PartyTabProps {
  theme: 'light' | 'dark';
}

const EQUIP_SLOTS: readonly EquipSlot[] = ['weapon', 'relic', 'tome'];

const AvatarBadge: React.FC<{ entry: PartyRosterEntry; size?: 'lg' | 'md'; isLeader?: boolean }> = ({
  entry,
  size = 'md',
  isLeader = false,
}) => {
  const dim = size === 'lg' ? 'w-14 h-14' : 'w-11 h-11';
  return (
    <div
      className={`${dim} rounded-xl overflow-hidden shrink-0 relative border flex items-center justify-center`}
      style={{
        borderColor: isLeader ? 'rgba(212, 175, 55, 0.85)' : 'var(--panel-border)',
        backgroundColor: '#13211c',
        boxShadow: isLeader ? '0 0 14px rgba(212, 175, 55, 0.30)' : undefined,
      }}
    >
      {entry.bg && (
        <img
          src={entry.bg}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover opacity-55"
          style={entry.bgPos ? { objectPosition: entry.bgPos } : undefined}
        />
      )}
      {entry.avatar ? (
        <img
          src={entry.avatar}
          alt={entry.name}
          draggable={false}
          className="relative z-10 w-full h-full object-cover object-top scale-[1.22]"
        />
      ) : (
        <span
          className="relative z-10 text-base font-black text-[#f0d484] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
          style={{ fontFamily: "'LXGW WenKai Mono TC', serif" }}
        >
          {entry.name.slice(0, 1)}
        </span>
      )}
    </div>
  );
};

/**
 * 廟堂頁：五人隊伍編成（1 主將／隊長 ＋ 4 副將／隊員）與三槽裝備配置（兵刃・佩飾・典籍）。
 */
const PartyTab: React.FC<PartyTabProps> = ({ theme }) => {
  const [partyState, setPartyState] = useState<PartyState>(() => loadPartyState());
  const [pickingSlot, setPickingSlot] = useState<number | null>(null);
  const [equippingTarget, setEquippingTarget] = useState<{ charId: number; slot: EquipSlot } | null>(null);

  const isDark = theme === 'dark';

  const commitState = (updater: (prev: PartyState) => PartyState) => {
    setPartyState((prev) => {
      const next = updater(prev);
      savePartyState(next);
      return next;
    });
  };

  useEffect(() => {
    if (pickingSlot === null && equippingTarget === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickingSlot(null);
        setEquippingTarget(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pickingSlot, equippingTarget]);

  const activePreset = partyState.presets[partyState.activePreset] ?? partyState.presets[0];
  const summary = useMemo(
    () => computePartySummary(activePreset.slots, partyState.equipmentByChar),
    [activePreset.slots, partyState.equipmentByChar]
  );

  const leaderId = activePreset.slots[0];
  const leaderEntry = leaderId != null ? ROSTER_BY_ID[leaderId] : null;
  const leaderLoadout = leaderId != null ? getCharacterLoadout(partyState, leaderId) : null;
  const leaderStats = leaderId != null && leaderLoadout ? computeCharacterStats(leaderId, leaderLoadout) : null;

  const portalHost = typeof document !== 'undefined' ? (document.getElementById('root') ?? document.body) : null;

  const renderEquipButton = (charId: number, slot: EquipSlot, compact = false) => {
    const loadout = getCharacterLoadout(partyState, charId);
    const itemId = loadout[slot];
    const item = itemId ? EQUIPMENT_BY_ID[itemId] : null;
    const meta = EQUIP_SLOT_META[slot];
    const rarity = item ? EQUIP_RARITY_META[item.rarity] : null;

    return (
      <button
        key={slot}
        type="button"
        data-testid={`equip-slot-${charId}-${slot}`}
        onClick={() => setEquippingTarget({ charId, slot })}
        className={`flex-1 min-w-0 rounded-xl border text-left transition-all active:scale-95 ${
          compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
        }`}
        style={{
          backgroundColor: item
            ? (isDark ? rarity!.bgDark : rarity!.bgLight)
            : (isDark ? 'rgba(14, 24, 20, 0.72)' : 'rgba(42, 34, 20, 0.04)'),
          borderColor: item ? `${rarity!.color}66` : 'var(--panel-border)',
        }}
      >
        <div className="flex items-center justify-between gap-1">
          <span
            className="text-[9px] font-bold tracking-wider opacity-70"
            style={{ color: 'var(--text-sub)' }}
          >
            {meta.label}
          </span>
          {item && (
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: rarity!.color }}
              aria-hidden="true"
            />
          )}
        </div>
        <div
          className={`truncate font-bold mt-0.5 ${compact ? 'text-[11px]' : 'text-[12px]'}`}
          style={{ color: item ? 'var(--text-main)' : 'var(--text-sub)', opacity: item ? 1 : 0.55 }}
        >
          {item ? item.name : '＋ 配裝'}
        </div>
      </button>
    );
  };

  return (
    <div
      className="flex-1 flex flex-col p-4 pb-6 tab-slide-active overflow-y-auto custom-scrollbar"
      style={{ backgroundColor: 'transparent' }}
      data-testid="party-tab"
    >
      {/* 標題與三組陣容切換 */}
      <div className="flex items-center justify-between mb-3.5 px-1">
        <div className="flex items-center gap-2.5">
          <div className="w-1 h-4 bg-[var(--gold-accent)]" />
          <span className="text-[12px] font-black tracking-[5px]" style={{ color: 'var(--text-main)' }}>
            廟堂點將・五人戰陣
          </span>
        </div>
        <span className="text-[10px] font-bold opacity-50 tabular-nums" style={{ color: 'var(--text-sub)' }}>
          {summary.memberCount}/{PARTY_SIZE} 人
        </span>
      </div>

      {/* 三組預設陣容切換列 */}
      <div className="grid grid-cols-3 gap-2 mb-3.5" role="tablist" aria-label="切換預設陣容">
        {partyState.presets.map((preset, idx) => {
          const active = idx === partyState.activePreset;
          return (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => commitState((prev) => setActivePreset(prev, idx))}
              className="py-1.5 rounded-xl border text-[12px] font-bold tracking-[2px] transition-all active:scale-95"
              style={{
                backgroundColor: active
                  ? 'var(--gold-accent)'
                  : 'var(--panel-bg)',
                borderColor: active ? 'var(--gold-accent)' : 'var(--panel-border)',
                color: active ? '#0e1513' : 'var(--text-main)',
              }}
            >
              {preset.name}
            </button>
          );
        })}
      </div>

      {/* 隊伍總戰力與主將技共鳴橫幅 */}
      <div
        className="rounded-2xl border p-3.5 mb-4"
        style={{
          backgroundColor: 'var(--panel-bg)',
          borderColor: 'var(--panel-border)',
          boxShadow: isDark ? '0 8px 22px rgba(0,0,0,0.34)' : '0 4px 14px rgba(42,34,20,0.06)',
        }}
      >
        <div className="grid grid-cols-3 gap-2 text-center pb-2.5 border-b" style={{ borderColor: 'var(--panel-border)' }}>
          <div>
            <div className="text-[10px] tracking-widest opacity-65" style={{ color: 'var(--text-sub)' }}>總氣血</div>
            <div className="text-[15px] font-black tabular-nums mt-0.5 text-[#22c55e]">{summary.totalHp}</div>
          </div>
          <div className="border-x" style={{ borderColor: 'var(--panel-border)' }}>
            <div className="text-[10px] tracking-widest opacity-65" style={{ color: 'var(--text-sub)' }}>總文鋒</div>
            <div className="text-[15px] font-black tabular-nums mt-0.5" style={{ color: 'var(--gold-accent)' }}>{summary.totalAtk}</div>
          </div>
          <div>
            <div className="text-[10px] tracking-widest opacity-65" style={{ color: 'var(--text-sub)' }}>上陣聖賢</div>
            <div className="text-[15px] font-black tabular-nums mt-0.5" style={{ color: 'var(--text-main)' }}>
              {summary.memberCount} / {PARTY_SIZE}
            </div>
          </div>
        </div>

        <div className="pt-2.5 text-left">
          {summary.leaderSkill ? (
            <>
              <div className="flex items-center gap-1.5 mb-1">
                <span
                  className="text-[9px] px-1.5 py-0.5 rounded font-black tracking-wider"
                  style={{ backgroundColor: 'var(--gold-accent)', color: '#0e1513' }}
                >
                  主將技
                </span>
                <span className="text-[12px] font-black tracking-wider" style={{ color: 'var(--gold-accent)' }}>
                  {summary.leaderSkill.name}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed opacity-85" style={{ color: 'var(--text-main)' }}>
                {summary.leaderSkill.desc.replace(/^【隊長技】/, '')}
              </p>
              {summary.synergyNote && (
                <p className="text-[10px] mt-1 font-bold tracking-wide" style={{ color: isDark ? '#7be0a7' : '#256c4c' }}>
                  ✦ {summary.synergyNote}
                </p>
              )}
            </>
          ) : (
            <p className="text-[11px] opacity-65 text-center py-1" style={{ color: 'var(--text-sub)' }}>
              尚未指派主將，請點選下方主將位佈陣以啟動隊長技。
            </p>
          )}
        </div>
      </div>

      {/* Slot 0：主將（隊長）位 */}
      <div className="mb-3">
        <div className="flex items-center justify-between px-1 mb-1.5">
          <span className="text-[11px] font-black tracking-[3px]" style={{ color: 'var(--gold-accent)' }}>
            壹・主將（隊長）
          </span>
          <span className="text-[10px] opacity-60" style={{ color: 'var(--text-sub)' }}>發動隊長技</span>
        </div>

        <div
          data-testid="party-slot-0"
          className="rounded-2xl border p-3.5"
          style={{
            backgroundColor: 'var(--panel-bg)',
            borderColor: 'rgba(212, 175, 55, 0.55)',
            boxShadow: isDark
              ? '0 10px 26px rgba(0, 0, 0, 0.42), inset 0 0 0 1px rgba(212, 175, 55, 0.14)'
              : '0 6px 18px rgba(42, 34, 20, 0.08), inset 0 0 0 1px rgba(212, 175, 55, 0.18)',
          }}
        >
          {leaderEntry && leaderStats ? (
            <>
              <div className="flex items-center gap-3 mb-3">
                <AvatarBadge entry={leaderEntry} size="lg" isLeader />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[15px] font-black tracking-[2px]" style={{ color: 'var(--text-main)' }}>
                      {leaderEntry.name}
                    </span>
                    {leaderEntry.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[9px] px-1.5 py-0.5 rounded border font-bold"
                        style={{ borderColor: 'var(--panel-border)', color: 'var(--gold-accent)' }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  <div className="text-[10px] opacity-65 truncate mt-0.5" style={{ color: 'var(--text-sub)' }}>
                    {leaderEntry.chapter}
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-[11px] font-bold tabular-nums">
                    <span style={{ color: 'var(--text-main)' }}>
                      氣血 {leaderStats.totalHp}
                      {leaderStats.bonusHp > 0 && (
                        <span className="text-[#22c55e] ml-1">(+{leaderStats.bonusHp})</span>
                      )}
                    </span>
                    <span style={{ color: 'var(--gold-accent)' }}>
                      文鋒 {leaderStats.totalAtk}
                      {leaderStats.bonusAtk > 0 && (
                        <span className="text-[#22c55e] ml-1">(+{leaderStats.bonusAtk})</span>
                      )}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPickingSlot(0)}
                  className="shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-bold tracking-wider active:scale-95"
                  style={{ borderColor: 'var(--gold-accent)', color: 'var(--gold-accent)' }}
                >
                  更換
                </button>
              </div>

              <div className="flex gap-1.5">
                {EQUIP_SLOTS.map((slot) => renderEquipButton(leaderEntry.id, slot, false))}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setPickingSlot(0)}
              className="w-full py-5 rounded-xl border border-dashed text-[13px] font-bold tracking-[3px] active:scale-[0.98]"
              style={{ borderColor: 'var(--gold-accent)', color: 'var(--gold-accent)' }}
            >
              ＋ 冊封主將入陣
            </button>
          )}
        </div>
      </div>

      {/* Slots 1–4：四位副將（隊員） */}
      <div className="flex items-center justify-between px-1 mb-1.5 mt-1">
        <span className="text-[11px] font-black tracking-[3px]" style={{ color: 'var(--text-main)' }}>
          貳～伍・副將（隊員）
        </span>
        <span className="text-[10px] opacity-60" style={{ color: 'var(--text-sub)' }}>點擊裝備槽可配裝</span>
      </div>

      <div className="space-y-2.5">
        {([1, 2, 3, 4] as const).map((slotIdx) => {
          const cid = activePreset.slots[slotIdx];
          const entry = cid != null ? ROSTER_BY_ID[cid] : null;
          const loadout = cid != null ? getCharacterLoadout(partyState, cid) : null;
          const stats = cid != null && loadout ? computeCharacterStats(cid, loadout) : null;
          const slotLabel = ['壹', '貳', '參', '肆', '伍'][slotIdx];

          return (
            <div
              key={slotIdx}
              data-testid={`party-slot-${slotIdx}`}
              className="rounded-2xl border p-3"
              style={{ backgroundColor: 'var(--panel-bg)', borderColor: 'var(--panel-border)' }}
            >
              {entry && stats ? (
                <>
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <AvatarBadge entry={entry} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black opacity-55" style={{ color: 'var(--gold-accent)' }}>
                          {slotLabel}
                        </span>
                        <span className="text-[14px] font-black tracking-[1.5px] truncate" style={{ color: 'var(--text-main)' }}>
                          {entry.name}
                        </span>
                        {entry.tags.slice(0, 2).map((t) => (
                          <span
                            key={t}
                            className="text-[9px] px-1 py-0.2 rounded border opacity-75"
                            style={{ borderColor: 'var(--panel-border)', color: 'var(--text-sub)' }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center gap-2.5 mt-0.5 text-[10px] font-bold tabular-nums opacity-85">
                        <span style={{ color: 'var(--text-main)' }}>
                          氣血 {stats.totalHp}
                          {stats.bonusHp > 0 && <span className="text-[#22c55e] ml-0.5">+{stats.bonusHp}</span>}
                        </span>
                        <span style={{ color: 'var(--gold-accent)' }}>
                          文鋒 {stats.totalAtk}
                          {stats.bonusAtk > 0 && <span className="text-[#22c55e] ml-0.5">+{stats.bonusAtk}</span>}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => commitState((prev) => promoteToLeader(prev, slotIdx))}
                        className="px-2 py-1 rounded-lg border text-[10px] font-bold active:scale-95"
                        style={{ borderColor: 'rgba(212,175,55,0.45)', color: 'var(--gold-accent)' }}
                        title="設為主將"
                      >
                        為主將
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickingSlot(slotIdx)}
                        className="px-2 py-1 rounded-lg border text-[10px] font-bold active:scale-95"
                        style={{ borderColor: 'var(--panel-border)', color: 'var(--text-main)' }}
                      >
                        換將
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {EQUIP_SLOTS.map((slot) => renderEquipButton(entry.id, slot, true))}
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setPickingSlot(slotIdx)}
                  className="w-full py-3 rounded-xl border border-dashed flex items-center justify-center gap-2 text-[12px] font-bold tracking-[2px] active:scale-[0.98]"
                  style={{ borderColor: 'var(--panel-border)', color: 'var(--text-sub)' }}
                >
                  <span style={{ color: 'var(--gold-accent)' }}>{slotLabel}位</span>
                  <span>＋ 點將入陣</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* 點將錄彈窗（選擇／互換／卸下角色） */}
      {pickingSlot !== null && portalHost && createPortal(
        <div
          className="absolute inset-0 z-[100020] flex items-center justify-center px-4 py-6 bg-black/75 backdrop-blur-md animate-simpleFadeIn"
          onClick={(e) => { if (e.target === e.currentTarget) setPickingSlot(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="點將入陣"
            className="relative w-full max-w-[356px] max-h-[82%] flex flex-col bg-[#111c18] rounded-[22px] border border-[#d4af37]/45 shadow-[0_24px_64px_rgba(0,0,0,0.9)] overflow-hidden text-[#ede6d6]"
          >
            <div className="px-5 pt-4 pb-3 border-b border-[#d4af37]/20 flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-black tracking-[3px] text-[#f0d484]">
                  {pickingSlot === 0 ? '冊封主將（隊長）' : `指派第 ${['壹', '貳', '參', '肆', '伍'][pickingSlot]} 位副將`}
                </h3>
                <p className="text-[10px] text-[#c7c0b0]/75 mt-0.5">選擇已入陣角色將自動互換位置</p>
              </div>
              <button
                type="button"
                onClick={() => setPickingSlot(null)}
                aria-label="關閉點將錄"
                className="w-8 h-8 rounded-full bg-[#1b2b25] border border-[#d4af37]/30 text-sm flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-2">
              {PARTY_ROSTER.map((entry) => {
                const detail = CHARACTER_DETAILS[entry.id];
                const curSlotIdx = activePreset.slots.indexOf(entry.id);
                const isHere = curSlotIdx === pickingSlot;
                const stats = computeCharacterStats(entry.id, getCharacterLoadout(partyState, entry.id));
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      commitState((prev) => setSlotCharacter(prev, pickingSlot, entry.id));
                      setPickingSlot(null);
                    }}
                    className={`w-full rounded-xl border p-3 text-left flex items-center gap-3 transition-all active:scale-[0.98] ${
                      isHere
                        ? 'bg-[#1f362d] border-[#d4af37]'
                        : 'bg-[#16241f]/95 border-[#d4af37]/22 hover:border-[#d4af37]/55'
                    }`}
                  >
                    <AvatarBadge entry={entry} size="md" isLeader={curSlotIdx === 0} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[14px] font-black tracking-wider text-[#f5efe0]">{entry.name}</span>
                        {isHere ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#d4af37] text-[#0e1513] font-black">本位</span>
                        ) : curSlotIdx >= 0 ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#243830] text-[#f0d484] border border-[#d4af37]/35">
                            {curSlotIdx === 0 ? '現任主將・互換' : `第${curSlotIdx + 1}位・互換`}
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#7be0a7] font-bold">可入陣</span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#c7c0b0]/80 mt-0.5">
                        氣血 {stats.totalHp} · 文鋒 {stats.totalAtk} · {entry.tags.join(' / ')}
                      </div>
                      {detail && (
                        <div className="text-[10px] text-[#f0d484]/85 truncate mt-0.5">
                          主將技：{detail.leaderSkill.name}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {activePreset.slots[pickingSlot] != null && (
              <div className="px-4 py-3 border-t border-[#d4af37]/20">
                <button
                  type="button"
                  onClick={() => {
                    commitState((prev) => setSlotCharacter(prev, pickingSlot, null));
                    setPickingSlot(null);
                  }}
                  className="w-full py-2 rounded-full border border-[#f87171]/45 bg-[#3b1c1c]/70 text-[#fca5a5] text-[12px] font-bold tracking-[2px] active:scale-[0.98]"
                >
                  卸下此位置角色
                </button>
              </div>
            )}
          </div>
        </div>,
        portalHost
      )}

      {/* 行囊配裝彈窗（為指定角色的指定槽位穿戴／移轉／卸下裝備） */}
      {equippingTarget !== null && portalHost && createPortal(
        (() => {
          const targetEntry = ROSTER_BY_ID[equippingTarget.charId];
          const slotMeta = EQUIP_SLOT_META[equippingTarget.slot];
          const currentItemId = getCharacterLoadout(partyState, equippingTarget.charId)[equippingTarget.slot];
          const candidates = getEquipmentBySlot(equippingTarget.slot);

          return (
            <div
              className="absolute inset-0 z-[100020] flex items-center justify-center px-4 py-6 bg-black/75 backdrop-blur-md animate-simpleFadeIn"
              onClick={(e) => { if (e.target === e.currentTarget) setEquippingTarget(null); }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="行囊配裝"
                className="relative w-full max-w-[356px] max-h-[82%] flex flex-col bg-[#111c18] rounded-[22px] border border-[#d4af37]/45 shadow-[0_24px_64px_rgba(0,0,0,0.9)] overflow-hidden text-[#ede6d6]"
              >
                <div className="px-5 pt-4 pb-3 border-b border-[#d4af37]/20 flex items-center justify-between">
                  <div>
                    <h3 className="text-[16px] font-black tracking-[2px] text-[#f0d484]">
                      {targetEntry?.name}・配置{slotMeta.label}
                    </h3>
                    <p className="text-[10px] text-[#c7c0b0]/75 mt-0.5">點選即裝備；他人佩戴中將自動移轉</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEquippingTarget(null)}
                    aria-label="關閉行囊"
                    className="w-8 h-8 rounded-full bg-[#1b2b25] border border-[#d4af37]/30 text-sm flex items-center justify-center"
                  >
                    ✕
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-2">
                  {candidates.map((item) => {
                    const rarity = EQUIP_RARITY_META[item.rarity];
                    const ownerId = findEquipmentOwner(partyState, item.id);
                    const isEquippedHere = ownerId === equippingTarget.charId;
                    const otherOwner = ownerId != null && !isEquippedHere ? ROSTER_BY_ID[ownerId] : null;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          commitState((prev) => equipItemForCharacter(prev, equippingTarget.charId, item.id));
                          setEquippingTarget(null);
                        }}
                        className={`w-full rounded-xl border p-3 text-left transition-all active:scale-[0.98] ${
                          isEquippedHere
                            ? 'bg-[#1f362d] border-[#d4af37]'
                            : 'bg-[#16241f]/95 border-[#d4af37]/22 hover:border-[#d4af37]/55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="text-[9px] px-1.5 py-0.5 rounded font-black shrink-0"
                              style={{ backgroundColor: rarity.bgDark, color: rarity.color, border: `1px solid ${rarity.color}55` }}
                            >
                              {rarity.label}
                            </span>
                            <span className="text-[14px] font-black text-[#f5efe0] truncate">{item.name}</span>
                          </div>
                          {isEquippedHere ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#d4af37] text-[#0e1513] font-black shrink-0">
                              佩戴中
                            </span>
                          ) : otherOwner ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#243830] text-[#f0d484] border border-[#d4af37]/35 shrink-0">
                              {otherOwner.name}佩戴・移轉
                            </span>
                          ) : (
                            <span className="text-[10px] text-[#7be0a7] font-bold shrink-0">裝備</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-[11px] font-bold tabular-nums">
                          {item.hpBonus > 0 && <span className="text-[#7be0a7]">氣血 +{item.hpBonus}</span>}
                          {item.atkBonus > 0 && <span className="text-[#f0d484]">文鋒 +{item.atkBonus}</span>}
                          <span className="text-[10px] text-[#c7c0b0]/65 ml-auto">{item.sourceChapter}</span>
                        </div>
                        <p className="text-[10px] text-[#c7c0b0]/75 mt-1 leading-relaxed">{item.flavor}</p>
                      </button>
                    );
                  })}
                </div>

                {currentItemId && (
                  <div className="px-4 py-3 border-t border-[#d4af37]/20">
                    <button
                      type="button"
                      onClick={() => {
                        commitState((prev) => unequipSlotForCharacter(prev, equippingTarget.charId, equippingTarget.slot));
                        setEquippingTarget(null);
                      }}
                      className="w-full py-2 rounded-full border border-[#f87171]/45 bg-[#3b1c1c]/70 text-[#fca5a5] text-[12px] font-bold tracking-[2px] active:scale-[0.98]"
                    >
                      卸下當前{slotMeta.label}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })(),
        portalHost
      )}
    </div>
  );
};

export default React.memo(PartyTab);
