import React, { useEffect, useState } from 'react';
import { LevelConfig } from '../../types';
import { anchorStyle } from '../home/heroUtils';

const IconLock = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="14" height="10" x="5" y="11" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const CHAPTER_CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'] as const;
const chapterPieceLabel = (index: number) => `第${CHAPTER_CN[index] ?? index + 1}篇`;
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
 * 江湖區・十二篇章（清爽無抽屜雙欄卷軸卡片）：
 * - 上半區完整展現關卡底景與去背關主，零文字疊壓；
 * - 下半區獨立宣紙／墨翠書籤底帶，單行清晰顯示篇名與作者，高對比零模糊；
 * - 未解鎖篇章統一覆蓋變暗遮罩與鎖章。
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
          const label = chapterPieceLabel(index);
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
              className={`gf-card group relative h-[132px] flex flex-col text-left transition-transform ${
                open ? 'cursor-pointer active:scale-[0.97]' : 'cursor-not-allowed'
              }`}
              style={{
                borderColor: open && isActive ? '#d4af37' : undefined,
                boxShadow: open && isActive ? '0 6px 18px rgba(212, 175, 55, 0.25)' : undefined,
              }}
            >
              {/* 上半畫幅區：純淨展現底景與去背人物，無文字重疊 */}
              <div className="relative flex-1 w-full overflow-hidden">
                {level.bgImg && (
                  <img
                    src={level.bgImg}
                    alt=""
                    draggable={false}
                    className={`absolute inset-0 w-full h-full object-cover transition-transform duration-500 ${
                      open ? 'group-hover:scale-[1.04]' : 'grayscale-[0.6] brightness-[0.42]'
                    }`}
                  />
                )}

                {level.bossImg && (
                  <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    <img
                      src={level.bossImg}
                      alt=""
                      draggable={false}
                      style={anchorStyle(level.bossImg, { faceH: 0.34, eyeY: 0.44, faceX: 0.22 })}
                      className={open ? 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]' : 'opacity-45 grayscale brightness-[0.42]'}
                    />
                  </div>
                )}

                {/* 未解鎖統一暗幕 */}
                {!open && (
                  <div className="absolute inset-0 bg-black/52 pointer-events-none" aria-hidden="true" />
                )}

                {/* 左上角「第X篇」小章 ＋ 未解鎖鎖頭 */}
                <div className="relative z-[3] p-2 flex items-center justify-between gap-1">
                  <span
                    className="text-[9px] font-black tracking-[0.14em] px-1.5 py-0.5 rounded border"
                    style={{
                      backgroundColor: !open
                        ? 'rgba(0, 0, 0, 0.56)'
                        : isDark
                          ? 'rgba(13, 27, 22, 0.88)'
                          : 'rgba(250, 247, 239, 0.90)',
                      borderColor: open ? 'rgba(196, 158, 68, 0.58)' : 'rgba(255, 255, 255, 0.22)',
                      color: open ? 'var(--gf-gold-bright)' : 'rgba(230, 222, 205, 0.72)',
                    }}
                  >
                    {label}
                  </span>
                  {!open && (
                    <span className="text-[#e6dec8]/75" aria-hidden="true">
                      <IconLock />
                    </span>
                  )}
                </div>
              </div>

              {/* 底部獨立高對比標題條：單行篇名 ＋ 作者，徹底解決文字疊圖不清 */}
              <div
                className="relative z-[4] shrink-0 px-2.5 py-1.5 border-t"
                style={{
                  backgroundColor: !open
                    ? 'rgba(18, 20, 19, 0.92)'
                    : isDark
                      ? 'rgba(12, 25, 20, 0.96)'
                      : 'rgba(249, 246, 238, 0.96)',
                  borderColor: open ? 'var(--gf-card-inner-border)' : 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <div
                  className="text-[12.5px] leading-tight font-black tracking-[0.02em] whitespace-nowrap truncate"
                  style={{
                    fontFamily: 'var(--font-display)',
                    color: !open ? 'rgba(225, 218, 204, 0.65)' : 'var(--text-main)',
                  }}
                  title={title}
                >
                  {title}
                </div>
                <div
                  className="text-[9.5px] font-bold leading-tight mt-0.5 whitespace-nowrap truncate"
                  style={{
                    color: !open ? 'rgba(200, 194, 180, 0.45)' : 'var(--text-sub)',
                  }}
                >
                  {author}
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
