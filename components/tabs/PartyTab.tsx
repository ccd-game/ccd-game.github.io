import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CHARACTER_DETAILS } from '../../data/characters';
import {
  EQUIP_RARITY_META,
  EQUIP_SLOT_META,
  EQUIP_SLOTS_ORDER,
  EQUIPMENT_BY_ID,
  getEquipmentBySlot,
  type EquipSlot,
} from '../../data/equipment';
import { watchAuthState } from '../../src/lib/firebase';
import {
  MAX_BREAKTHROUGH,
  PARTY_SIZE,
  ROSTER_BY_ID,
  computeCharacterStats,
  computePartySummary,
  equipItemForCharacter,
  findEquipmentOwner,
  getBreakthroughLevel,
  getCharacterLoadout,
  getOwnedPartyRoster,
  loadPartyState,
  resetActivePreset,
  savePartyState,
  setActivePreset,
  setSlotCharacter,
  swapPartySlots,
  unequipSlotForCharacter,
  upgradeBreakthrough,
  type PartyRosterEntry,
  type PartyState,
} from '../../src/lib/partySystem';
import { GuofengButton, GuofengCard } from '../ui/GuofengUI';

interface PartyTabProps {
  theme: 'light' | 'dark';
  /** 點擊「豪杰圖鑒」小按鈕進入原 17 名士圖鑒頁 */
  onOpenCodex?: () => void;
}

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

const LEFT_EQUIP_SLOTS: readonly EquipSlot[] = ['helm', 'armor'];
const RIGHT_EQUIP_SLOTS: readonly EquipSlot[] = ['weapon', 'relic'];

