
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { LevelConfig } from '../../types';
import ChapterHero from '../home/ChapterHero';
import { anchorStyle, chapterLabel } from '../home/heroUtils';
import { drawerPeekH } from './drawerMath';

const IconCircledLock = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <rect width="8" height="5" x="8" y="11" rx="1"/>
    <path d="M10 11V9a2 2 0 1 1 4 0v2"/>
  </svg>
);

/** 抽屜裡的作者：去掉篇目（《…》），只留作者名，例如「王維、李白、杜甫」；完整篇目仍在 aria-label 與 title 提示中 */
const shortAuthor = (sub: string) => sub.replace(/《[^》]*》/g, '').trim();

interface DungeonTabProps {
  levels: LevelConfig[];
  onSelect: (l: LevelConfig) => void;
  theme: 'light' | 'dark';
  isActive?: boolean;
  /** 通知外層抽屜是否處於拉上（實心宣紙）狀態，使切換分頁時底紙完全連續無透底 */
  onDrawerOpenChange?: (open: boolean) => void;
}

const IconChevronUp = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6"/></svg>
);

/** 兩段：peek＝收合下限（露出 minRows 篇）；open＝占滿。禁止再收到只露標題列。 */
type DrawerState = 'peek' | 'open';

/** 抽屜 translateY（px）：open＝0；peek＝收合下限（不可再往下） */
const drawerStops = (el: HTMLElement) => {
  const h = el.clientHeight;
  const bar = parseFloat(getComputedStyle(el).getPropertyValue('--bar-h')) || 52;
  const minRows = parseFloat(getComputedStyle(el).getPropertyValue('--drawer-min-rows')) || 4;
  const peekH = drawerPeekH(h, bar, minRows);
  const peekY = Math.max(0, h - peekH);
  return { peekY, minRows };
};

