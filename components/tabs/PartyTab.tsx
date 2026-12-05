import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CHARACTER_DETAILS } from '../../data/characters';
import {
  EQUIP_RARITY_META,
  EQUIP_SLOT_META,
  EQUIPMENT_BY_ID,
  getEquipmentBySlot,
  type EquipSlot,
} from '../../data/equipment';
import { watchAuthState } from '../../src/lib/firebase';
import {
  PARTY_SIZE,
  ROSTER_BY_ID,
  computeCharacterStats,
  computePartySummary,
  equipItemForCharacter,
  findEquipmentOwner,
  getCharacterLoadout,
  getOwnedPartyRoster,
  loadPartyState,
  resetActivePreset,
  savePartyState,
  setActivePreset,
  setSlotCharacter,
  swapPartySlots,
  unequipSlotForCharacter,
  type PartyRosterEntry,
  type PartyState,
} from '../../src/lib/partySystem';

interface PartyTabProps {
  theme: 'light' | 'dark';
}

const EQUIP_SLOTS: readonly EquipSlot[] = ['weapon', 'relic', 'tome'];

type DragSource =
  | { kind: 'slot'; slotIndex: number; charId: number }
  | { kind: 'roster'; charId: number };

interface DragSession {
  source: DragSource;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
}

const CharacterSquareTile: React.FC<{
  entry: PartyRosterEntry;
  isLeader?: boolean;
  equipCount?: number;
  compact?: boolean;
}> = ({ entry, isLeader = false, equipCount = 0, compact = false }) => {
  return (
    <div
      className={`relative w-full aspect-square rounded-xl overflow-hidden border flex items-center justify-center select-none ${
        isLeader ? 'border-[#f0d484]' : 'border-[#d4af37]/45'
      }`}
      style={{
        backgroundColor: '#12211c',
        boxShadow: isLeader
          ? '0 0 12px rgba(212, 175, 55, 0.35), inset 0 0 0 1px rgba(255, 240, 180, 0.25)'
          : 'inset 0 0 0 1px rgba(212, 175, 55, 0.14)',
      }}
    >
      {entry.bg && (
        <img
          src={entry.bg}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover opacity-60 pointer-events-none"
          style={entry.bgPos ? { objectPosition: entry.bgPos } : undefined}
        />
      )}
      {entry.avatar ? (
        <img
          src={entry.avatar}
          alt={entry.name}
          draggable={false}
          className="relative z-10 w-full h-full object-cover object-top scale-[1.22] pointer-events-none"
        />
      ) : (
        <div className="relative z-10 flex flex-col items-center justify-center pointer-events-none">
          <span
            className={`${compact ? 'text-[18px]' : 'text-[20px]'} font-black text-[#f5e3ad] leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]`}
            style={{ fontFamily: "'LXGW WenKai Mono TC', serif" }}
          >
            {entry.name.slice(0, 1)}
          </span>
        </div>
      )}

      {/* 左上標籤小印 */}
      {entry.tags[0] && (
        <span
          className="absolute top-0.5 left-0.5 z-20 px-1 py-0.2 rounded text-[8px] font-black leading-tight pointer-events-none"
          style={{
            backgroundColor: 'rgba(11, 22, 18, 0.84)',
            color: '#f0d484',
            border: '1px solid rgba(212, 175, 55, 0.4)',
          }}
        >
          {entry.tags[0]}
        </span>
      )}

      {/* 右下裝備數角標（呼應 P&D +297 黃字強化角標） */}
      {equipCount > 0 && (
        <span
          className="absolute bottom-0.5 right-0.5 z-20 px-1 rounded text-[9px] font-black leading-tight pointer-events-none"
          style={{
            backgroundColor: 'rgba(11, 22, 18, 0.86)',
            color: '#fde047',
            textShadow: '0 1px 2px #000',
          }}
        >
          +{equipCount}裝
        </span>
      )}
    </div>
  );
};

/**
 * 廟堂頁（參考 Puzzle & Dragons 隊伍編成佈局）：
 * - 上方固定一列五格（左：主將／隊長 1 格 ＋ 右：副將／隊員 4 格）
 * - 點擊任一格立即於下方展開「擁有角色箱（全名士武庫）」＋「配裝頁籤」
 * - 支援指標自由拖放（五格之間拖放互換、由下方角色箱直接拖入任一上方格）
 * - 遊客模式默認開通全部 17 位聖賢自由編隊
 */
