import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CharacterAvatarTile } from '../CharacterAvatarTile';
import { CHARACTER_DETAILS } from '../../data/characters';
import {
  EQUIP_RARITY_META,
  EQUIP_SLOT_META,
  EQUIP_SLOTS_ORDER,
  EQUIPMENT_BY_ID,
  getEquipmentBySlot,
  type EquipmentItem,
  type EquipSlot,
} from '../../data/equipment';
import { watchAuthState } from '../../src/lib/firebase';
import {
  MAX_BREAKTHROUGH,
  PARTY_SIZE,
  ROSTER_BY_ID,
  computeCharacterStats,
  computePartySummary,
  emptyLoadout,
  equipItemForCharacter,
  findEquipmentOwner,
  getBreakthroughLevel,
  getCharacterLoadout,
  getOwnedPartyRoster,
  loadPartyState,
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
import { ANIMATED_PORTRAITS, anchorStyleForAnchor, portraitKey } from '../../data/portraits';
import { createRafCoalescer } from '../../src/lib/rafCoalescer';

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

const equipmentImageUrl = (imagePath: string) => {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
  return `${base}${imagePath.replace(/^\/+/, '')}`;
};

const EquipmentArtwork: React.FC<{ item: EquipmentItem; className: string }> = ({ item, className }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [item.image]);
  if (failed) {
    return (
      <div role="img" aria-label={`${item.name}圖片暫不可用`} className={`${className} flex items-center justify-center bg-[#18231f] text-[#f0d484] text-[12px] font-black`}>
        {item.name.slice(0, 1)}
      </div>
    );
  }
  return <img src={equipmentImageUrl(item.image)} alt={item.name} draggable={false} decoding="async" onError={() => setFailed(true)} className={className} />;
};

const AVATAR_FRAME_DAY = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_gold_day.webp`;
const AVATAR_FRAME_NIGHT = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_gold_night.webp`;
const AVATAR_FRAME_LEADER_DAY = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_leader_day.webp`;
const AVATAR_FRAME_LEADER_NIGHT = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_leader_night.webp`;
const TAG_LOGO_BY_CHAR: Readonly<Record<string, string>> = {
  '魏': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_wei_phoenix.webp`,
  '蜀': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_shu_dragon.webp`,
  '吳': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_wu_tiger.webp`,
  '王': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_wang_crown.webp`,
};

const CharacterSquareTile: React.FC<{
  entry: PartyRosterEntry;
  isLeader?: boolean;
  isDark?: boolean;
  equipCount?: number;
  breakthrough?: number;
  compact?: boolean;
  showMetadata?: boolean;
  isFocused?: boolean;
  isDropTarget?: boolean;
  tileBackgroundColor?: string;
}> = ({ entry, isLeader = false, isDark = false, breakthrough = 0, compact = false, showMetadata = true, isFocused = false, isDropTarget = false, tileBackgroundColor = '#12211c' }) => (
  <CharacterAvatarTile
    id={entry.id}
    name={entry.name}
    avatar={entry.avatar}
    bg={entry.bg}
    bgPos={entry.bgPos}
    tags={entry.tags}
    isLeader={isLeader}
    isDark={isDark}
    breakthrough={breakthrough}
    compact={compact}
    showMetadata={showMetadata}
    isFocused={isFocused}
    isDropTarget={isDropTarget}
    tileBackgroundColor={tileBackgroundColor}
  />
);

const sanitizePartyStateForDisplay = (state: PartyState): PartyState => {
  const presets = state.presets.map((preset) => ({
    ...preset,
    slots: preset.slots.map((cid) => (cid != null && ROSTER_BY_ID[cid]?.avatar ? cid : null)) as PartyState['presets'][number]['slots'],
  }));
  const equipmentByChar: PartyState['equipmentByChar'] = {};
  for (const [key, loadout] of Object.entries(state.equipmentByChar)) {
    const cid = Number(key);
    equipmentByChar[cid] = ROSTER_BY_ID[cid]?.avatar ? loadout : emptyLoadout();
  }
  return { ...state, presets, equipmentByChar };
};

function renderSkillDescWithBreakthrough(desc: string, bt: number, isDark: boolean): React.ReactNode {
  const tier = Math.max(0, Math.min(5, Math.floor(bt)));
  const parts = desc.split(/(\d+(?:\.\d+)?(?:／\d+(?:\.\d+)?){5})/g);
  return parts.map((part, idx) => {
    if (!/^\d+(?:\.\d+)?(?:／\d+(?:\.\d+)?){5}$/.test(part)) {
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    }
    const vals = part.split("／");
    return (
      <React.Fragment key={idx}>
        {vals.map((v, vi) => (
          <React.Fragment key={vi}>
            {vi > 0 && "／"}
            {vi === tier ? (
              <strong style={{ color: isDark ? "#f0d484" : "#9c6d14", fontWeight: 900 }}>{v}</strong>
            ) : (
              v
            )}
          </React.Fragment>
        ))}
      </React.Fragment>
    );
  });
}

