import React, { useEffect, useState } from 'react';
import { LevelConfig } from '../../types';
import { anchorStyle, chapterLabel } from '../home/heroUtils';

const IconLock = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="14" height="10" x="5" y="11" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const shortAuthor = (sub: string) => sub.replace(/《[^》]*》/g, '').trim();
const cleanTitle = (t: string) => t.replace(/[《》]/g, '').replace(/（節錄）/, '');

interface DungeonTabProps {
  levels: LevelConfig[];
  onSelect: (l: LevelConfig) => void;
  theme: 'light' | 'dark';
  isActive?: boolean;
  onDrawerOpenChange?: (open: boolean) => void;
}

/**
 * 江湖區・十二篇章（全新無抽屜雙欄卷軸卡片排版）：
 * - 直接承載全頁日／夜江湖山水底圖，採清爽雙欄卡片網格展示十二篇文言關卡。
 * - 已解鎖篇章亮麗清晰，點擊直接進入入陣確認；未解鎖篇章統一覆蓋變暗遮罩與鎖章以清楚區分。
 */
const DungeonTab: React.FC<DungeonTabProps> = ({ levels, onSelect, theme, onDrawerOpenChange }) => {
  const featured = levels.filter((l) => !l.locked);
  const [activeId, setActiveId] = useState<number>(featured[0]?.id ?? levels[0]?.id);
  const isDark = theme === 'dark';

  useEffect(() => {
    onDrawerOpenChange?.(true);
  }, [onDrawerOpenChange]);

  const pick = (level: LevelConfig) => {
    setActiveId(level.id);
    onSelect(level);
  };

  return (
    <div
      className="flex-1 flex flex-col px-3.5 pt-1 pb-4 overflow-y-auto custom-scrollbar tab-slide-active"
      data-testid="campaign-chapter-grid"
      style={{ backgroundColor: 'transparent' }}
    >
      <div className="grid grid-cols-2 gap-2.5">
        {levels.map((level, index) => {
          const open = !level.locked;
          const isActive = level.id === activeId;
          const label = chapterLabel(index);
          const title = cleanTitle(level.title);
          const author = shortAuthor(level.subTitle);

          return (
            <button
              key={level.id}
              type="button"
              disabled={!open}
              data-testid={`campaign-chapter-${level.id}`}
              aria-label={`${label} ${level.title} ${level.subTitle}${open ? '' : '（未開放）'}`}
              onClick={() => open && pick(level)}
              className={`gf-card group relative h-[126px] text-left transition-transform ${
                open
                  ? 'cursor-pointer active:scale-[0.97]'
                  : 'cursor-not-allowed'
              }`}
              style={{
                borderColor: open && isActive ? '#d4af37' : undefined,
                boxShadow: open && isActive ? '0 6px 18px rgba(212, 175, 55, 0.25)' : undefined,
              }}
            >
              {/* 篇章背景圖 */}
              {level.bgImg && (
                <img
                  src={level.bgImg}
                  alt=""
                  draggable={false}
                  className={`absolute inset-0 w-full h-full object-cover transition-transform duration-500 ${
                    open ? 'group-hover:scale-[1.04] opacity-75' : 'opacity-45 grayscale-[0.55] brightness-[0.5]'
                  }`}
                />
              )}

              {/* 右側關主頭像剪影 */}
              {level.bossImg && (
                <div className="absolute right-0 bottom-0 w-[56%] h-[92%] overflow-hidden pointer-events-none">
                  <img
                    src={level.bossImg}
                    alt=""
                    draggable={false}
                    style={anchorStyle(level.bossImg, { faceH: 0.36, eyeY: 0.36, faceX: 0.14 })}
                    className={`w-full h-full object-contain ${
                      open ? 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]' : 'opacity-40 grayscale brightness-[0.45]'
                    }`}
                  />
                </div>
              )}

              {/* 日／夜可讀性漸層（未解鎖套用統一變暗遮罩） */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: !open
                    ? 'linear-gradient(135deg, rgba(10,14,12,0.72) 0%, rgba(10,14,12,0.58) 100%)'
                    : isDark
                      ? 'linear-gradient(105deg, rgba(9,20,16,0.88) 0%, rgba(9,20,16,0.48) 58%, rgba(9,20,16,0.14) 100%)'
                      : 'linear-gradient(105deg, rgba(248,244,235,0.92) 0%, rgba(248,244,235,0.58) 56%, rgba(248,244,235,0.12) 100%)',
                }}
                aria-hidden="true"
              />

              {/* 文字與狀態層 */}
              <div className="relative z-[3] h-full p-2.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="text-[9.5px] font-black tracking-[0.14em] px-1.5 py-0.5 rounded border"
                    style={{
                      backgroundColor: !open
                        ? 'rgba(0, 0, 0, 0.48)'
                        : isDark
                          ? 'rgba(18, 36, 29, 0.85)'
                          : 'rgba(255, 252, 245, 0.85)',
                      borderColor: open ? 'rgba(196, 158, 68, 0.55)' : 'rgba(255, 255, 255, 0.2)',
                      color: open ? 'var(--gf-gold-bright)' : 'rgba(230, 222, 205, 0.72)',
                    }}
                  >
                    {label}
                  </span>
                  {!open && (
                    <span className="text-[#e6dec8]/70" aria-hidden="true">
                      <IconLock />
                    </span>
                  )}
                </div>

                <div className="max-w-[74%]">
                  <div
                    className="text-[14.5px] leading-snug font-black tracking-[0.06em] line-clamp-2"
                    style={{
                      fontFamily: 'var(--font-display)',
                      color: !open ? 'rgba(235, 228, 212, 0.72)' : isDark ? '#fbf2d8' : '#1b2620',
                      textShadow: !open || isDark ? '0 1px 4px rgba(0,0,0,0.85)' : '0 1px 4px rgba(255,252,244,0.9)',
                    }}
                  >
                    {title}
                  </div>
                  <div
                    className="text-[10px] font-bold mt-0.5 truncate"
                    style={{
                      color: !open ? 'rgba(215, 208, 192, 0.55)' : isDark ? 'rgba(235, 225, 200, 0.78)' : 'rgba(42, 54, 48, 0.78)',
                    }}
                  >
                    {author}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(DungeonTab);