const PartyTab: React.FC<PartyTabProps> = ({ theme }) => {
  const [partyState, setPartyState] = useState<PartyState>(() => loadPartyState());
  const [isGuest, setIsGuest] = useState(false);
  /** null＝顯示 P&D 隊伍總覽面板；0..4＝展開下方角色箱／配裝供該格選換 */
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [lowerMode, setLowerMode] = useState<'roster' | 'equip'>('roster');
  const [activeEquipSlot, setActiveEquipSlot] = useState<EquipSlot>('weapon');
  const [drag, setDrag] = useState<DragSession | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);

  const dragRef = useRef<DragSession | null>(null);
  const hoverSlotRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);

  const isDark = theme === 'dark';

  useEffect(() => watchAuthState((s) => {
    setIsGuest(s.status === 'guest' || s.isGuest === true);
  }), []);

  const ownedRoster = useMemo(() => getOwnedPartyRoster(isGuest), [isGuest]);

  const commitState = (updater: (prev: PartyState) => PartyState) => {
    setPartyState((prev) => {
      const next = updater(prev);
      savePartyState(next);
      return next;
    });
  };

  const activePreset = partyState.presets[partyState.activePreset] ?? partyState.presets[0];
  const summary = useMemo(
    () => computePartySummary(activePreset.slots, partyState.equipmentByChar),
    [activePreset.slots, partyState.equipmentByChar]
  );

  // 統計隊伍各標籤文鋒分佈（呼應 P&D 屬性攻擊面板）
  const tagBreakdown = useMemo(() => {
    const groups: { label: string; keys: string[]; atk: number }[] = [
      { label: '儒家文鋒', keys: ['儒家'], atk: 0 },
      { label: '唐代文鋒', keys: ['唐'], atk: 0 },
      { label: '宋代文鋒', keys: ['宋'], atk: 0 },
      { label: '戰國漢蜀', keys: ['趙', '戰國', '漢', '蜀'], atk: 0 },
    ];
    for (const cid of activePreset.slots) {
      if (cid == null) continue;
      const entry = ROSTER_BY_ID[cid];
      if (!entry) continue;
      const stats = computeCharacterStats(cid, getCharacterLoadout(partyState, cid));
      for (const g of groups) {
        if (entry.tags.some((t) => g.keys.includes(t))) g.atk += stats.totalAtk;
      }
    }
    return groups;
  }, [activePreset.slots, partyState]);

  // 指標拖放監聽（支援手機觸控與滑鼠，且自動換算至上方五格命中區域）
  useEffect(() => {
    if (!drag) return;

    const findDropSlot = (clientX: number, clientY: number): number | null => {
      const els = document.elementsFromPoint(clientX, clientY);
      for (const el of els) {
        const slotEl = (el as HTMLElement).closest?.('[data-party-slot]') as HTMLElement | null;
        if (slotEl) {
          const idx = Number(slotEl.dataset.partySlot);
          if (Number.isInteger(idx) && idx >= 0 && idx < PARTY_SIZE) return idx;
        }
      }
      return null;
    };

    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const active = cur.active || dist >= 8;
      const next: DragSession = { ...cur, x: e.clientX, y: e.clientY, active };
      dragRef.current = next;
      setDrag(next);
      if (active) {
        suppressClickRef.current = true;
        const hit = findDropSlot(e.clientX, e.clientY);
        hoverSlotRef.current = hit;
        setHoverSlot(hit);
      }
    };

    const onUp = () => {
      const cur = dragRef.current;
      const hit = hoverSlotRef.current;
      if (cur?.active && hit !== null) {
        const src = cur.source;
        if (src.kind === 'slot') {
          commitState((prev) => swapPartySlots(prev, src.slotIndex, hit));
          setSelectedSlot(hit);
        } else {
          commitState((prev) => setSlotCharacter(prev, hit, src.charId));
          setSelectedSlot(hit);
        }
      }
      dragRef.current = null;
      hoverSlotRef.current = null;
      setDrag(null);
      setHoverSlot(null);
      window.setTimeout(() => { suppressClickRef.current = false; }, 60);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const startPointerDrag = (e: React.PointerEvent, source: DragSource) => {
    // 阻止冒泡至 MenuScreen 左右滑頁容器，避免拖曳角色誤觸切換分頁
    e.stopPropagation();
    const session: DragSession = {
      source,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
    };
    dragRef.current = session;
    setDrag(session);
  };

  const handleSlotTap = (slotIdx: number) => {
    if (suppressClickRef.current) return;
    setSelectedSlot(slotIdx);
  };

  const handleRosterTap = (charId: number) => {
    if (suppressClickRef.current) return;
    const targetSlot = selectedSlot ?? 0;
    commitState((prev) => setSlotCharacter(prev, targetSlot, charId));
  };

  const selectedCharId = selectedSlot !== null ? activePreset.slots[selectedSlot] : null;
  const selectedEntry = selectedCharId != null ? ROSTER_BY_ID[selectedCharId] : null;
  const selectedLoadout = selectedCharId != null ? getCharacterLoadout(partyState, selectedCharId) : null;

  const renderTopSlot = (slotIdx: number) => {
    const cid = activePreset.slots[slotIdx];
    const entry = cid != null ? ROSTER_BY_ID[cid] : null;
    const loadout = cid != null ? getCharacterLoadout(partyState, cid) : null;
    const stats = cid != null && loadout ? computeCharacterStats(cid, loadout) : null;
    const equipCount = loadout ? EQUIP_SLOTS.filter((s) => Boolean(loadout[s])).length : 0;
    const isLeader = slotIdx === 0;
    const isSelected = selectedSlot === slotIdx;
    const isDropTarget = drag?.active && hoverSlot === slotIdx;

    return (
      <div
        key={slotIdx}
        data-party-slot={slotIdx}
        data-testid={`party-slot-${slotIdx}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (cid != null) {
            startPointerDrag(e, { kind: 'slot', slotIndex: slotIdx, charId: cid });
          }
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onClick={() => handleSlotTap(slotIdx)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSlotTap(slotIdx); } }}
        aria-label={isLeader ? `隊長格：${entry?.name ?? '空位'}` : `隊員 ${slotIdx} 格：${entry?.name ?? '空位'}`}
        className={`flex flex-col items-center rounded-xl p-1 cursor-grab active:cursor-grabbing transition-all touch-none ${
          isDropTarget
            ? 'ring-2 ring-[#4ade80] scale-[1.05] bg-[#1e3d31]/75'
            : isSelected
              ? 'ring-2 ring-[#f0d484] bg-[#d4af37]/16'
              : 'hover:bg-[#d4af37]/8'
        }`}
      >
        {entry ? (
          <CharacterSquareTile entry={entry} isLeader={isLeader} equipCount={equipCount} compact />
        ) : (
          <div
            className="w-full aspect-square rounded-xl border border-dashed flex items-center justify-center text-base font-bold opacity-55"
            style={{ borderColor: 'var(--gold-accent)', color: 'var(--gold-accent)' }}
          >
            ＋
          </div>
        )}
        <span
          className="text-[10px] font-black truncate w-full text-center mt-1 leading-tight"
          style={{ color: entry ? 'var(--text-main)' : 'var(--text-sub)' }}
        >
          {entry ? entry.name : '空位'}
        </span>
        <span
          className="text-[9px] font-bold tabular-nums leading-tight"
          style={{ color: stats ? 'var(--gold-accent)' : 'var(--text-sub)', opacity: stats ? 0.95 : 0.45 }}
        >
          {stats ? `攻:${stats.totalAtk}` : '點擊編成'}
        </span>
      </div>
    );
  };

  const dragEntry = drag?.active ? ROSTER_BY_ID[drag.source.charId] : null;

  return (
    <div
      className="flex-1 flex flex-col px-3 pt-2.5 pb-4 tab-slide-active overflow-hidden"
      style={{ backgroundColor: 'transparent' }}
      data-testid="party-tab"
    >
      {/* 1. 頂部動作列（呼應 P&D 隊伍編成 Header：返回總覽 / 標題 / 陣容切換 / 重置） */}
      <div
        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border mb-2.5 shrink-0"
        style={{
          backgroundColor: isDark ? 'rgba(19, 34, 29, 0.92)' : 'rgba(42, 72, 59, 0.90)',
          borderColor: 'rgba(212, 175, 55, 0.45)',
          color: '#f5ead0',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {selectedSlot !== null ? (
            <button
              type="button"
              onClick={() => setSelectedSlot(null)}
              className="px-2.5 py-1 rounded-lg bg-[#d4af37] text-[#0e1513] text-[11px] font-black tracking-wider active:scale-95"
            >
              完成
            </button>
          ) : (
            <span className="w-1.5 h-4 rounded-full bg-[#d4af37] shrink-0" />
          )}
          <span className="text-[14px] font-black tracking-[3px] truncate">隊伍編成</span>
          {isGuest && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#d4af37]/20 border border-[#d4af37]/50 text-[#f0d484] font-bold shrink-0">
              遊客全開
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label="上一組陣容"
            onClick={() => commitState((p) => setActivePreset(p, (p.activePreset + p.presets.length - 1) % p.presets.length))}
            className="w-6 h-6 rounded-md border border-[#d4af37]/40 flex items-center justify-center text-xs active:scale-90"
          >
            ‹
          </button>
          <span className="text-[11px] font-black tracking-wider tabular-nums px-0.5 text-[#f0d484]">
            {partyState.activePreset + 1}/{partyState.presets.length}
          </span>
          <button
            type="button"
            aria-label="下一組陣容"
            onClick={() => commitState((p) => setActivePreset(p, (p.activePreset + 1) % p.presets.length))}
            className="w-6 h-6 rounded-md border border-[#d4af37]/40 flex items-center justify-center text-xs active:scale-90"
          >
            ›
          </button>
          <button
            type="button"
            onClick={() => commitState(resetActivePreset)}
            className="ml-1 px-2 py-1 rounded-lg border border-[#d4af37]/50 bg-[#12221c] text-[#f0d484] text-[10px] font-bold tracking-wider active:scale-95"
          >
            重置
          </button>
        </div>
      </div>

      {/* 2. P&D 核心：上方單列五格（左：隊長 1 格 ＋ 右：隊員 4 格；自由拖放互換） */}
      <div className="grid grid-cols-5 gap-1.5 mb-2.5 shrink-0">
        {/* 隊長框（Slot 0） */}
        <div
          className="col-span-1 rounded-2xl border p-1 flex flex-col"
          style={{
            backgroundColor: isDark ? 'rgba(34, 48, 40, 0.85)' : 'rgba(212, 175, 55, 0.16)',
            borderColor: 'rgba(212, 175, 55, 0.72)',
          }}
        >
          <div className="text-center text-[10px] font-black tracking-[2px] text-[#d4af37] mb-0.5">
            隊長
          </div>
          {renderTopSlot(0)}
        </div>

        {/* 隊員框（Slots 1–4） */}
        <div
          className="col-span-4 rounded-2xl border p-1 flex flex-col"
          style={{
            backgroundColor: 'var(--panel-bg)',
            borderColor: 'var(--panel-border)',
          }}
        >
          <div className="flex items-center justify-between px-1.5 mb-0.5">
            <span className="text-[10px] font-black tracking-[2px]" style={{ color: isDark ? '#7be0a7' : '#256c4c' }}>
              隊員
            </span>
            <span className="text-[9px] font-bold opacity-70 tabular-nums" style={{ color: 'var(--text-sub)' }}>
              陣容 {summary.memberCount}/{PARTY_SIZE}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-0.5">
            {[1, 2, 3, 4].map((idx) => renderTopSlot(idx))}
          </div>
        </div>
      </div>

      {/* 3. 下方動態面板：未選格時＝P&D 隊伍數值與隊長技總覽；點擊上方格＝立刻展開全角色箱＋配裝 */}
      {selectedSlot === null ? (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-2.5">
          {/* 隊伍參數總覽（P&D チームパラメータ風格） */}
          <div
            className="rounded-2xl border overflow-hidden"
            style={{ backgroundColor: 'var(--panel-bg)', borderColor: 'var(--panel-border)' }}
          >
            <div
              className="px-3.5 py-1.5 text-[11px] font-black tracking-[3px] flex items-center justify-between"
              style={{
                backgroundColor: isDark ? 'rgba(13, 25, 21, 0.92)' : 'rgba(42, 72, 59, 0.12)',
                color: 'var(--gold-accent)',
                borderBottom: '1px solid var(--panel-border)',
              }}
            >
              <span>隊伍總覽數值</span>
              <span className="text-[10px] opacity-75">{activePreset.name}</span>
            </div>

            <div className="p-3 grid grid-cols-2 gap-2 text-[12px]">
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border" style={{ borderColor: 'var(--panel-border)' }}>
                <span className="text-[11px] opacity-70" style={{ color: 'var(--text-sub)' }}>合計氣血</span>
                <span className="font-black tabular-nums text-[#22c55e]">{summary.totalHp}</span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border" style={{ borderColor: 'var(--panel-border)' }}>
                <span className="text-[11px] opacity-70" style={{ color: 'var(--text-sub)' }}>合計文鋒</span>
                <span className="font-black tabular-nums" style={{ color: 'var(--gold-accent)' }}>{summary.totalAtk}</span>
              </div>
              {tagBreakdown.map((g) => (
                <div
                  key={g.label}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border"
                  style={{ borderColor: 'var(--panel-border)' }}
                >
                  <span className="text-[10px] opacity-70" style={{ color: 'var(--text-sub)' }}>{g.label}</span>
                  <span
                    className="font-black tabular-nums text-[12px]"
                    style={{ color: g.atk > 0 ? 'var(--text-main)' : 'var(--text-sub)', opacity: g.atk > 0 ? 1 : 0.4 }}
                  >
                    {g.atk}
                  </span>
                </div>
              ))}
            </div>

            {/* 隊長技區（P&D リーダースキル風格） */}
            <div
              className="px-3.5 py-1.5 text-[11px] font-black tracking-[2px]"
              style={{
                backgroundColor: isDark ? 'rgba(13, 25, 21, 0.92)' : 'rgba(42, 72, 59, 0.12)',
                color: 'var(--gold-accent)',
                borderTop: '1px solid var(--panel-border)',
                borderBottom: '1px solid var(--panel-border)',
              }}
            >
              隊長技：{summary.leaderSkill?.name ?? '尚未指派主將'}
            </div>
            <div className="px-3.5 py-2.5">
              <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text-main)' }}>
                {summary.leaderSkill
                  ? summary.leaderSkill.desc.replace(/^【隊長技】/, '')
                  : '點擊上方「隊長」格或拖放角色即可啟用隊長技。'}
              </p>
              {summary.synergyNote && (
                <p className="text-[10.5px] mt-1.5 font-bold" style={{ color: isDark ? '#7be0a7' : '#256c4c' }}>
                  ✦ {summary.synergyNote}
                </p>
              )}
            </div>
          </div>

          {/* 快捷入口提示列 */}
          <button
            type="button"
            onClick={() => setSelectedSlot(0)}
            className="w-full py-2.5 px-3 rounded-xl border text-center text-[11.5px] font-bold tracking-[1.5px] active:scale-[0.985]"
            style={{
              backgroundColor: 'var(--panel-bg)',
              borderColor: 'rgba(212, 175, 55, 0.42)',
              color: 'var(--gold-accent)',
            }}
          >
            點擊上方任一格開啟全角色箱與裝備・支援直接拖放設換 ▸
          </button>
        </div>
      ) : (
        /* 點擊任一隊伍格後：下方直接展開「全角色箱（名士武庫）」與「該角色裝備配置」 */
        <div
          className="flex-1 min-h-0 flex flex-col rounded-2xl border overflow-hidden"
          style={{ backgroundColor: 'var(--panel-bg)', borderColor: 'rgba(212, 175, 55, 0.45)' }}
          data-testid="party-lower-drawer"
        >
          {/* 子頁籤切換：角色箱 vs 裝備配置 ＋ 卸下此位 */}
          <div
            className="flex items-center justify-between gap-2 px-3 py-2 shrink-0 border-b"
            style={{
              backgroundColor: isDark ? 'rgba(13, 25, 21, 0.92)' : 'rgba(42, 72, 59, 0.10)',
              borderColor: 'var(--panel-border)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLowerMode('roster')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-black tracking-wider transition-all"
                style={{
                  backgroundColor: lowerMode === 'roster' ? 'var(--gold-accent)' : 'transparent',
                  color: lowerMode === 'roster' ? '#0e1513' : 'var(--text-main)',
                  border: lowerMode === 'roster' ? 'none' : '1px solid var(--panel-border)',
                }}
              >
                名士箱 ({ownedRoster.length})
              </button>
              <button
                type="button"
                disabled={!selectedEntry}
                onClick={() => setLowerMode('equip')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-black tracking-wider transition-all disabled:opacity-35"
                style={{
                  backgroundColor: lowerMode === 'equip' ? 'var(--gold-accent)' : 'transparent',
                  color: lowerMode === 'equip' ? '#0e1513' : 'var(--text-main)',
                  border: lowerMode === 'equip' ? 'none' : '1px solid var(--panel-border)',
                }}
              >
                裝備{selectedEntry ? `・${selectedEntry.name}` : ''}
              </button>
            </div>

            {selectedEntry && (
              <button
                type="button"
                onClick={() => commitState((prev) => setSlotCharacter(prev, selectedSlot, null))}
                className="px-2 py-1 rounded-lg border border-red-400/45 text-red-400 text-[10px] font-bold active:scale-95"
              >
                卸下
              </button>
            )}
          </div>

          {lowerMode === 'roster' ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {/* 當前選中角色主動技預覽條 */}
              {selectedEntry && CHARACTER_DETAILS[selectedEntry.id]?.activeSkills[0] && (
                <div
                  className="px-3 py-1.5 text-[10.5px] border-b shrink-0 flex items-baseline gap-1.5"
                  style={{ borderColor: 'var(--panel-border)', backgroundColor: isDark ? 'rgba(212,175,55,0.08)' : 'rgba(212,175,55,0.10)' }}
                >
                  <span className="font-black shrink-0" style={{ color: 'var(--gold-accent)' }}>
                    主動技・{CHARACTER_DETAILS[selectedEntry.id].activeSkills[0].name}：
                  </span>
                  <span className="truncate opacity-85" style={{ color: 'var(--text-main)' }}>
                    {CHARACTER_DETAILS[selectedEntry.id].activeSkills[0].desc}
                  </span>
                </div>
              )}

              {/* 全擁有角色格網（4 列方塊，點擊直接設換進選中格，亦可直接拖曳至上方任一格） */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2.5">
                <div className="grid grid-cols-4 gap-2">
                  {ownedRoster.map((entry) => {
                    const inSlotIdx = activePreset.slots.indexOf(entry.id);
                    const loadout = getCharacterLoadout(partyState, entry.id);
                    const equipCount = EQUIP_SLOTS.filter((s) => Boolean(loadout[s])).length;
                    const stats = computeCharacterStats(entry.id, loadout);
                    const isHere = inSlotIdx === selectedSlot;

                    return (
                      <div
                        key={entry.id}
                        data-testid={`roster-tile-${entry.id}`}
                        role="button"
                        tabIndex={0}
                        onPointerDown={(e) => startPointerDrag(e, { kind: 'roster', charId: entry.id })}
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        onClick={() => handleRosterTap(entry.id)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleRosterTap(entry.id); } }}
                        className={`relative flex flex-col items-center p-1 rounded-xl border transition-all cursor-grab active:cursor-grabbing touch-none ${
                          isHere
                            ? 'border-[#f0d484] bg-[#d4af37]/18'
                            : inSlotIdx >= 0
                              ? 'border-[#4ade80]/55 bg-[#4ade80]/10'
                              : 'border-transparent hover:border-[#d4af37]/40'
                        }`}
                      >
                        <div className="relative w-full">
                          <CharacterSquareTile entry={entry} isLeader={inSlotIdx === 0} equipCount={equipCount} compact />
                          {inSlotIdx >= 0 && (
                            <span
                              className="absolute top-0.5 right-0.5 z-20 px-1 rounded text-[8px] font-black leading-tight pointer-events-none"
                              style={{
                                backgroundColor: inSlotIdx === 0 ? '#d4af37' : '#22c55e',
                                color: '#0e1513',
                              }}
                            >
                              {inSlotIdx === 0 ? '隊' : `員${inSlotIdx}`}
                            </span>
                          )}
                        </div>
                        <span className="text-[10.5px] font-black truncate w-full text-center mt-1" style={{ color: 'var(--text-main)' }}>
                          {entry.name}
                        </span>
                        <span className="text-[9px] tabular-nums opacity-75" style={{ color: 'var(--gold-accent)' }}>
                          攻:{stats.totalAtk}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* 裝備配置模式（兵刃／佩飾／典籍三槽切換＋行囊直點穿戴） */
            selectedEntry && selectedLoadout && (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {/* 三槽選擇列 */}
                <div className="grid grid-cols-3 gap-1.5 p-2.5 border-b shrink-0" style={{ borderColor: 'var(--panel-border)' }}>
                  {EQUIP_SLOTS.map((slot) => {
                    const itemId = selectedLoadout[slot];
                    const item = itemId ? EQUIPMENT_BY_ID[itemId] : null;
                    const active = activeEquipSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setActiveEquipSlot(slot)}
                        className="rounded-xl border px-2 py-1.5 text-left transition-all active:scale-95"
                        style={{
                          backgroundColor: active ? 'rgba(212, 175, 55, 0.22)' : 'transparent',
                          borderColor: active ? 'var(--gold-accent)' : 'var(--panel-border)',
                        }}
                      >
                        <div className="text-[9px] font-bold opacity-70" style={{ color: 'var(--text-sub)' }}>
                          {EQUIP_SLOT_META[slot].label}
                        </div>
                        <div className="text-[11px] font-black truncate mt-0.5" style={{ color: item ? 'var(--text-main)' : 'var(--text-sub)' }}>
                          {item ? item.name : '未裝備'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* 對應槽位裝備清單 */}
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2.5 space-y-1.5">
                  {selectedLoadout[activeEquipSlot] && (
                    <button
                      type="button"
                      onClick={() => commitState((prev) => unequipSlotForCharacter(prev, selectedEntry.id, activeEquipSlot))}
                      className="w-full py-1.5 rounded-lg border border-red-400/40 text-red-400 text-[11px] font-bold active:scale-[0.98]"
                    >
                      卸下當前{EQUIP_SLOT_META[activeEquipSlot].label}
                    </button>
                  )}
                  {getEquipmentBySlot(activeEquipSlot).map((item) => {
                    const rarity = EQUIP_RARITY_META[item.rarity];
                    const ownerId = findEquipmentOwner(partyState, item.id);
                    const isHere = ownerId === selectedEntry.id;
                    const otherOwner = ownerId != null && !isHere ? ROSTER_BY_ID[ownerId] : null;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => commitState((prev) => equipItemForCharacter(prev, selectedEntry.id, item.id))}
                        className="w-full rounded-xl border p-2.5 text-left transition-all active:scale-[0.98]"
                        style={{
                          backgroundColor: isHere
                            ? (isDark ? 'rgba(31, 54, 45, 0.92)' : 'rgba(212, 175, 55, 0.18)')
                            : 'transparent',
                          borderColor: isHere ? 'var(--gold-accent)' : 'var(--panel-border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="text-[9px] px-1.5 py-0.5 rounded font-black shrink-0"
                              style={{ backgroundColor: isDark ? rarity.bgDark : rarity.bgLight, color: rarity.color }}
                            >
                              {rarity.label}
                            </span>
                            <span className="text-[12.5px] font-black truncate" style={{ color: 'var(--text-main)' }}>
                              {item.name}
                            </span>
                          </div>
                          {isHere ? (
                            <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-[#d4af37] text-[#0e1513] font-black shrink-0">佩戴中</span>
                          ) : otherOwner ? (
                            <span className="text-[9.5px] px-1.5 py-0.5 rounded border border-[#d4af37]/40 text-[#d4af37] shrink-0">
                              {otherOwner.name}・移轉
                            </span>
                          ) : (
                            <span className="text-[10px] text-[#22c55e] font-bold shrink-0">穿戴</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 mt-1 text-[10.5px] font-bold tabular-nums">
                          {item.hpBonus > 0 && <span className="text-[#22c55e]">氣血 +{item.hpBonus}</span>}
                          {item.atkBonus > 0 && <span style={{ color: 'var(--gold-accent)' }}>文鋒 +{item.atkBonus}</span>}
                          <span className="text-[9.5px] opacity-60 ml-auto" style={{ color: 'var(--text-sub)' }}>{item.sourceChapter}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* 自由拖放懸浮殘影（Portal 至 body，跨縮放畫布平滑跟手） */}
      {drag?.active && dragEntry && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed pointer-events-none z-[999999] w-16 h-16 -translate-x-1/2 -translate-y-1/2 scale-110 opacity-95 drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)]"
          style={{ left: drag.x, top: drag.y }}
          aria-hidden="true"
        >
          <CharacterSquareTile entry={dragEntry} isLeader />
        </div>,
        document.body
      )}
    </div>
  );
};

export default React.memo(PartyTab);
