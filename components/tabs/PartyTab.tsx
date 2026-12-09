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
  type PartyRosterEntry,
  type PartyState,
} from '../../src/lib/partySystem';
import { GuofengButton, GuofengCard } from '../ui/GuofengUI';
import { anchorStyle } from '../home/heroUtils';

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
  isFocused?: boolean;
  isDropTarget?: boolean;
}> = ({ entry, isLeader = false, equipCount = 0, breakthrough = 0, compact = false, isFocused = false, isDropTarget = false }) => (
  <div
    className={`relative w-full aspect-square rounded-xl overflow-hidden border transition-all flex items-center justify-center select-none ${
      isDropTarget || isFocused
        ? 'border-[#f0d484] ring-2 ring-[#d4af37]/75'
        : isLeader
          ? 'border-[#d4af37]'
          : 'border-[#d4af37]/45'
    }`}
    style={{
      backgroundColor: '#12211c',
      boxShadow: isDropTarget || isFocused
        ? '0 0 14px rgba(212, 175, 55, 0.55), inset 0 0 0 1px rgba(255, 240, 180, 0.35)'
        : isLeader
          ? '0 2px 8px rgba(212, 175, 55, 0.28), inset 0 0 0 1px rgba(255, 240, 180, 0.22)'
          : '0 2px 6px rgba(0, 0, 0, 0.16)',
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
        style={anchorStyle(entry.avatar, {
          faceH: 0.44,
          eyeY: 0.48,
          faceX: 0,
        })}
        className="z-10 pointer-events-none"
      />
    ) : (
      <div className="relative z-10 flex flex-col items-center justify-center pointer-events-none">
        <span
          className={`${compact ? 'text-[17px]' : 'text-[20px]'} font-black text-[#f5e3ad] leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]`}
          style={{ fontFamily: 'var(--font-body)' }}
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
  const [formationExpanded, setFormationExpanded] = useState(false);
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

  const equipChoices = useMemo(() => {
    const rank: Record<string, number> = { mythic: 5, epic: 4, hero: 3, rare: 2, common: 1 };
    return [...getEquipmentBySlot(activeEquipSlot)].sort(
      (a, b) => (rank[b.rarity] ?? 0) - (rank[a.rarity] ?? 0),
    );
  }, [activeEquipSlot]);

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
        title={item ? `${meta.label}：${item.name}` : meta.emptyHint}
        className="w-[52px] h-[52px] rounded-xl border overflow-hidden relative flex items-center justify-center transition-all active:scale-95 disabled:opacity-40"
        style={{
          backgroundColor: isEditingThis
            ? 'rgba(212, 175, 55, 0.24)'
            : 'rgba(12, 24, 20, 0.82)',
          borderColor: isEditingThis
            ? '#f0d484'
            : rarity
              ? `${rarity.color}aa`
              : 'rgba(212, 175, 55, 0.34)',
          boxShadow: isEditingThis ? '0 0 12px rgba(212, 175, 55, 0.36)' : 'none',
        }}
      >
        {item?.image ? (
          <img
            src={`${import.meta.env.BASE_URL}${item.image}`}
            alt={item.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <span
            className="text-[13px] font-black"
            style={{ color: rarity ? rarity.color : 'rgba(240, 212, 132, 0.65)' }}
          >
            {meta.short}
          </span>
        )}
      </button>
    );
  };

  const dragGhostEntry = drag?.active ? ROSTER_BY_ID[drag.source.charId] : null;

  return (
    <div
      className="flex-1 flex flex-col px-4 pt-2 overflow-hidden tab-slide-active relative"
      style={{ backgroundColor: 'transparent', paddingBottom: 'var(--content-card-bottom-gap, 34px)' }}
      data-testid="party-tab"
    >
      {/* ── 頂部列：三大主頁籤（點將臺／親賢殿／兵甲庫）＋ 豪杰圖鑒 ＋ 重置 ── */}
      <div className="flex items-center justify-between gap-1 min-h-[var(--section-header-h,28px)] mb-2 shrink-0">
        <div className="flex items-center gap-1 min-w-0">
          {(
            [
              { id: 'summary', label: '點將臺' },
              { id: 'roster', label: '親賢殿' },
              { id: 'equip', label: '兵甲庫' },
            ] as const
          ).map((tab) => {
            const active = lowerMode === tab.id;
            return (
              <GuofengButton
                key={tab.id}
                variant={active ? 'confirm' : 'cancel'}
                size="sm"
                data-testid={`party-main-tab-${tab.id}`}
                onClick={() => {
                  if (tab.id === 'summary') {
                    if (lowerMode === 'summary') setFormationExpanded((v) => !v);
                    else {
                      setLowerMode('summary');
                      setFormationExpanded(false);
                    }
                  } else {
                    setLowerMode(tab.id);
                    setFormationExpanded(false);
                  }
                }}
                className="!min-h-[28px] !px-2.5 !py-0.5 !text-[10px] !tracking-[0.08em]"
              >
                {tab.label}
              </GuofengButton>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenCodex && (
            <GuofengButton
              variant="jade"
              size="sm"
              data-testid="party-open-codex"
              onClick={onOpenCodex}
              className="!min-h-[30px] !px-2.5 !py-1 !text-[10px]"
            >
              豪杰圖鑒
            </GuofengButton>
          )}
          <GuofengButton
            variant="cancel"
            size="sm"
            data-testid="party-reset-btn"
            onClick={() => commitState((prev) => resetActivePreset(prev))}
            className="!min-h-[30px] !px-2.5 !py-1 !text-[10px]"
          >
            重置
          </GuofengButton>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          上半區：原江湖全幅山水實景預覽舞台整體移入行陣頁
          （日／夜山水底圖 ＋ 左右切換出戰名士 ＋ 中央呼吸立繪 ＋ 四件裝備槽 ＋ 突破資訊）
      ══════════════════════════════════════════════════════════════════ */}
      <GuofengCard
        variant="elevated"
        className={`transition-all duration-300 ease-out overflow-hidden ${
          lowerMode === 'summary' && formationExpanded
            ? 'max-h-0 opacity-0 mb-0 pointer-events-none border-0'
            : 'mb-2.5 flex-1 min-h-[240px] opacity-100'
        }`}
        data-testid="party-hero-preview-stage"
      >
        <div
          className="relative h-full min-h-[240px] flex flex-col justify-between overflow-hidden"
          style={{
            backgroundColor: '#0e1916',
            backgroundImage: `url('${import.meta.env.BASE_URL}resources/ui/kit/party-command-tent.webp')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center bottom',
            backgroundRepeat: 'no-repeat',
          }}
        >
          {/* 中央大型呼吸立繪層（不疊加舊背景圖；以 anchorStyle 依各角色眼高／臉寬精準校準站位） */}
          <div className="absolute inset-x-0 bottom-[52px] top-0 z-[8] pointer-events-none overflow-hidden">
            {focusedEntry ? (
              focusedEntry.avatar ? (
                <img
                  src={focusedEntry.avatar}
                  alt={focusedEntry.name}
                  draggable={false}
                  style={anchorStyle(focusedEntry.avatar, {
                    faceH: 0.16,
                    eyeY: 0.30,
                    faceX: 0,
                  })}
                  className="drop-shadow-[0_14px_24px_rgba(0,0,0,0.58)] animate-[heroBreath_4.2s_ease-in-out_infinite]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="w-28 h-28 rounded-full border-2 border-[#d4af37]/65 bg-[#12261f]/85 flex flex-col items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.3)]">
                    <span
                      className="text-[42px] font-black text-[#f5e3ad] leading-none"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {focusedEntry.name.slice(0, 1)}
                    </span>
                    <span className="text-[9.5px] text-[#e5dcc5]/85 mt-1">{focusedEntry.tags[0] ?? '名士'}</span>
                  </div>
                </div>
              )
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-[#e5dcc5]/75 text-center px-4">
                點擊下方隊伍格配置豪杰
              </div>
            )}
          </div>

          <div
            className="absolute inset-0 z-[9] pointer-events-none"
            style={{
              background: isDark
                ? 'linear-gradient(180deg, transparent 0%, transparent 56%, rgba(8,18,15,0.92) 100%)'
                : 'linear-gradient(180deg, transparent 0%, transparent 58%, rgba(16,28,23,0.86) 100%)',
            }}
            aria-hidden="true"
          />

          {/* 預覽主體控制層：左（帽／衣）＋ 左右切將箭頭 ＋ 右（武／寶） */}
          <div className="relative z-10 px-2.5 pt-3 pb-2 flex-1 flex items-center justify-between gap-1.5">
            <div className="flex flex-col gap-2 z-20">
              {LEFT_EQUIP_SLOTS.map(renderEquipPill)}
            </div>

            <div className="flex-1 flex items-center justify-between px-0.5 pointer-events-none">
              <button
                type="button"
                aria-label="上一位隊員"
                onClick={() => setFocusedSlot((s) => (s + PARTY_SIZE - 1) % PARTY_SIZE)}
                className="home-arrow home-focus pointer-events-auto !w-7 !h-7"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
              </button>
              <button
                type="button"
                aria-label="下一位隊員"
                onClick={() => setFocusedSlot((s) => (s + 1) % PARTY_SIZE)}
                className="home-arrow home-focus pointer-events-auto !w-7 !h-7"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
              </button>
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
                    <span
                      className="text-[16px] font-black tracking-[0.14em] text-[#fbf2d8]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {focusedEntry.name}
                    </span>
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
                  <GuofengButton
                    variant="cancel"
                    size="sm"
                    data-testid="hero-breakthrough-btn"
                    disabled
                    title="突破系統將於正式版開放（1–5 破消耗機緣，不影響闖關 12 秒計分）"
                    className="!min-h-[24px] !px-2.5 !py-0.5 !text-[9px] !tracking-wider"
                  >
                    突破 {focusedBt}/{MAX_BREAKTHROUGH}（暫未開放）
                  </GuofengButton>
                </div>
              </div>
            </div>
          )}
        </div>
      </GuofengCard>

      {/* ══════════════════════════════════════════════════════════════════
          點將臺：皇室戰爭疊層索引 Folder（隊伍 1–5，2–5 鎖定）＋ 隊伍編成 ＋ 總數值融合
      ══════════════════════════════════════════════════════════════════ */}
      {lowerMode === 'summary' && (
        <div
          className={`shrink-0 transition-all duration-300 ease-out ${
            formationExpanded ? 'flex-1 min-h-0 flex flex-col mb-0' : 'mb-2'
          }`}
          data-testid="party-summary-panel"
        >
          <div className="flex items-end gap-1 px-1.5 relative z-10">
            {[1, 2, 3, 4, 5].map((teamNum) => {
              const isOpen = teamNum === 1;
              return (
                <button
                  key={teamNum}
                  type="button"
                  disabled={!isOpen}
                  data-testid={`party-folder-tab-${teamNum}`}
                  onClick={() => {
                    if (isOpen) {
                      commitState((prev) => setActivePreset(prev, 0));
                      setFocusedSlot(0);
                    }
                  }}
                  className={`px-3 py-1 rounded-t-lg border border-b-0 text-[10px] font-black tracking-wider transition-all ${
                    isOpen
                      ? 'bg-[#1a1510]/95 text-[#f0d484] border-[#d4af37]/70 -mb-[1px] pb-1.5 shadow-[0_-2px_8px_rgba(212,175,55,0.18)]'
                      : 'bg-[#0e0b08]/65 text-white/35 border-[#b08c3a]/25 cursor-not-allowed'
                  }`}
                >
                  {isOpen ? `隊伍 ${teamNum}` : `🔒 ${teamNum}`}
                </button>
              );
            })}
          </div>

          <GuofengCard variant="panel" className="px-2.5 py-2.5 rounded-tl-none" data-testid="party-formation-card">
            <div className="grid grid-cols-5 gap-1.5 pb-2.5 mb-2 border-b border-[#b08c3a]/25">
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
                    className={`relative flex flex-col items-center gap-0.5 transition-all cursor-pointer select-none touch-none ${
                      isDraggingOrigin ? 'opacity-35 scale-95' : ''
                    }`}
                  >
                    {entry ? (
                      <>
                        <div className={`w-full rounded-xl ${isLeader ? 'ring-2 ring-[#f0d484] shadow-[0_0_10px_rgba(240,212,132,0.35)]' : ''}`}>
                          <CharacterSquareTile
                            entry={entry}
                            isLeader={isLeader}
                            equipCount={equipCount}
                            breakthrough={bt}
                            isFocused={isFocused}
                            isDropTarget={isDropTarget}
                            compact
                          />
                        </div>
                        <span
                          className="mt-0.5 text-[10px] font-black truncate w-full text-center leading-tight"
                          style={{ color: isLeader ? 'var(--gf-gold-bright)' : 'var(--text-main)' }}
                        >
                          {entry.name}
                        </span>
                      </>
                    ) : (
                      <>
                        <div
                          className={`w-full aspect-square rounded-xl border border-dashed flex items-center justify-center text-lg transition-all ${
                            isDropTarget || isFocused ? 'opacity-90 border-[#f0d484] ring-2 ring-[#d4af37]/60' : 'opacity-45'
                          } ${isLeader ? 'ring-2 ring-[#f0d484]' : ''}`}
                          style={{
                            borderColor: isDropTarget || isFocused ? '#f0d484' : 'var(--gf-card-border)',
                            backgroundColor: isDark ? 'rgba(13, 24, 20, 0.45)' : 'rgba(255, 252, 244, 0.55)',
                            color: 'var(--text-sub)',
                          }}
                        >
                          ＋
                        </div>
                        <span className="mt-0.5 text-[9.5px] opacity-60 leading-tight" style={{ color: 'var(--text-sub)' }}>
                          空位
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 pb-1.5 mb-1.5 border-b border-[#b08c3a]/20">
              <div className="flex items-baseline justify-between pr-3 border-r border-[#b08c3a]/25">
                <span className="text-[10.5px] font-bold" style={{ color: 'var(--text-sub)' }}>全隊總氣血</span>
                <span className="text-[15px] font-black font-mono text-emerald-600 dark:text-emerald-400">
                  {summary.totalHp.toLocaleString()}
                </span>
              </div>
              <div className="flex items-baseline justify-between pl-3">
                <span className="text-[10.5px] font-bold" style={{ color: 'var(--text-sub)' }}>全隊總文攻</span>
                <span className="text-[15px] font-black font-mono" style={{ color: 'var(--gf-gold-bright)' }}>
                  {summary.totalAtk.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black tracking-wider" style={{ color: 'var(--gf-gold-bright)' }}>
                  主將技：{summary.leaderSkill?.name ?? '未設隊長'}
                </span>
              </div>
              <p className="text-[10.5px] leading-relaxed" style={{ color: 'var(--text-main)' }}>
              {summary.leaderSkill?.desc ?? '請於上方五格配置隊長以啟動主將技。'}
            </p>
            {summary.synergyNote && (
              <p className="text-[10px] opacity-75 pt-0.5" style={{ color: 'var(--text-sub)' }}>
                ✦ {summary.synergyNote}
              </p>
            )}
            </div>
          </GuofengCard>

          {formationExpanded && (
            <GuofengCard
              variant="panel"
              className="mt-2 p-2.5 flex-1 min-h-0 flex flex-col overflow-hidden"
              data-testid="party-expanded-roster"
            >
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar grid grid-cols-5 gap-1.5 content-start pr-0.5">
                {ownedRoster.map((entry) => {
                  const inSlotIdx = slots.indexOf(entry.id);
                  const loadout = getCharacterLoadout(partyState, entry.id);
                  const eqCount = EQUIP_SLOTS_ORDER.filter((s) => Boolean(loadout[s])).length;
                  const bt = getBreakthroughLevel(partyState, entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onPointerDown={(e) => beginPointerDrag(e, { kind: 'roster', charId: entry.id })}
                      onClick={() => {
                        if (suppressClickRef.current) return;
                        commitState((prev) => setSlotCharacter(prev, focusedSlot, entry.id));
                      }}
                      className="flex flex-col items-center gap-0.5 transition-all select-none touch-none active:scale-95"
                    >
                      <CharacterSquareTile
                        entry={entry}
                        isLeader={inSlotIdx === 0}
                        equipCount={eqCount}
                        breakthrough={bt}
                        isFocused={focusedCharId === entry.id}
                        compact
                      />
                      <span className="text-[10px] font-black truncate w-full text-center leading-tight" style={{ color: 'var(--text-main)' }}>
                        {entry.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </GuofengCard>
          )}
        </div>
      )}

      {lowerMode === 'roster' && (
        <GuofengCard variant="panel" className="p-2.5 flex-1 min-h-0 flex flex-col overflow-hidden" data-testid="party-roster-box">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10.5px] font-black" style={{ color: 'var(--gf-gold-bright)' }}>
              點擊或拖入 → 替換【{focusedSlot === 0 ? '隊長位' : `隊員 ${focusedSlot}`}】
            </span>
            {slots[focusedSlot] != null && (
              <GuofengButton
                variant="danger"
                size="sm"
                onClick={() => commitState((prev) => setSlotCharacter(prev, focusedSlot, null))}
                className="!px-2.5 !py-0.5 !text-[10px]"
              >
                移出此位
              </GuofengButton>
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
        <GuofengCard variant="panel" className="p-2.5 flex-1 min-h-0 flex flex-col overflow-hidden" data-testid="party-equip-box">
          <div className="flex items-center justify-between gap-2 mb-3 shrink-0 px-0.5">
            <div className="flex items-center gap-1 flex-wrap">
              {EQUIP_SLOTS_ORDER.map((slot) => {
                const active = activeEquipSlot === slot;
                return (
                  <GuofengButton
                    key={slot}
                    variant={active ? 'confirm' : 'cancel'}
                    size="sm"
                    onClick={() => setActiveEquipSlot(slot)}
                    className="!min-h-[28px] !px-2.5 !py-0.5 !text-[10px] !tracking-wider"
                  >
                    {EQUIP_SLOT_META[slot].short}・{EQUIP_SLOT_META[slot].label}
                  </GuofengButton>
                );
              })}
            </div>
            {focusedLoadout[activeEquipSlot] && (
              <GuofengButton
                variant="danger"
                size="sm"
                onClick={() => commitState((prev) => unequipSlotForCharacter(prev, focusedEntry.id, activeEquipSlot))}
                className="!px-2.5 !py-0.5 !text-[10px]"
              >
                卸下
              </GuofengButton>
            )}
          </div>

          <div className="space-y-1.5">
            {equipChoices.map((item) => {
              const ownerId = findEquipmentOwner(partyState, item.id);
              const equippedHere = ownerId === focusedEntry.id;
              const ownerEntry = ownerId != null ? ROSTER_BY_ID[ownerId] : null;
              const rarity = EQUIP_RARITY_META[item.rarity];
              const rarityColor = isDark ? rarity.color : (rarity.colorLight ?? rarity.color);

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
                    borderColor: equippedHere ? '#f0d484' : `${rarityColor}55`,
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={`${import.meta.env.BASE_URL}${item.image}`}
                      alt={item.name}
                      className="w-11 h-11 rounded-lg object-cover border shrink-0"
                      style={{ borderColor: `${rarityColor}66` }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[9.5px] px-1.5 py-0.5 rounded font-black"
                          style={{ backgroundColor: `${rarityColor}24`, color: rarityColor }}
                        >
                          {rarity.label}
                        </span>
                        <span className="text-[12.5px] font-black truncate" style={{ color: 'var(--text-main)' }}>
                          {item.name}
                        </span>
                        <span className="text-[9.5px] opacity-65 truncate" style={{ color: 'var(--text-sub)' }}>
                          {item.setName}
                        </span>
                      </div>
                      <p className="text-[10px] opacity-75 mt-0.5 truncate" style={{ color: 'var(--text-sub)' }}>
                        {item.flavor}
                      </p>
                    </div>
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