const CharacterSquareTile: React.FC<{
  entry: PartyRosterEntry;
  isLeader?: boolean;
  equipCount?: number;
  breakthrough?: number;
  compact?: boolean;
}> = ({ entry, isLeader = false, equipCount = 0, breakthrough = 0, compact = false }) => (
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
          className={`${compact ? 'text-[17px]' : 'text-[20px]'} font-black text-[#f5e3ad] leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]`}
          style={{ fontFamily: "'LXGW WenKai Mono TC', serif" }}
        >
          {entry.name.slice(0, 1)}
        </span>
      </div>
    )}

    {entry.tags[0] && (
      <span
        className="absolute top-0.5 left-0.5 z-20 px-1 rounded text-[8px] font-black leading-tight pointer-events-none"
        style={{
          backgroundColor: 'rgba(11, 22, 18, 0.84)',
          color: '#f0d484',
          border: '1px solid rgba(212, 175, 55, 0.4)',
        }}
      >
        {entry.tags[0]}
      </span>
    )}

    {breakthrough > 0 && (
      <span
        className="absolute top-0.5 right-0.5 z-20 px-1 rounded text-[8px] font-black leading-tight pointer-events-none"
        style={{
          backgroundColor: 'rgba(11, 22, 18, 0.86)',
          color: '#34d399',
        }}
      >
        {breakthrough}破
      </span>
    )}

    {equipCount > 0 && (
      <span
        className="absolute bottom-0.5 right-0.5 z-20 px-1 rounded text-[8.5px] font-black leading-tight pointer-events-none"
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

/**
 * 豪杰頁（隊伍編成＋角色預覽與四件裝備管理）：
 * - 上半區：原主頁風格之角色預覽舞台，左右分列「帽／衣／武／寶」四件裝備槽，支援點擊切換裝備、突破升星、檢視數值與「豪杰圖鑒」小按鈕
 * - 下半區：P&D 式五格自由拖放編成（1 隊長＋4 隊員）、全隊總數值與主將技共鳴，點任一格展開下方 17 名士武庫／四槽裝備庫
 */
const PartyTab: React.FC<PartyTabProps> = ({ theme, onOpenCodex }) => {
  const [partyState, setPartyState] = useState<PartyState>(() => loadPartyState());
  const [isGuest, setIsGuest] = useState(false);
  /** 當前聚焦預覽的隊伍槽位（0..4），預設 0（隊長） */
  const [focusedSlot, setFocusedSlot] = useState<number>(0);
  /** 下半區抽屜狀態：summary＝隊伍總數值與主將技；roster＝擁有角色武庫；equip＝四件裝備庫 */
  const [lowerMode, setLowerMode] = useState<'summary' | 'roster' | 'equip'>('summary');
  const [activeEquipSlot, setActiveEquipSlot] = useState<EquipSlot>('helm');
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
  const slots = activePreset.slots;

  const summary = useMemo(
    () => computePartySummary(slots, partyState.equipmentByChar, partyState.breakthroughByChar),
    [slots, partyState.equipmentByChar, partyState.breakthroughByChar],
  );

  // 聚焦預覽角色：優先取 focusedSlot 上的角色，若該槽為空則取主將或首位上陣角色
  const focusedCharId =
    slots[focusedSlot] ??
    slots[0] ??
    slots.find((cid): cid is number => cid !== null) ??
    null;
  const focusedEntry = focusedCharId != null ? ROSTER_BY_ID[focusedCharId] : null;
  const focusedDetail = focusedCharId != null ? CHARACTER_DETAILS[focusedCharId] : null;
  const focusedLoadout = focusedCharId != null ? getCharacterLoadout(partyState, focusedCharId) : null;
  const focusedBt = focusedCharId != null ? getBreakthroughLevel(partyState, focusedCharId) : 0;
  const focusedStats = useMemo(() => {
    if (focusedCharId == null || !focusedLoadout) return null;
    return computeCharacterStats(focusedCharId, focusedLoadout, focusedBt);
  }, [focusedCharId, focusedLoadout, focusedBt]);

  const equipChoices = useMemo(() => getEquipmentBySlot(activeEquipSlot), [activeEquipSlot]);

  // ── 跨五格與下方武庫之指標拖放系統 ──
  const beginPointerDrag = (e: React.PointerEvent, source: DragSource) => {
    if (e.button !== 0) return;
    const session: DragSession = {
      source,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
    };
    dragRef.current = session;
    hoverSlotRef.current = null;

    const handleMove = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dx = ev.clientX - cur.startX;
      const dy = ev.clientY - cur.startY;
      if (!cur.active && Math.hypot(dx, dy) < 8) return;

      const updated: DragSession = { ...cur, x: ev.clientX, y: ev.clientY, active: true };
      dragRef.current = updated;
      setDrag(updated);

      const els = document.elementsFromPoint(ev.clientX, ev.clientY);
      let found: number | null = null;
      for (const el of els) {
        const attr = el.getAttribute('data-party-slot-idx');
        if (attr !== null) {
          const parsed = Number(attr);
          if (Number.isInteger(parsed) && parsed >= 0 && parsed < PARTY_SIZE) {
            found = parsed;
            break;
          }
        }
      }
      if (hoverSlotRef.current !== found) {
        hoverSlotRef.current = found;
        setHoverSlot(found);
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);

      const cur = dragRef.current;
      const targetSlot = hoverSlotRef.current;
      dragRef.current = null;
      hoverSlotRef.current = null;
      setDrag(null);
      setHoverSlot(null);

      if (cur?.active) {
        suppressClickRef.current = true;
        window.setTimeout(() => { suppressClickRef.current = false; }, 160);

        if (targetSlot !== null) {
          const src = cur.source;
          if (src.kind === 'slot') {
            if (src.slotIndex !== targetSlot) {
              commitState((prev) => swapPartySlots(prev, src.slotIndex, targetSlot));
            }
          } else {
            commitState((prev) => setSlotCharacter(prev, targetSlot, src.charId));
          }
          setFocusedSlot(targetSlot);
        }
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleUp, { once: true });
    window.addEventListener('pointercancel', handleUp, { once: true });
  };

  const handleSlotClick = (slotIdx: number) => {
    if (suppressClickRef.current) return;
    setFocusedSlot(slotIdx);
    setLowerMode((prev) => (prev === 'roster' && focusedSlot === slotIdx ? 'summary' : 'roster'));
  };

  const handleEquipSlotClick = (slot: EquipSlot) => {
    if (focusedCharId == null) return;
    setActiveEquipSlot(slot);
    setLowerMode((prev) => (prev === 'equip' && activeEquipSlot === slot ? 'summary' : 'equip'));
  };

  const renderEquipPill = (slot: EquipSlot) => {
    const meta = EQUIP_SLOT_META[slot];
    const itemId = focusedLoadout?.[slot] ?? null;
    const item = itemId ? EQUIPMENT_BY_ID[itemId] : null;
    const rarity = item ? EQUIP_RARITY_META[item.rarity] : null;
    const isEditingThis = lowerMode === 'equip' && activeEquipSlot === slot;

    return (
      <button
        key={slot}
        type="button"
        data-testid={`hero-equip-slot-${slot}`}
        onClick={() => handleEquipSlotClick(slot)}
        disabled={focusedCharId == null}
        className="w-[74px] px-1.5 py-1.5 rounded-xl border text-center transition-all active:scale-95 disabled:opacity-40"
        style={{
          backgroundColor: isEditingThis
            ? 'rgba(212, 175, 55, 0.24)'
            : 'rgba(12, 24, 20, 0.82)',
          borderColor: isEditingThis
            ? '#f0d484'
            : rarity
              ? `${rarity.color}80`
              : 'rgba(212, 175, 55, 0.34)',
          boxShadow: isEditingThis ? '0 0 12px rgba(212, 175, 55, 0.36)' : 'none',
        }}
      >
        <div className="flex items-center justify-center gap-1">
          <span
            className="w-4 h-4 rounded-full text-[9.5px] font-black flex items-center justify-center border"
            style={{
              borderColor: rarity ? rarity.color : 'rgba(212, 175, 55, 0.5)',
              color: rarity ? rarity.color : '#f0d484',
              backgroundColor: 'rgba(0,0,0,0.35)',
            }}
          >
            {meta.short}
          </span>
          <span className="text-[9px] font-bold text-[#e5dcc5]/80">{meta.label}</span>
        </div>
        <div
          className="mt-1 text-[10px] font-black truncate"
          style={{ color: rarity ? rarity.color : '#a69d88' }}
        >
          {item ? item.name : '未裝備'}
        </div>
      </button>
    );
  };

  const dragGhostEntry = drag?.active ? ROSTER_BY_ID[drag.source.charId] : null;

  return (
    <div
      className="flex-1 flex flex-col px-3.5 pt-2 pb-4 overflow-y-auto custom-scrollbar tab-slide-active relative"
      style={{ backgroundColor: 'transparent' }}
      data-testid="party-tab"
    >
      {/* ── 頂部列：陣容頁籤 ＋ 豪杰圖鑒小按鈕 ＋ 重置 ── */}
      <div className="flex items-center justify-between gap-1.5 mb-2.5 px-0.5 shrink-0">
        <div className="flex items-center gap-1">
          {partyState.presets.map((preset, idx) => {
            const active = idx === partyState.activePreset;
            return (
              <button
                key={preset.name}
                type="button"
                data-testid={`party-preset-${idx}`}
                onClick={() => {
                  commitState((prev) => setActivePreset(prev, idx));
                  setFocusedSlot(0);
                }}
                className="px-2.5 py-1 rounded-full text-[10.5px] font-black tracking-[0.14em] border transition-all active:scale-95"
                style={{
                  background: active ? 'var(--gf-gold-metal)' : 'var(--gf-back-bg)',
                  color: active ? '#14110b' : 'var(--text-main)',
                  borderColor: active ? '#f7e3a1' : 'var(--gf-card-border)',
                }}
              >
                {preset.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenCodex && (
            <GuofengButton
              variant="jade"
              size="sm"
              data-testid="party-open-codex"
              onClick={onOpenCodex}
              className="!px-2.5 !py-1 !text-[10.5px]"
            >
              豪杰圖鑒
            </GuofengButton>
          )}
          <GuofengButton
            variant="cancel"
            size="sm"
            data-testid="party-reset-btn"
            onClick={() => commitState((prev) => resetActivePreset(prev))}
            className="!px-2.5 !py-1 !text-[10.5px]"
          >
            重置
          </GuofengButton>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          上半區：角色實景預覽舞台（原主頁預覽移入編成頁）＋ 四件裝備（帽／衣／武／寶）＋ 突破級數
      ══════════════════════════════════════════════════════════════════ */}
      <GuofengCard
        variant="elevated"
        className="mb-3 shrink-0"
        data-testid="party-hero-preview-stage"
      >
        <div className="relative min-h-[214px] flex flex-col justify-between">
          {/* 場景底圖層 */}
          {focusedEntry?.bg && (
            <img
              src={focusedEntry.bg}
              alt=""
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
              style={focusedEntry.bgPos ? { objectPosition: focusedEntry.bgPos } : undefined}
            />
          )}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(10,20,17,0.42) 0%, rgba(10,20,17,0.18) 46%, rgba(10,20,17,0.92) 100%)',
            }}
            aria-hidden="true"
          />

          {/* 預覽主體：左（帽／衣）＋ 中央角色立繪 ＋ 右（武／寶） */}
          <div className="relative z-10 px-3 pt-3 pb-2 flex items-center justify-between gap-2">
            <div className="flex flex-col gap-2 z-20">
              {LEFT_EQUIP_SLOTS.map(renderEquipPill)}
            </div>

            {/* 中央立繪聚焦區 */}
            <div className="flex-1 flex flex-col items-center justify-center min-h-[126px] relative">
              {focusedEntry ? (
                focusedEntry.avatar ? (
                  <img
                    src={focusedEntry.avatar}
                    alt={focusedEntry.name}
                    draggable={false}
                    className="h-[132px] w-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.8)] animate-[heroBreath_4.2s_ease-in-out_infinite] pointer-events-none"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full border-2 border-[#d4af37]/60 bg-[#12261f]/80 flex flex-col items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.28)]">
                    <span
                      className="text-[38px] font-black text-[#f5e3ad] leading-none"
                      style={{ fontFamily: "'LXGW WenKai Mono TC', serif" }}
                    >
                      {focusedEntry.name.slice(0, 1)}
                    </span>
                    <span className="text-[9px] text-[#e5dcc5]/80 mt-1">{focusedEntry.tags[0] ?? '名士'}</span>
                  </div>
                )
              ) : (
                <div className="text-xs text-[#e5dcc5]/70">點擊下方隊伍格選擇豪杰</div>
              )}
            </div>

            <div className="flex flex-col gap-2 z-20">
              {RIGHT_EQUIP_SLOTS.map(renderEquipPill)}
            </div>
          </div>

          {/* 預覽底部資訊帶：姓名稱號 ＋ 突破級數升星 ＋ 個人數值 */}
          {focusedEntry && focusedStats && (
            <div className="relative z-20 px-3.5 pb-3 pt-1.5 border-t border-[#d4af37]/25 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[15px] font-black tracking-[0.14em] text-[#fbf2d8]">
                      {focusedEntry.name}
                    </span>
                    {focusedDetail?.title && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#d4af37]/20 border border-[#d4af37]/45 text-[#f0d484] font-bold truncate">
                        {focusedDetail.title}
                      </span>
                    )}
                    <span className="text-[9.5px] text-amber-200/80 font-bold">
                      {focusedSlot === 0 ? '隊長' : `隊員 ${focusedSlot}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[#e5dcc5]/85">
                    <span>氣血 <strong className="text-emerald-300 font-mono">{focusedStats.totalHp}</strong></span>
                    <span>文攻 <strong className="text-amber-300 font-mono">{focusedStats.totalAtk}</strong></span>
                    {focusedDetail?.activeSkills[0] && (
                      <span className="truncate text-[#d9d0bb]/80">
                        技：{focusedDetail.activeSkills[0].name}
                      </span>
                    )}
                  </div>
                </div>

                {/* 突破級數與升星按鈕 */}
                <div className="shrink-0 flex flex-col items-end gap-1">
                  <div className="flex items-center gap-0.5" aria-label={`突破 ${focusedBt} 級`}>
                    {Array.from({ length: MAX_BREAKTHROUGH }).map((_, i) => (
                      <span
                        key={i}
                        className={`text-[11px] leading-none ${
                          i < focusedBt ? 'text-[#fde047]' : 'text-white/25'
                        }`}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    data-testid="hero-breakthrough-btn"
                    disabled={focusedBt >= MAX_BREAKTHROUGH}
                    onClick={() => focusedCharId != null && commitState((prev) => upgradeBreakthrough(prev, focusedCharId))}
                    className="px-2 py-0.5 rounded-full text-[9.5px] font-black border transition-all active:scale-95 disabled:opacity-45"
                    style={{
                      backgroundColor: focusedBt >= MAX_BREAKTHROUGH ? 'rgba(16, 185, 129, 0.25)' : 'rgba(212, 175, 55, 0.22)',
                      borderColor: focusedBt >= MAX_BREAKTHROUGH ? '#34d399' : '#f0d484',
                      color: focusedBt >= MAX_BREAKTHROUGH ? '#6ee7b7' : '#f7e6ba',
                    }}
                  >
                    {focusedBt >= MAX_BREAKTHROUGH ? '滿破（5/5）' : `突破 ${focusedBt}/${MAX_BREAKTHROUGH} +`}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </GuofengCard>

      {/* ══════════════════════════════════════════════════════════════════
          下半區：五格 P&D 隊伍編成（1 隊長 ＋ 4 隊員，支援拖放互換與點擊換人）
      ══════════════════════════════════════════════════════════════════ */}
      <GuofengCard variant="panel" className="p-2.5 mb-3 shrink-0">
        <div className="flex items-center justify-between mb-1.5 px-1">
          <div className="flex items-center gap-2 text-[10px] font-black tracking-[0.16em]">
            <span style={{ color: 'var(--gf-gold-bright)' }}>隊長（1）＋ 隊員（4）</span>
            <span className="opacity-65 font-normal" style={{ color: 'var(--text-sub)' }}>
              拖放互換・點擊換將
            </span>
          </div>
          <span className="text-[10px] font-bold font-mono" style={{ color: 'var(--gf-gold-bright)' }}>
            {summary.memberCount}/{PARTY_SIZE} 人
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {slots.map((charId, idx) => {
            const entry = charId != null ? ROSTER_BY_ID[charId] : null;
            const loadout = charId != null ? getCharacterLoadout(partyState, charId) : null;
            const equipCount = loadout
              ? EQUIP_SLOTS_ORDER.filter((s) => Boolean(loadout[s])).length
              : 0;
            const bt = charId != null ? getBreakthroughLevel(partyState, charId) : 0;
            const isLeader = idx === 0;
            const isFocused = focusedSlot === idx;
            const isDropTarget = hoverSlot === idx && drag?.active;
            const isDraggingOrigin = drag?.active && drag.source.kind === 'slot' && drag.source.slotIndex === idx;

            return (
              <div
                key={idx}
                data-party-slot-idx={idx}
                data-testid={`party-slot-${idx}`}
                onPointerDown={(e) => {
                  if (charId != null) beginPointerDrag(e, { kind: 'slot', slotIndex: idx, charId });
                }}
                onClick={() => handleSlotClick(idx)}
                className={`relative flex flex-col items-center p-1 rounded-xl border transition-all cursor-pointer select-none touch-none ${
                  isDraggingOrigin ? 'opacity-35 scale-95' : ''
                }`}
                style={{
                  backgroundColor: isDropTarget
                    ? 'rgba(212, 175, 55, 0.28)'
                    : isFocused
                      ? (isDark ? 'rgba(212, 175, 55, 0.16)' : 'rgba(212, 175, 55, 0.22)')
                      : (isDark ? 'rgba(13, 24, 20, 0.72)' : 'rgba(255, 252, 244, 0.76)'),
                  borderColor: isDropTarget || isFocused
                    ? '#f0d484'
                    : isLeader
                      ? 'rgba(212, 175, 55, 0.65)'
                      : 'var(--panel-border)',
                  boxShadow: isFocused ? '0 0 12px rgba(212, 175, 55, 0.30)' : 'none',
                }}
              >
                <span
                  className="text-[8.5px] font-black tracking-wider mb-0.5"
                  style={{ color: isLeader ? 'var(--gf-gold-bright)' : 'var(--text-sub)' }}
                >
                  {isLeader ? '★ 隊長' : `隊員 ${idx}`}
                </span>
                {entry ? (
                  <>
                    <CharacterSquareTile
                      entry={entry}
                      isLeader={isLeader}
                      equipCount={equipCount}
                      breakthrough={bt}
                      compact
                    />
                    <span
                      className="mt-0.5 text-[10px] font-black truncate w-full text-center"
                      style={{ color: 'var(--text-main)' }}
                    >
                      {entry.name}
                    </span>
                  </>
                ) : (
                  <>
                    <div
                      className="w-full aspect-square rounded-xl border border-dashed flex items-center justify-center text-lg opacity-45"
                      style={{ borderColor: 'var(--gf-card-border)', color: 'var(--text-sub)' }}
                    >
                      ＋
                    </div>
                    <span className="mt-0.5 text-[9.5px] opacity-60" style={{ color: 'var(--text-sub)' }}>
                      空位
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </GuofengCard>

      {/* ── 下半區切換頁籤：隊伍總數值 / 名士武庫 / 四槽裝備庫 ── */}
      <div className="flex items-center gap-1.5 mb-2 shrink-0">
        {(
          [
            { id: 'summary', label: '隊伍總數值' },
            { id: 'roster', label: `名士武庫 (${ownedRoster.length})` },
            { id: 'equip', label: `裝備庫（${EQUIP_SLOT_META[activeEquipSlot].short}）` },
          ] as const
        ).map((tab) => {
          const active = lowerMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`party-lower-tab-${tab.id}`}
              onClick={() => setLowerMode(tab.id)}
              className="flex-1 py-1.5 rounded-xl text-[11px] font-black tracking-wider border transition-all active:scale-95"
              style={{
                background: active ? 'var(--gf-jade-btn-bg)' : 'var(--gf-card-bg)',
                color: active ? 'var(--gf-jade-btn-text)' : 'var(--text-sub)',
                borderColor: active ? '#d4af37' : 'var(--gf-card-border)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ── 下半區主內容 ── */}
      {lowerMode === 'summary' && (
        <GuofengCard variant="panel" className="p-3 space-y-2.5 shrink-0" data-testid="party-summary-panel">
          <div className="grid grid-cols-2 gap-2">
            <div className="gf-card gf-card--inset p-2.5 flex items-center justify-between">
              <span className="text-[10.5px] font-bold" style={{ color: 'var(--text-sub)' }}>全隊總氣血</span>
              <span className="text-[15px] font-black font-mono text-emerald-500">
                {summary.totalHp.toLocaleString()}
              </span>
            </div>
            <div className="gf-card gf-card--inset p-2.5 flex items-center justify-between">
              <span className="text-[10.5px] font-bold" style={{ color: 'var(--text-sub)' }}>全隊總文攻</span>
              <span className="text-[15px] font-black font-mono" style={{ color: 'var(--gf-gold-bright)' }}>
                {summary.totalAtk.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="gf-card gf-card--inset p-2.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-black tracking-wider" style={{ color: 'var(--gf-gold-bright)' }}>
                主將技：{summary.leaderSkill?.name ?? '未設隊長'}
              </span>
              {isGuest && (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/50 border border-emerald-400/40 text-emerald-300 font-bold">
                  遊客全 17 角色開通
                </span>
              )}
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-main)' }}>
              {summary.leaderSkill?.desc ?? '請於上方五格配置隊長以啟動主將技。'}
            </p>
            {summary.synergyNote && (
              <p className="text-[10px] opacity-80 pt-0.5" style={{ color: 'var(--text-sub)' }}>
                ✦ {summary.synergyNote}
              </p>
            )}
          </div>
        </GuofengCard>
      )}

      {lowerMode === 'roster' && (
        <GuofengCard variant="panel" className="p-2.5 space-y-2 shrink-0" data-testid="party-roster-box">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10.5px] font-black" style={{ color: 'var(--gf-gold-bright)' }}>
              點擊或拖入 → 替換【{focusedSlot === 0 ? '隊長位' : `隊員 ${focusedSlot}`}】
            </span>
            {slots[focusedSlot] != null && (
              <button
                type="button"
                onClick={() => commitState((prev) => setSlotCharacter(prev, focusedSlot, null))}
                className="text-[10px] px-2 py-0.5 rounded-full border border-red-400/45 text-red-400 font-bold active:scale-95"
              >
                移出此位
              </button>
            )}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {ownedRoster.map((entry) => {
              const inSlotIdx = slots.indexOf(entry.id);
              const inParty = inSlotIdx >= 0;
              const loadout = getCharacterLoadout(partyState, entry.id);
              const equipCount = EQUIP_SLOTS_ORDER.filter((s) => Boolean(loadout[s])).length;
              const bt = getBreakthroughLevel(partyState, entry.id);

              return (
                <button
                  key={entry.id}
                  type="button"
                  data-testid={`roster-char-${entry.id}`}
                  onPointerDown={(e) => beginPointerDrag(e, { kind: 'roster', charId: entry.id })}
                  onClick={() => {
                    if (suppressClickRef.current) return;
                    commitState((prev) => setSlotCharacter(prev, focusedSlot, entry.id));
                  }}
                  className="relative flex flex-col items-center p-1 rounded-xl border transition-all active:scale-95 touch-none"
                  style={{
                    borderColor: inParty ? '#d4af37' : 'var(--gf-card-inner-border)',
                    backgroundColor: inParty ? 'rgba(212, 175, 55, 0.14)' : 'transparent',
                  }}
                >
                  <CharacterSquareTile
                    entry={entry}
                    isLeader={inSlotIdx === 0}
                    equipCount={equipCount}
                    breakthrough={bt}
                    compact
                  />
                  <span className="mt-0.5 text-[9.5px] font-bold truncate w-full text-center" style={{ color: 'var(--text-main)' }}>
                    {entry.name}
                  </span>
                  {inParty && (
                    <span className="text-[8px] font-black text-amber-400 leading-none">
                      {inSlotIdx === 0 ? '隊長' : `位${inSlotIdx}`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </GuofengCard>
      )}

      {lowerMode === 'equip' && focusedEntry && focusedLoadout && (
        <GuofengCard variant="panel" className="p-2.5 space-y-2 shrink-0" data-testid="party-equip-box">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1">
              {EQUIP_SLOTS_ORDER.map((slot) => {
                const active = activeEquipSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setActiveEquipSlot(slot)}
                    className="px-2.5 py-1 rounded-full text-[10.5px] font-black border transition-all"
                    style={{
                      background: active ? 'var(--gf-gold-metal)' : 'transparent',
                      color: active ? '#14110b' : 'var(--text-sub)',
                      borderColor: active ? '#f7e3a1' : 'var(--gf-card-border)',
                    }}
                  >
                    {EQUIP_SLOT_META[slot].short}・{EQUIP_SLOT_META[slot].label}
                  </button>
                );
              })}
            </div>
            {focusedLoadout[activeEquipSlot] && (
              <button
                type="button"
                onClick={() => commitState((prev) => unequipSlotForCharacter(prev, focusedEntry.id, activeEquipSlot))}
                className="text-[10px] px-2 py-0.5 rounded-full border border-red-400/45 text-red-400 font-bold"
              >
                卸下
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {equipChoices.map((item) => {
              const ownerId = findEquipmentOwner(partyState, item.id);
              const equippedHere = ownerId === focusedEntry.id;
              const ownerEntry = ownerId != null ? ROSTER_BY_ID[ownerId] : null;
              const rarity = EQUIP_RARITY_META[item.rarity];

              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`equip-item-${item.id}`}
                  onClick={() =>
                    commitState((prev) =>
                      equippedHere
                        ? unequipSlotForCharacter(prev, focusedEntry.id, item.slot)
                        : equipItemForCharacter(prev, focusedEntry.id, item.id),
                    )
                  }
                  className="w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-all active:scale-[0.99]"
                  style={{
                    backgroundColor: isDark ? rarity.bgDark : rarity.bgLight,
                    borderColor: equippedHere ? '#f0d484' : `${rarity.color}55`,
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[9.5px] px-1.5 py-0.5 rounded font-black"
                        style={{ backgroundColor: `${rarity.color}28`, color: rarity.color }}
                      >
                        {rarity.label}
                      </span>
                      <span className="text-[12.5px] font-black truncate" style={{ color: 'var(--text-main)' }}>
                        {item.name}
                      </span>
                      <span className="text-[9.5px] opacity-65 truncate" style={{ color: 'var(--text-sub)' }}>
                        {item.sourceChapter}
                      </span>
                    </div>
                    <p className="text-[10px] opacity-75 mt-0.5 truncate" style={{ color: 'var(--text-sub)' }}>
                      {item.flavor}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-[10.5px] font-mono font-black" style={{ color: 'var(--text-main)' }}>
                      +{item.hpBonus} HP / +{item.atkBonus} ATK
                    </div>
                    <div className="text-[9.5px] font-bold mt-0.5" style={{ color: equippedHere ? '#34d399' : 'var(--gf-gold-bright)' }}>
                      {equippedHere
                        ? '已佩戴（點擊卸下）'
                        : ownerEntry
                          ? `現由 ${ownerEntry.name} 佩戴`
                          : '點擊穿戴'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </GuofengCard>
      )}

      {/* 拖放浮空預覽（Portal 至 #root，避免被捲動容器裁切） */}
      {drag?.active && dragGhostEntry && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed z-[100040] pointer-events-none w-14 h-14 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
          style={{ left: drag.x, top: drag.y }}
        >
          <CharacterSquareTile entry={dragGhostEntry} compact />
        </div>,
        document.body,
      )}
    </div>
  );
};

export default React.memo(PartyTab);