const DungeonTab: React.FC<DungeonTabProps> = ({ levels, onSelect, theme, isActive = true, onDrawerOpenChange }) => {
  const featured = levels.filter(l => !l.locked);
  const [activeId, setActiveId] = useState<number>(featured[0]?.id ?? levels[0]?.id);
  // 十二篇章入口兩段：open＝進頁默認（十二關全見）／peek＝收合下限（--drawer-min-rows，最低 4）；
  // 點選篇章後收合到 peek。禁止 closed（只露標題列）。
  const [drawerState, setDrawerState] = useState<DrawerState>('open');
  const drawerOpen = drawerState === 'open';
  useEffect(() => {
    onDrawerOpenChange?.(drawerOpen);
  }, [drawerOpen, onDrawerOpenChange]);
  const barRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(drawerState);
  useEffect(() => { stateRef.current = drawerState; }, [drawerState]);
  // 手指拖曳：以 transform 跟手，松手後依位移／速度決定開或關；與左右滑切分頁互不干擾
  const drag = useRef<{ x: number; y: number; t: number; dragging: boolean; axis: 'x' | 'y' | null } | null>(null);

  const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** 卷軸進度與抽屜 transform 解耦：--scroll-p 0＝展開／1＝合上；時長見 CSS（~1.6s ≡ unroll-ref-r2） */
  const scrollRafRef = useRef<number | null>(null);
  const clearScrollRaf = useCallback(() => {
    if (scrollRafRef.current != null) {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
  }, []);

  const setScrollProgress = useCallback((p: number, opts?: { snap?: boolean }) => {
    const root = rootRef.current;
    if (!root) return;
    if (opts?.snap) {
      root.classList.add('is-scroll-snap');
      root.style.setProperty('--scroll-p', String(p));
      void root.offsetHeight; // 強制合上態寫入後再允許長 transition
      return;
    }
    root.classList.remove('is-scroll-snap');
    root.style.setProperty('--scroll-p', String(p));
  }, []);

  const setState = useCallback((next: DrawerState) => {
    const el = drawerRef.current;
    if (el) {
      el.classList.remove('is-dragging');
      el.style.transform = '';
    }
    const prev = stateRef.current;
    stateRef.current = next;
    setDrawerState(next);
    clearScrollRaf();

    // 減少動態：即時到位，無長展開／合上
    if (reduceMotion()) {
      setScrollProgress(next === 'open' ? 1 : 0, { snap: true });
      requestAnimationFrame(() => rootRef.current?.classList.remove('is-scroll-snap'));
      return;
    }

    if (next === 'peek' && prev === 'open') {
      // open→peek（下拉）：當幀確保卷合上，再雙 rAF 觸發慢展開；抽屜自身 .48s 不卡等
      setScrollProgress(1, { snap: true });
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = null;
          setScrollProgress(0);
        });
      });
    } else if (next === 'open') {
      // peek→open（上拉）：卷慢合與抽屜上拉並行，禁止 await transitionend
      setScrollProgress(1);
    } else {
      setScrollProgress(next === 'peek' ? 0 : 1);
    }
  }, [clearScrollRaf, setScrollProgress]);

  useEffect(() => () => clearScrollRaf(), [clearScrollRaf]);
  /** 拖曳結束後瀏覽器仍會補一個 click：忽略它，避免剛拖到的段又被切回 */
  const suppressClick = useRef(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setState('peek'); barRef.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, setState]);

  // 選篇：抽屜回到 peek，預覽切換到該篇（不直接入陣；入陣仍由預覽的「入陣」按鈕）
  const pick = (level: LevelConfig) => {
    setActiveId(level.id);
    setState('peek');
    barRef.current?.focus({ preventScroll: true });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, dragging: false, axis: null };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = drawerRef.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      // 水平優先：交給外層切分頁，本抽屜不接管
      if (Math.abs(dx) > Math.abs(dy)) { d.axis = 'x'; return; }
      d.axis = 'y';
      d.dragging = true;
      el.classList.add('is-dragging');
      try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* */ }
    }
    if (d.axis !== 'y' || !d.dragging) return;
    e.stopPropagation();
    if (reduceMotion()) return; // 減少動態：不跟手，松手再切
    const { peekY } = drawerStops(el);
    const st = stateRef.current;
    const base = st === 'open' ? 0 : peekY;
    // 下限＝peekY：禁止拖到只露標題列
    const y = Math.min(peekY, Math.max(0, base + dy));
    el.style.transform = `translate3d(0, ${y}px, 0)`;
    // 拖曳只跟手抽屜；卷軸松手後走 setState（下拉先合再慢展／上拉並行慢合）
  };

  const finishDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = drawerRef.current;
    drag.current = null;
    if (!d || !el) return;
    if (d.axis === 'x' || !d.dragging) return; // 點按由 button onClick 處理；水平滑不動作
    e.stopPropagation();
    e.preventDefault();
    suppressClick.current = true;
    window.setTimeout(() => { suppressClick.current = false; }, 400);
    const dy = e.clientY - d.y;
    const dt = Math.max(16, e.timeStamp - d.t);
    const v = dy / dt; // px/ms
    const THRESH = 48;
    const VEL = 0.45;
    const st = stateRef.current;
    let next: DrawerState = st;
    const up = dy < -THRESH || v < -VEL;
    const down = dy > THRESH || v > VEL;
    // 兩段：open⇄peek；下拉不再進入 closed
    if (st === 'open') { if (down) next = 'peek'; }
    else if (up) next = 'open';
    setState(next);
  };

  const onPointerUp = (e: React.PointerEvent) => finishDrag(e);
  const onPointerCancel = (e: React.PointerEvent) => finishDrag(e);

  return (
    <div ref={rootRef} className={`flex-1 tab-slide-active home-surface home-dungeon is-${drawerState}`}>
      {featured.length > 0 && (
        <div className={`home-hero-slot is-${drawerState}`} inert={drawerOpen || undefined}>
          <ChapterHero levels={levels} featured={featured} activeId={activeId} onActiveChange={setActiveId} onEnter={onSelect} theme={theme} isActive={isActive && !drawerOpen} />
        </div>
      )}

      <section
        ref={drawerRef}
        className={`home-drawer is-${drawerState}`}
        aria-label="十二篇章入口"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <button
          ref={barRef}
          type="button"
          className="home-drawer-bar home-focus"
          aria-expanded={drawerOpen}
          aria-controls="home-chapter-list"
          onClick={() => {
            if (suppressClick.current) { suppressClick.current = false; return; }
            setState(stateRef.current === 'open' ? 'peek' : 'open');
          }}
        >
<h3 className="home-section-title">十二篇章入口</h3>
          <span className="home-section-meta">已啟 {featured.length}／{levels.length}</span>
          <span className="home-drawer-chev" aria-hidden="true"><IconChevronUp /></span>
          <span className="sr-only">{drawerOpen ? '（收合）' : '（展開）'}</span>
        </button>

        <ol id="home-chapter-list" className="home-drawer-list">
          {levels.map((level, index) => {
            const isActive = level.id === activeId;
            const open = !level.locked;
            return (
              <li key={level.id}>
                <div
                  role={open ? 'button' : undefined}
                  tabIndex={open ? 0 : -1}
                  aria-disabled={!open || undefined}
                  aria-current={isActive && open ? 'true' : undefined}
                  aria-label={`${chapterLabel(index)} ${level.title} ${level.subTitle}${open ? '' : '（未開放）'}`}
                  onClick={() => open && pick(level)}
                  onKeyDown={e => { if (open && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(level); } }}
                  className={`home-slip home-focus ${open ? 'is-open' : 'is-locked'} ${isActive && open ? 'is-active' : ''}`}
                >
                  {/* 單行：篇名＋作者（不截斷、不省略號）；字級由抽屜 cqw 統一縮放以容納最長篇目 */}
                  <div className="home-slip-text flex-1 min-w-0 flex items-baseline">
                    <span className="home-slip-title">{level.title}</span>
                    <span className="home-slip-sub" title={level.subTitle}>{shortAuthor(level.subTitle)}</span>
                  </div>
                  <div className="shrink-0 flex items-center pr-1" aria-hidden="true">
                    {open ? (
                      <span className="home-slip-face">
                        <img src={level.bossImg} alt="" style={anchorStyle(level.bossImg, { faceH: 0.42, eyeY: 0.46, faceX: 0 })} draggable={false} />
                      </span>
                    ) : (
                      <span className="home-slip-lock"><IconCircledLock /></span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
};

export default React.memo(DungeonTab);