const PartyTab: React.FC<PartyTabProps> = ({ theme, onOpenCodex }) => {
  const [partyState, setPartyState] = useState<PartyState>(() => sanitizePartyStateForDisplay(loadPartyState()));
  const [isGuest, setIsGuest] = useState(false);
  /** 當前聚焦預覽的隊伍槽位（0..4），預設 0（隊長） */
  const [focusedSlot, setFocusedSlot] = useState<number>(0);
  /** 下半區抽屜狀態：summary＝隊伍總數值與主將技；roster＝擁有角色武庫；equip＝四件裝備庫 */
  const [lowerMode, setLowerMode] = useState<'summary' | 'roster' | 'equip'>('summary');
  const [activeEquipSlot, setActiveEquipSlot] = useState<EquipSlot>('helm');
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null);
  const [selectedEquipmentSource, setSelectedEquipmentSource] = useState<'stage' | 'inventory' | null>(null);
  const [drag, setDrag] = useState<DragSession | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);
  const [failedHeroImage, setFailedHeroImage] = useState<string | null>(null);
  const [stageExitHeight, setStageExitHeight] = useState<number | null>(null);
  const [selectedRosterSkillId, setSelectedRosterSkillId] = useState<number | null>(null);
  const [stageSlideDirection, setStageSlideDirection] = useState<-1 | 0 | 1>(0);

  const dragRef = useRef<DragSession | null>(null);
  const hoverSlotRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const rosterSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const wheelCooldownRef = useRef<number>(0);
  const stageSlotRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const isDark = theme === 'dark';
  const emptySlotStyle: React.CSSProperties = isDark
    ? {
        borderColor: 'rgba(212, 175, 55, 0.36)',
        backgroundColor: 'rgba(5, 11, 9, 0.62)',
        boxShadow: 'inset 0 1px 4px rgba(0, 0, 0, 0.48)',
      }
    : {
        borderColor: 'rgba(154, 120, 56, 0.46)',
        backgroundColor: 'rgba(176, 148, 102, 0.17)',
        boxShadow: 'inset 0 1px 3px rgba(92, 68, 28, 0.08)',
      };

  useEffect(() => watchAuthState((s) => {
    setIsGuest(s.status === 'guest' || s.isGuest === true);
  }), []);

  const ownedRoster = useMemo(
    () => getOwnedPartyRoster(isGuest).filter((entry) => Boolean(entry.avatar)),
    [isGuest],
  );

  const commitState = (updater: (prev: PartyState) => PartyState) => {
    setPartyState((prev) => {
      const next = updater(prev);
      savePartyState(next);
      return next;
    });
  };

  const activePreset = partyState.presets[partyState.activePreset] ?? partyState.presets[0];
  const slots = activePreset.slots;

  const rosterEntries = useMemo(
    () => ownedRoster.filter((entry) => !slots.includes(entry.id)),
    [ownedRoster, slots],
  );

  const summary = useMemo(
    () => computePartySummary(slots, partyState.equipmentByChar, partyState.breakthroughByChar),
    [slots, partyState.equipmentByChar, partyState.breakthroughByChar],
  );

  const displaySynergyNote = summary.synergyNote?.includes('鎮陣中') ? null : summary.synergyNote;

  // 聚焦預覽角色：優先取 focusedSlot 上的角色，若該槽為空則取主將或首位上陣角色
  const focusedCharId =
    slots[focusedSlot] ??
    slots[0] ??
    slots.find((cid): cid is number => cid !== null) ??
    null;
  const focusedEntry = focusedCharId != null ? ROSTER_BY_ID[focusedCharId] : null;
  const stageAvatarSrc = focusedEntry?.id === 3
    ? `${import.meta.env.BASE_URL}resources/avatar/liu_zong_yuan/liu_zong_yuan_battle.webp`
    : focusedEntry?.avatar;
  const focusedDetail = focusedCharId != null ? CHARACTER_DETAILS[focusedCharId] : null;
  const focusedLoadout = focusedCharId != null ? getCharacterLoadout(partyState, focusedCharId) : null;
  const focusedBt = focusedCharId != null ? getBreakthroughLevel(partyState, focusedCharId) : 0;
  const focusedStats = useMemo(() => {
    if (focusedCharId == null || !focusedLoadout) return null;
    return computeCharacterStats(focusedCharId, focusedLoadout, focusedBt);
  }, [focusedCharId, focusedLoadout, focusedBt]);

  const equipChoices = useMemo(() => {
    const rank: Record<string, number> = { mythic: 5, epic: 4, hero: 3, rare: 2, common: 1 };
    return getEquipmentBySlot(activeEquipSlot)
      .filter((item) => findEquipmentOwner(partyState, item.id) == null)
      .sort((a, b) => (rank[b.rarity] ?? 0) - (rank[a.rarity] ?? 0));
  }, [activeEquipSlot, partyState]);
  const selectedEquipment = selectedEquipmentId != null ? EQUIPMENT_BY_ID[selectedEquipmentId] ?? null : null;
  const selectedRosterSkill = selectedRosterSkillId != null ? ROSTER_BY_ID[selectedRosterSkillId] ?? null : null;
  const selectedRosterActiveSkills = selectedRosterSkill ? CHARACTER_DETAILS[selectedRosterSkill.id]?.activeSkills ?? [] : [];
  const activeSkillTextLength = selectedRosterActiveSkills.reduce((length, skill) => length + skill.name.length + skill.desc.length, 0);
  const activeSkillFontSize = Math.max(5.5, Math.min(10.5, Math.sqrt((70 * 280) / (1.2 * Math.max(activeSkillTextLength, 1)))));

  const closeEquipmentDetails = () => {
    setSelectedEquipmentId(null);
    setSelectedEquipmentSource(null);
  };

  const returnToFormation = () => {
    closeEquipmentDetails();
    setLowerMode('summary');
  };

  const renderEquipmentDetails = (presentation: 'stage' | 'inventory') => {
    if (!selectedEquipment || !focusedEntry) return null;
    const isStage = presentation === 'stage';
    const isEquippedOnFocused = findEquipmentOwner(partyState, selectedEquipment.id) === focusedEntry.id;
    const panelContent = (
      <div
        className="flex h-full min-h-0 flex-col gap-2 p-2.5"
        style={{ backgroundColor: isDark ? 'rgba(13, 25, 21, 0.98)' : 'rgba(255, 251, 239, 0.98)' }}
        role="dialog"
        aria-modal="false"
        aria-label={`${selectedEquipment.name}裝備資訊`}
      >
        <div className={`flex shrink-0 items-center ${isStage ? 'gap-2.5' : 'gap-3'}`}>
          <div
            className={`shrink-0 overflow-hidden rounded-xl border border-[#d4af37]/55 ${isStage ? 'h-[52px] w-[52px]' : 'h-[56px] w-[56px]'}`}
            style={{ backgroundColor: '#121816' }}
          >
            <EquipmentArtwork item={selectedEquipment} className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-black leading-tight" style={{ color: 'var(--gf-gold-bright)' }}>{selectedEquipment.name}</div>
            <div className="mt-1 text-[11px] leading-snug opacity-75" style={{ color: 'var(--text-sub)' }}>
              {selectedEquipment.setName}
            </div>
            <div className="mt-0.5 text-[10px] leading-snug opacity-55" style={{ color: 'var(--text-sub)' }}>
              {selectedEquipment.sourceChapter}
            </div>
          </div>
          <button
            type="button"
            aria-label="關閉裝備資訊"
            onClick={closeEquipmentDetails}
            className="flex h-7 w-7 shrink-0 self-start items-center justify-center rounded-full border border-[#b08c3a]/35 text-sm"
            style={{ color: 'var(--text-sub)' }}
          >
            ×
          </button>
        </div>
        <p className={`shrink-0 ${isStage ? 'text-[11px]' : 'text-[12px]'} leading-relaxed`} style={{ color: 'var(--text-main)' }}>
          {selectedEquipment.flavor}
        </p>
        {isStage ? (
          <div className="mt-auto flex shrink-0 flex-col gap-2 pt-0.5">
            <div className="flex items-center gap-3 whitespace-nowrap rounded-xl border border-[#b08c3a]/25 px-3 py-1.5 text-[11.5px] font-bold">
              <span className="whitespace-nowrap" style={{ color: 'var(--text-sub)' }}>氣血 <strong className="font-num text-emerald-500">+{selectedEquipment.hpBonus}</strong></span>
              <span className="whitespace-nowrap" style={{ color: 'var(--text-sub)' }}>文攻 <strong className="font-num" style={{ color: 'var(--gf-gold-bright)' }}>+{selectedEquipment.atkBonus}</strong></span>
            </div>
            <div className="flex shrink-0 items-center justify-end gap-2">
              {isEquippedOnFocused ? (
                <GuofengButton
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    commitState((prev) => unequipSlotForCharacter(prev, focusedEntry.id, selectedEquipment.slot));
                    closeEquipmentDetails();
                  }}
                  className="!px-3 !py-1 !text-[11px] !whitespace-nowrap"
                >
                  卸下
                </GuofengButton>
              ) : (
                <GuofengButton
                  variant="confirm"
                  size="sm"
                  onClick={() => commitState((prev) => equipItemForCharacter(prev, focusedEntry.id, selectedEquipment.id))}
                  className="!px-3 !py-1 !text-[11px] !whitespace-nowrap"
                >
                  裝備
                </GuofengButton>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-auto flex shrink-0 items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-3 whitespace-nowrap rounded-xl border border-[#b08c3a]/25 px-3 py-1.5 text-[11.5px] font-bold">
              <span className="whitespace-nowrap" style={{ color: 'var(--text-sub)' }}>氣血 <strong className="font-num text-emerald-500">+{selectedEquipment.hpBonus}</strong></span>
              <span className="whitespace-nowrap" style={{ color: 'var(--text-sub)' }}>文攻 <strong className="font-num" style={{ color: 'var(--gf-gold-bright)' }}>+{selectedEquipment.atkBonus}</strong></span>
            </div>
            <div className="flex shrink-0 gap-2">
              <GuofengButton
                variant="danger"
                size="sm"
                disabled={!isEquippedOnFocused}
                onClick={() => {
                  commitState((prev) => unequipSlotForCharacter(prev, focusedEntry.id, selectedEquipment.slot));
                  closeEquipmentDetails();
                }}
                className="!px-3 !py-1 !text-[11px] !whitespace-nowrap"
              >
                卸下
              </GuofengButton>
              <GuofengButton
                variant="confirm"
                size="sm"
                disabled={isEquippedOnFocused}
                onClick={() => commitState((prev) => equipItemForCharacter(prev, focusedEntry.id, selectedEquipment.id))}
                className="!px-3 !py-1 !text-[11px] !whitespace-nowrap"
              >
                裝備
              </GuofengButton>
            </div>
          </div>
        )}
      </div>
    );

    if (isStage) {
      const side = LEFT_EQUIP_SLOTS.includes(selectedEquipment.slot) ? 'left' : 'right';
      return (
        <div
          className="absolute top-1/2 z-[30] w-[min(64%,240px)] -translate-y-1/2 overflow-hidden rounded-xl border border-[#d4af37]/70 shadow-[0_12px_36px_rgba(0,0,0,0.62)]"
          style={{ [side]: '78px', maxHeight: '82%' } as React.CSSProperties}
          data-testid="stage-equipment-detail"
        >
          {panelContent}
        </div>
      );
    }

    return (
      <div className="h-full min-h-0 w-full overflow-hidden rounded-xl" data-testid="equipment-detail-overlay">
        {panelContent}
      </div>
    );
  };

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

    const updateHoverTarget = (x: number, y: number) => {
      const els = document.elementsFromPoint(x, y);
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

    const dragFrame = createRafCoalescer<DragSession>(
      updated => {
        if (!dragRef.current?.active) return;
        setDrag(updated);
        updateHoverTarget(updated.x, updated.y);
      },
      callback => window.requestAnimationFrame(() => callback()),
      frameId => window.cancelAnimationFrame(frameId),
    );

    const handleMove = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dx = ev.clientX - cur.startX;
      const dy = ev.clientY - cur.startY;
      if (!cur.active && Math.hypot(dx, dy) < 8) return;

      if (cur.source.kind === 'slot' && dy < -48 && Math.abs(dy) > Math.abs(dx) * 1.2) {
        const swipe = { ...cur, x: ev.clientX, y: ev.clientY, active: false };
        dragRef.current = swipe;
        dragFrame.cancel();
        setDrag(null);
        hoverSlotRef.current = null;
        setHoverSlot(null);
        return;
      }

      const updated: DragSession = { ...cur, x: ev.clientX, y: ev.clientY, active: true };
      dragRef.current = updated;
      dragFrame.push(updated);
    };

    const handleUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      dragFrame.cancel();

      const cur = dragRef.current;
      if (cur?.active) updateHoverTarget(ev.clientX, ev.clientY);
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
          focusStageSlot(targetSlot);
        }
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleUp, { once: true });
    window.addEventListener('pointercancel', handleUp, { once: true });
  };

  const enterRosterMode = () => {
    const stage = stageRef.current;
    if (stage) {
      const stageHeight = stage.offsetHeight;
      if (stageHeight > 0) setStageExitHeight(stageHeight);
    }
    setSelectedRosterSkillId(null);
    setLowerMode('roster');
  };

  const occupiedSlotIndices = useMemo(
    () => slots.map((cid, idx) => (cid != null ? idx : -1)).filter((idx) => idx >= 0),
    [slots],
  );
  const activeStageSlotIdx = slots[focusedSlot] != null ? focusedSlot : (occupiedSlotIndices[0] ?? 0);
  const activeOccupiedPos = occupiedSlotIndices.indexOf(activeStageSlotIdx);
  const canGoPrev = activeOccupiedPos > 0;
  const canGoNext = activeOccupiedPos >= 0 && activeOccupiedPos < occupiedSlotIndices.length - 1;

  const focusStageSlot = (slotIdx: number, direction?: -1 | 1) => {
    const normalized = (slotIdx + PARTY_SIZE) % PARTY_SIZE;
    const inferredDirection: -1 | 0 | 1 = normalized === focusedSlot ? 0 : normalized > focusedSlot ? 1 : -1;
    setStageSlideDirection(direction ?? inferredDirection);
    setFocusedSlot(normalized);
  };

  const stepStageSlot = (delta: -1 | 1) => {
    const nextPos = activeOccupiedPos + delta;
    if (nextPos < 0 || nextPos >= occupiedSlotIndices.length) return;
    focusStageSlot(occupiedSlotIndices[nextPos], delta);
  };

  const showRosterSkill = (charId: number) => {
    setSelectedRosterSkillId(charId);
  };

  const handleSlotClick = (slotIdx: number) => {
    if (suppressClickRef.current) return;
    focusStageSlot(slotIdx);
    const charId = slots[slotIdx];
    if (charId != null) showRosterSkill(charId);
    else {
      setSelectedRosterSkillId(null);
      enterRosterMode();
    }
  };

  const handleRosterClick = (charId: number) => {
    if (suppressClickRef.current) return;
    if (slots.includes(charId)) showRosterSkill(charId);
  };

  const handleEquipSlotClick = (slot: EquipSlot, itemId: string | null) => {
    if (focusedCharId == null) return;
    setSelectedRosterSkillId(null);
    setActiveEquipSlot(slot);
    const item = itemId ? EQUIPMENT_BY_ID[itemId] : null;
    if (item) {
      setLowerMode('equip');
      setSelectedEquipmentId(item.id);
      setSelectedEquipmentSource('stage');
      return;
    }
    closeEquipmentDetails();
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
        onClick={() => handleEquipSlotClick(slot, itemId)}
        disabled={focusedCharId == null}
        title={item ? `${meta.label}：${item.name}` : meta.emptyHint}
        className="w-[60px] h-[60px] rounded-xl border overflow-hidden relative flex items-center justify-center transition-all active:scale-95 disabled:opacity-40"
        style={{
          background: item?.image
            ? (isEditingThis ? 'rgba(212, 175, 55, 0.24)' : 'rgba(12, 24, 20, 0.82)')
            : (isEditingThis
                ? 'rgba(212, 175, 55, 0.24)'
                : 'radial-gradient(circle at 50% 45%, rgba(212, 175, 55, 0.10) 0%, rgba(10, 20, 16, 0.86) 80%)'),
          borderColor: isEditingThis
            ? '#f0d484'
            : rarity
              ? `${rarity.color}aa`
              : 'rgba(212, 175, 55, 0.34)',
          boxShadow: isEditingThis ? '0 0 12px rgba(212, 175, 55, 0.36)' : 'none',
        }}
      >
        {item?.image ? (
          <EquipmentArtwork item={item} className="w-full h-full object-cover" />
        ) : (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3.5px] rounded-[9px] border border-[#d4af37]/22"
            />
            <span
              className="text-[14px] font-black tracking-widest drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
              style={{
                color: rarity ? rarity.color : 'rgba(240, 212, 132, 0.58)',
                fontFamily: 'var(--font-display)',
              }}
            >
              {meta.short}
            </span>
          </>
        )}
      </button>
    );
  };

  const dragGhostEntry = drag?.active ? ROSTER_BY_ID[drag.source.charId] : null;
  const stageCollapsed = lowerMode === 'roster';

  return (
    <div
      className="flex-1 flex flex-col px-4 pt-2 overflow-hidden tab-slide-active relative"
      style={{ backgroundColor: 'transparent', paddingBottom: 'var(--content-card-bottom-gap, 34px)' }}
      data-testid="party-tab"
    >
      {/* ── 頂部列：點將臺／兵甲庫＋豪杰圖鑒 ── */}
      <div className="relative z-40 flex items-center justify-between gap-1 min-h-[var(--section-header-h,28px)] mb-2 shrink-0">
        <div className="flex items-center gap-1 min-w-0">
          {(
            lowerMode === 'roster'
              ? ([{ id: 'summary', label: '返回' }] as const)
              : ([
                  { id: 'summary', label: '點將臺' },
                  { id: 'equip', label: '兵甲庫' },
                ] as const)
          ).map((tab) => {
              const active = lowerMode === tab.id || (tab.id === 'summary' && lowerMode === 'roster');
              const isReturn = tab.id === 'summary' && lowerMode === 'roster';
              return (
                <GuofengButton
                  key={tab.id}
                  variant={isReturn ? 'back' : active ? 'confirm' : 'cancel'}
                  size="sm"
                  data-testid={`party-main-tab-${tab.id}`}
                onClick={() => {
                  if (tab.id === 'summary') {
                    if (lowerMode === 'roster') returnToFormation();
                    else if (lowerMode === 'summary') enterRosterMode();
                    else {
                      closeEquipmentDetails();
                      setStageExitHeight(null);
                      setLowerMode('summary');
                    }
                  } else {
                    closeEquipmentDetails();
                    setLowerMode(tab.id);
                  }
                }}
                className={isReturn ? '' : '!min-h-[var(--back-btn-h,32px)] !px-[var(--back-btn-pad-x,14px)] !py-[var(--back-btn-pad-y,5px)] !text-[11.5px] !tracking-[0.12em]'}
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
        </div>
      </div>

      <div
        className="relative flex-1 min-h-0 flex flex-col overflow-visible"
        onPointerDown={(event) => {
          if (lowerMode === 'summary') rosterSwipeStartRef.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          const start = rosterSwipeStartRef.current;
          rosterSwipeStartRef.current = null;
          if (!start || lowerMode !== 'summary') return;
          const deltaY = start.y - event.clientY;
          const deltaX = Math.abs(start.x - event.clientX);
          if (deltaY > 28 && deltaY > deltaX * 1.05) {
            suppressClickRef.current = true;
            window.setTimeout(() => { suppressClickRef.current = false; }, 160);
            enterRosterMode();
          }
        }}
        onPointerCancel={() => { rosterSwipeStartRef.current = null; }}
        onWheel={(event) => {
          const now = Date.now();
          if (now - wheelCooldownRef.current < 320) return;
          const target = event.target instanceof Element ? event.target : null;
          if (target?.closest('[data-testid="party-equipment-grid"]')) return;
          const rosterGrid = target?.closest('[data-testid="party-roster-grid"]') as HTMLElement | null;
          if (lowerMode === 'summary' && event.deltaY > 24 && Math.abs(event.deltaY) > Math.abs(event.deltaX) * 1.15) {
            wheelCooldownRef.current = now;
            enterRosterMode();
          } else if (
            lowerMode === 'roster' &&
            event.deltaY < -24 &&
            Math.abs(event.deltaY) > Math.abs(event.deltaX) * 1.15 &&
            (!rosterGrid || rosterGrid.scrollTop <= 0)
          ) {
            wheelCooldownRef.current = now;
            returnToFormation();
          }
        }}
        data-testid="party-content-stack"
      >
      {/* ══════════════════════════════════════════════════════════════════
          上半區：原江湖全幅山水實景預覽舞台整體移入行陣頁
          （日／夜山水底圖 ＋ 左右切換出戰名士 ＋ 中央呼吸立繪 ＋ 四件裝備槽 ＋ 突破資訊）
      ══════════════════════════════════════════════════════════════════ */}
      <div
        ref={stageSlotRef}
        onTransitionEnd={(event) => {
          if (event.target !== event.currentTarget || event.propertyName !== 'height') return;
          if (lowerMode !== 'roster' && stageExitHeight != null) setStageExitHeight(null);
        }}
        className="relative shrink-0 overflow-visible"
        style={{
          flex: '0 0 auto',
          height: stageCollapsed ? '0px' : 'calc(60% - 18px)',
          minHeight: stageCollapsed ? '0px' : 'min(240px, calc(60% - 18px))',
          marginBottom: stageCollapsed ? '0px' : '10px',
          transition: 'height 620ms cubic-bezier(0.22, 1, 0.36, 1), min-height 620ms cubic-bezier(0.22, 1, 0.36, 1), margin-bottom 620ms cubic-bezier(0.22, 1, 0.36, 1)',
          touchAction: lowerMode === 'summary' ? 'none' : 'auto',
        }}
        data-testid="party-stage-slot"
      >
      <div
        ref={stageRef}
        className="absolute overflow-visible"
        style={{
          top: 0,
          left: 0,
          right: 0,
          height: stageExitHeight == null ? '100%' : `${stageExitHeight}px`,
          minHeight: 0,
          zIndex: 0,
          pointerEvents: stageCollapsed ? 'none' : undefined,
          opacity: stageCollapsed ? 0 : 1,
          transform: stageCollapsed ? `translateY(-${(stageExitHeight ?? 240) + 10}px)` : 'translateY(0)',
          transition: 'opacity 620ms cubic-bezier(0.22, 1, 0.36, 1), transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        aria-hidden={stageCollapsed}
        inert={stageCollapsed}
        data-testid="party-hero-preview-stage"
      >
        <GuofengCard variant="elevated" className="w-full h-full overflow-hidden">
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
          {/* 中央大型角色立繪層（不疊加舊背景圖；以 anchorStyle 依各角色眼高／臉寬精準校準站位） */}
          <div className="absolute inset-x-0 bottom-[52px] top-0 z-[8] pointer-events-none overflow-hidden">
            {focusedEntry ? (
              (() => {
                const stageAnim = focusedEntry.avatar ? ANIMATED_PORTRAITS[portraitKey(focusedEntry.avatar)] : undefined;
                if (stageAnim) {
                  return (
                    <div
                      key={`${focusedEntry.id}:${focusedSlot}:anim`}
                      className="absolute inset-0"
                      style={{ animation: stageSlideDirection === 0 ? 'none' : `${stageSlideDirection > 0 ? 'partyStageSlideFromRight' : 'partyStageSlideFromLeft'} 360ms cubic-bezier(0.22, 1, 0.36, 1) both` }}
                    >
                      <video
                        key={stageAnim.video}
                        src={stageAnim.video}
                        poster={stageAnim.poster}
                        autoPlay
                        loop
                        muted
                        playsInline
                        style={anchorStyleForAnchor(stageAnim.anchor, {
                          faceH: 0.13,
                          eyeY: 0.26,
                          faceX: 0,
                        })}
                        className="pointer-events-none drop-shadow-[0_14px_24px_rgba(0,0,0,0.58)]"
                      />
                    </div>
                  );
                }
                return stageAvatarSrc && failedHeroImage !== stageAvatarSrc ? (
                <div
                  key={`${focusedEntry.id}:${focusedSlot}`}
                  className="absolute inset-0"
                  style={{ animation: stageSlideDirection === 0 ? 'none' : `${stageSlideDirection > 0 ? 'partyStageSlideFromRight' : 'partyStageSlideFromLeft'} 360ms cubic-bezier(0.22, 1, 0.36, 1) both` }}
                >
                  <img
                    src={stageAvatarSrc}
                    alt={focusedEntry.name}
                    draggable={false}
                    onError={() => setFailedHeroImage(stageAvatarSrc)}
                    style={anchorStyle(stageAvatarSrc, {
                      faceH: 0.13,
                      eyeY: 0.26,
                      faceX: 0,
                    })}
                    className="drop-shadow-[0_14px_24px_rgba(0,0,0,0.58)]"
                  />
                </div>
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
              );
              })()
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

            <div className="flex-1 flex items-center justify-between px-2.5 pointer-events-none">
              <button
                type="button"
                aria-label="上一位隊員"
                disabled={!canGoPrev}
                onClick={() => stepStageSlot(-1)}
                className="home-arrow home-focus pointer-events-auto !w-7 !h-7 !bg-[#0d1713]/45 !border-[#d4af37]/35 !text-[#f0d484]/85 backdrop-blur-[2px] hover:!bg-[#d4af37]/20 disabled:opacity-25 disabled:cursor-not-allowed disabled:hover:!bg-[#0d1713]/45"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
              </button>
              <button
                type="button"
                aria-label="下一位隊員"
                disabled={!canGoNext}
                onClick={() => stepStageSlot(1)}
                className="home-arrow home-focus pointer-events-auto !w-7 !h-7 !bg-[#0d1713]/45 !border-[#d4af37]/35 !text-[#f0d484]/85 backdrop-blur-[2px] hover:!bg-[#d4af37]/20 disabled:opacity-25 disabled:cursor-not-allowed disabled:hover:!bg-[#0d1713]/45"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </div>

            <div className="flex flex-col gap-2 z-20">
              {RIGHT_EQUIP_SLOTS.map(renderEquipPill)}
            </div>
          </div>

          {selectedEquipmentSource === 'stage' && selectedEquipment && renderEquipmentDetails('stage')}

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
                      {focusedSlot === 0 ? '隊長' : <>隊員 <span className="font-num">{focusedSlot}</span></>}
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
                  <div
                    className="inline-flex items-center gap-0.5 text-[11px] font-bold tracking-wider text-[#f2c65e] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                    aria-label={`突破${focusedBt}階`}
                  >
                    <span>突破</span>
                    <span className="font-num">{focusedBt}</span>
                    <span>階</span>
                  </div>
                  <button
                    type="button"
                    data-testid="hero-breakthrough-btn"
                    disabled
                    title="突破系統將於正式版開放（1–5 破消耗機緣，不影響闖關 12 秒計分）"
                    className="inline-flex items-center justify-center rounded-full border border-[#d4af37]/30 bg-[#0c1612]/55 px-2.5 py-[3px] text-[9px] font-medium tracking-wider text-[#e5dcc5]/60 cursor-not-allowed backdrop-blur-[2px]"
                  >
                    突破 <span className="font-num">{focusedBt}/{MAX_BREAKTHROUGH}</span>（暫未開放）
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        </GuofengCard>
      </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          點將臺：皇室戰爭疊層索引 Folder（隊伍 1–5，2–5 鎖定）＋ 隊伍編成 ＋ 總數值融合
      ══════════════════════════════════════════════════════════════════ */}
      {(lowerMode === 'summary' || lowerMode === 'roster') && (
        <div
          className="flex flex-col min-h-0"
          style={{ flex: lowerMode === 'roster' ? '0 0 auto' : '1 1 40%', touchAction: 'none' }}
          data-testid="party-summary-panel"
        >
          <div className="flex w-full items-end gap-1 px-1.5 relative z-20 shrink-0">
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
                  style={
                    isOpen
                      ? { backgroundColor: 'var(--gf-card-bg)', borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)' }
                      : undefined
                  }
                  className={`relative flex-1 min-w-0 px-1 py-1 text-center rounded-t-lg border border-b-0 text-[10.5px] font-black tracking-wider leading-tight transition-all ${
                    isOpen
                      ? 'z-20 -mb-[2px] pb-[7px]'
                      : isDark
                        ? 'bg-[#0e0b08]/65 text-white/35 border-[#b08c3a]/25 cursor-not-allowed'
                        : 'bg-[#e8dec9]/75 text-[#6b5a45]/55 border-[#b08c3a]/25 cursor-not-allowed'
                  }`}
                >
                  隊伍{['一', '二', '三', '四', '五'][teamNum - 1]}
                  {isOpen && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 -bottom-[4px] h-[5px]"
                      style={{ backgroundColor: 'var(--gf-card-bg)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <GuofengCard
            variant="panel"
            className={`px-2.5 pt-2.5 pb-4 rounded-tl-none min-h-0 ${lowerMode === 'roster' ? 'flex-none' : 'flex-1'}`}
            data-testid="party-formation-card"
          >
            <div className={`grid grid-cols-5 gap-1.5 pb-2.5 border-b border-[#b08c3a]/25 ${selectedRosterSkill ? 'mb-0' : 'mb-2'}`}>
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
                    data-no-page-swipe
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
                        <div data-party-avatar-tile className="w-full rounded-xl">
                          <CharacterSquareTile
                            entry={entry}
                            isLeader={isLeader}
                            isDark={isDark}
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
                          className={`w-full aspect-square rounded-xl border border-dashed transition-all ${
                            isDropTarget || (isFocused && !isLeader)
                              ? 'border-[#f0d484] ring-2 ring-[#d4af37]/60'
                              : isLeader ? 'border-2 border-[#d4af37]' : ''
                          }`}
                          style={
                            isDropTarget || (isFocused && !isLeader)
                              ? { ...emptySlotStyle, borderColor: '#f0d484' }
                              : isLeader
                                ? { ...emptySlotStyle, borderColor: '#d4af37' }
                                : emptySlotStyle
                          }
                        />
                        <span className="mt-0.5 text-[9.5px] opacity-60 leading-tight" style={{ color: 'var(--text-sub)' }}>
                          空位
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {selectedRosterSkill ? (
              <div
                role="dialog"
                aria-label={`${selectedRosterSkill.name}主動技效果`}
                className="relative flex h-[104px] min-h-[104px] max-h-[104px] flex-col overflow-hidden rounded-lg border border-[#b08c3a]/35 bg-black/[0.035] px-2.5 py-1.5"
                data-testid="party-active-skill-panel"
              >
                <button
                  type="button"
                  aria-label="關閉主動技資訊"
                  onClick={() => setSelectedRosterSkillId(null)}
                  className="absolute right-1 top-1 z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#b08c3a]/35 text-sm"
                  style={{ color: 'var(--text-sub)' }}
                >×</button>
                <div className="min-h-0 flex-1 space-y-0.5 overflow-hidden pr-7">
                  {selectedRosterActiveSkills.length > 0 ? selectedRosterActiveSkills.map((skill) => (
                    <div key={skill.name}>
                      <div className="font-black leading-[1.15]" style={{ color: 'var(--gf-gold-bright)', fontSize: `${activeSkillFontSize}px` }}>{skill.name}</div>
                      <p className="leading-[1.2]" style={{ color: 'var(--text-main)', fontSize: `${activeSkillFontSize}px` }}>
                        {renderSkillDescWithBreakthrough(skill.desc, selectedRosterSkill ? getBreakthroughLevel(partyState, selectedRosterSkill.id) : 0, theme === 'dark')}
                      </p>
                    </div>
                  )) : <p className="text-[10px] opacity-75">暫無主動技資料。</p>}
                </div>
              </div>
            ) : (
            <>
            <div className="grid grid-cols-2 pb-2.5 mb-2.5 border-b border-[#b08c3a]/20">
              <div className="flex items-baseline justify-between pr-3 border-r border-[#b08c3a]/25">
                  <span className="text-[11.5px] font-bold" style={{ color: 'var(--text-sub)' }}>全隊總氣血</span>
                <span className="text-[11.5px] font-black font-mono text-emerald-600 dark:text-emerald-400">
                  {summary.totalHp.toLocaleString()}
                </span>
              </div>
              <div className="flex items-baseline justify-between pl-3">
                <span className="text-[11.5px] font-bold" style={{ color: 'var(--text-sub)' }}>全隊總文攻</span>
                <span className="text-[11.5px] font-black font-mono" style={{ color: 'var(--gf-gold-bright)' }}>
                  {summary.totalAtk.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-black tracking-wider" style={{ color: 'var(--gf-gold-bright)' }}>
                  主將技：{summary.leaderSkill?.name ?? '未設隊長'}
                </span>
              </div>
              <p className="text-[11.5px] leading-[1.4]" style={{ color: 'var(--text-main)' }}>
                {summary.leaderSkill?.desc
                  ? renderSkillDescWithBreakthrough(
                      summary.leaderSkill.desc.replace(/^【隊長技】\s*/, ''),
                      summary.leaderId != null ? getBreakthroughLevel(partyState, summary.leaderId) : 0,
                      theme === 'dark',
                    )
                  : '請於上方五格配置隊長以啟動主將技。'}
              </p>
              {displaySynergyNote && (
                <p className="text-[11.5px] opacity-75 pt-0.5" style={{ color: 'var(--text-sub)' }}>
                  ✦ {displaySynergyNote}
                </p>
              )}
            </div>
            </>
            )}
          </GuofengCard>
        </div>
      )}

      {lowerMode === 'roster' && (
        <GuofengCard variant="panel" className="p-2.5 flex-none min-h-0 flex flex-col overflow-hidden" style={{ marginTop: 'auto', containerType: 'inline-size' }} data-testid="party-roster-box">
          <div
            className="grid w-full grid-cols-5 gap-1.5 flex-none overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar"
            style={{ gridAutoRows: 'calc(20cqw - 4.8px)', height: 'calc(80cqw - 1.2px)', alignContent: 'start', touchAction: 'pan-y', overscrollBehaviorY: 'contain', WebkitOverflowScrolling: 'touch' }}
            data-testid="party-roster-grid"
            data-no-page-swipe
          >
            {Array.from({ length: 25 }, (_, index) => rosterEntries[index] ?? null).map((entry, index) => {
              if (!entry) {
                return (
                  <div
                    key={`roster-empty-slot-${index}`}
                    data-testid={`roster-empty-slot-${index}`}
                    aria-hidden="true"
                    className="aspect-square w-full rounded-xl border border-dashed"
                    style={emptySlotStyle}
                  />
                );
              }
              return (
                <button
                    key={entry.id}
                    type="button"
                    data-testid={`roster-char-${entry.id}`}
                    data-party-roster-drag
                    onPointerDown={(e) => beginPointerDrag(e, { kind: 'roster', charId: entry.id })}
                  onClick={() => handleRosterClick(entry.id)}
                  aria-label={entry.name}
                  className="relative flex aspect-square w-full flex-col items-center justify-start p-0 rounded-xl border-0 transition-all"
                  style={{ backgroundColor: 'transparent', touchAction: 'pan-y' }}
                >
                  <CharacterSquareTile
                    entry={entry}
                    isDark={isDark}
                    showMetadata={false}
                    compact
                    tileBackgroundColor="#e5e7eb"
                  />
                </button>
              );
            })}
          </div>
        </GuofengCard>
      )}

      {lowerMode === 'equip' && focusedEntry && focusedLoadout && (
        <div className="flex flex-col min-h-0 shrink-0" style={{ flex: '1 1 40%' }} data-testid="party-equipment-panel">
          <div className="flex w-full items-end gap-1 px-1.5 relative z-20 shrink-0">
            {EQUIP_SLOTS_ORDER.map((slot) => {
              const active = activeEquipSlot === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={active}
                  onClick={() => { setActiveEquipSlot(slot); closeEquipmentDetails(); }}
                  style={
                    active
                      ? { backgroundColor: 'var(--gf-card-bg)', borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)' }
                      : undefined
                  }
                  className={`relative flex-1 min-w-0 px-1 py-1 text-center rounded-t-lg border border-b-0 text-[10.5px] font-black tracking-wide leading-tight transition-all ${
                    active
                      ? 'z-20 -mb-[2px] pb-[7px]'
                      : isDark
                        ? 'bg-[#0e0b08]/65 text-white/45 border-[#b08c3a]/25'
                        : 'bg-[#e8dec9]/75 text-[#6b5a45]/75 border-[#b08c3a]/25'
                  }`}
                >
                  {EQUIP_SLOT_META[slot].short}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 -bottom-[4px] h-[5px]"
                      style={{ backgroundColor: 'var(--gf-card-bg)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <GuofengCard variant="panel" className="relative px-2.5 py-[7px] rounded-tl-none flex-1 min-h-0 flex flex-col overflow-hidden" style={{ containerType: 'inline-size' }} data-testid="party-equip-box">
          {selectedEquipmentSource === 'inventory' && selectedEquipment ? renderEquipmentDetails('inventory') : (
          <div
            className="grid grid-cols-5 gap-1.5 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar"
            style={{ alignContent: 'start', gridAutoRows: 'calc(20cqw - 5.8px)', maxHeight: 'calc(60cqw - 5.4px)', touchAction: 'pan-y', overscrollBehaviorY: 'contain', WebkitOverflowScrolling: 'touch' }}
            data-testid="party-equipment-grid"
            data-no-page-swipe
          >
            {equipChoices.slice(0, 25).map((item) => {
              const rarity = EQUIP_RARITY_META[item.rarity];
              const rarityColor = isDark ? rarity.color : (rarity.colorLight ?? rarity.color);
              const rarityBorderColor = item.rarity === 'mythic'
                ? (isDark ? '#c084fc' : '#7e22ce')
                : item.rarity === 'epic'
                  ? (isDark ? '#f87171' : '#b91c1c')
                  : `${rarityColor}55`;

              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`equip-item-${item.id}`}
                  aria-label={`${item.name}，${rarity.label}，生命 +${item.hpBonus}，文攻 +${item.atkBonus}，可穿戴`}
                  aria-pressed={selectedEquipmentId === item.id}
                  onClick={() => { setSelectedEquipmentId(item.id); setSelectedEquipmentSource('inventory'); }}
                  className="relative w-full aspect-square min-w-0 overflow-hidden rounded-xl border text-left transition-all active:scale-[0.98]"
                  style={{
                    backgroundColor: '#121816',
                    borderColor: rarityBorderColor,
                    boxShadow: selectedEquipmentId === item.id ? '0 0 0 2px rgba(240,212,132,0.45)' : undefined,
                  }}
                >
                  <EquipmentArtwork item={item} className="absolute inset-0 w-full h-full object-cover" />
                </button>
              );
            })}
            {Array.from({ length: Math.max(0, 25 - Math.min(equipChoices.length, 25)) }, (_, index) => (
              <div
                key={`empty-equip-slot-${index}`}
                aria-hidden="true"
                className="aspect-square w-full rounded-xl border border-dashed"
                style={emptySlotStyle}
              />
            ))}
          </div>
          )}
          </GuofengCard>
        </div>
      )}
      </div>

      {/* 拖放浮空預覽（Portal 至 #root，避免被捲動容器裁切） */}
      {drag?.active && dragGhostEntry && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed z-[100040] pointer-events-none w-14 h-14 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
          style={{ left: drag.x, top: drag.y }}
        >
          <CharacterSquareTile entry={dragGhostEntry} isDark={isDark} compact />
        </div>,
        document.body,
      )}
    </div>
  );
};

export default React.memo(PartyTab);
