import React, { useEffect, useState } from 'react';
import { LevelConfig } from '../../types';
import { anchorStyle, chapterLabel } from '../home/heroUtils';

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
  /** 通知外層抽屜處於全開狀態，確保底紙連續 */
  onDrawerOpenChange?: (open: boolean) => void;
}

/**
 * 江湖區・闖關（十二篇章入口）：
 * - 預覽舞台已整體移至「行阵」頁；進入闖關後默認僅顯示全開的十二篇章竹簡抽屜。
 * - 點擊任意已解鎖篇章即可直接觸發入陣確認視窗（onSelect）。
 */
const DungeonTab: React.FC<DungeonTabProps> = ({ levels, onSelect, onDrawerOpenChange }) => {
  const featured = levels.filter(l => !l.locked);
  const [activeId, setActiveId] = useState<number>(featured[0]?.id ?? levels[0]?.id);

  useEffect(() => {
    onDrawerOpenChange?.(true);
  }, [onDrawerOpenChange]);

  const pick = (level: LevelConfig) => {
    setActiveId(level.id);
    onSelect(level);
  };

  return (
    <div className="flex-1 tab-slide-active home-surface home-dungeon is-open" data-testid="campaign-full-drawer">
      <section
        className="home-drawer is-open"
        aria-label="十二篇章入口"
      >
        <div className="home-drawer-bar">
          <h3 className="home-section-title">十二篇章入口</h3>
          <span className="home-section-meta">已啟 {featured.length}／{levels.length}</span>
        </div>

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
