import React, { useEffect, useState } from 'react';
import { LevelConfig } from '../../types';
import { isGuestAuth, watchAuthState } from '../../src/lib/firebase';
import { portraitKey } from '../../data/portraits';
import { anchorStyle } from '../home/heroUtils';

const IconLock = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="14" height="10" x="5" y="11" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const CHAPTER_CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'] as const;
const chapterPieceLabel = (index: number) => `第${CHAPTER_CN[index] ?? index + 1}篇`;
const shortAuthor = (sub: string) => sub.replace(/《[^》]*》/g, '').trim();
const cleanTitle = (t: string) => t.replace(/[《》]/g, '').replace(/（節錄）/, '');

/** 以柳宗元（faceH 0.28）為基準視角錨點，校準各角色在篇章卡中的頭像比例 */
const CHAPTER_CARD_FACE_H: Record<string, number> = {
  liu_zong_yuan: 0.21,
  kong_zi: 0.16,
  lin_xiang_ru: 0.21,
  lian_po: 0.21,
};

/**
 * 僅供篇章卡使用的臉部錨點（第九篇諸葛亮、第十一／十二篇李白）。
 * 這兩張立繪未登錄於 data/portraits.ts 的 PORTRAIT_ANCHORS，原本退回 height 85% 全身小圖；
 * 不加入共用表，以免影響隊伍、圖鑑、戰鬥等其他畫面。數值取自 data/battleLayout.ts 的臉部資料。
 */
const CHAPTER_CARD_LOCAL_ANCHORS: Record<string, { w: number; h: number; faceX: number; eyeY: number; faceH: number }> = {
  zhu_ge_liang: { w: 768, h: 1344, faceX: 392, eyeY: 144, faceH: 97 },
  li_bai: { w: 1645, h: 1503, faceX: 1040, eyeY: 205, faceH: 125 },
};

const chapterCardPortraitStyle = (src: string, t: { faceH: number; eyeY: number; faceX: number }): React.CSSProperties => {
  const a = CHAPTER_CARD_LOCAL_ANCHORS[portraitKey(src)];
  if (!a) return anchorStyle(src, t);
  return {
    position: 'absolute',
    height: `${(t.faceH * a.h / a.faceH) * 100}%`,
    width: 'auto',
    maxWidth: 'none',
    maxHeight: 'none',
    left: `${(0.5 + t.faceX) * 100}%`,
    top: `${t.eyeY * 100}%`,
    transform: `translate(${(-a.faceX / a.w) * 100}%, ${(-a.eyeY / a.h) * 100}%)`,
  };
};

const LIAN_PO_CARD_IMG = `${import.meta.env.BASE_URL}resources/avatar/lian_po/lian_po_character.webp`;

interface DungeonTabProps {
  levels: LevelConfig[];
  onSelect: (l: LevelConfig) => void;
  theme: 'light' | 'dark';
  isActive?: boolean;
  onDrawerOpenChange?: (open: boolean) => void;
}

/**
 * 江湖區・十二篇章（全幅雙欄卷軸卡片）：
 * - 右至左漸變：右側人物立繪保持清透原色（不白化），左側過渡至高對比文字區；
 * - 以柳宗元為基準錨點對齊全角色頭像比例；第一篇解鎖並並排呈現藺相如＋廉頗雙人立繪。
 */
const DungeonTab: React.FC<DungeonTabProps> = ({ levels, onSelect, theme, onDrawerOpenChange }) => {
  const [isGuest, setIsGuest] = useState(() => isGuestAuth());
  useEffect(() => watchAuthState((s) => {
    setIsGuest(s.status === 'guest' || s.isGuest === true);
  }), []);
  const featured = isGuest ? levels : levels.filter((l) => !l.locked);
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
          const open = isGuest || !level.locked;
          const isActive = level.id === activeId;
          const label = chapterPieceLabel(index);
          const title = cleanTitle(level.title);
          const author = shortAuthor(level.subTitle);
          const key = portraitKey(level.bossImg);
          const alignedFaceH = CHAPTER_CARD_FACE_H[key] ?? 0.21;
          const isDualLianLin = level.id === 1;

          return (
            <button
              key={level.id}
              type="button"
              disabled={!open}
              data-testid={`campaign-chapter-${level.id}`}
              aria-label={`${label} ${level.title} ${level.subTitle}${open ? '' : '（未開放）'}`}
              onClick={() => open && pick(level)}
              className={`gf-card group relative h-[126px] text-left transition-transform ${
                open ? 'cursor-pointer active:scale-[0.97]' : 'cursor-not-allowed'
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
                    open ? 'group-hover:scale-[1.04] opacity-85' : 'opacity-45 grayscale-[0.55] brightness-[0.45]'
                  }`}
                />
              )}

              {/* 關主去背主體層（第一篇顯示藺相如＋廉頗雙人微疊；全員以柳宗元為視角基準對齊） */}
              {level.bossImg && (
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  {isDualLianLin ? (
                    <>
                      <img
                        src={LIAN_PO_CARD_IMG}
                        alt=""
                        draggable={false}
                        style={anchorStyle(LIAN_PO_CARD_IMG, { faceH: 0.20, eyeY: 0.44, faceX: 0.36 })}
                        className={open ? 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]' : 'opacity-45 grayscale brightness-[0.42]'}
                      />
                      <img
                        src={level.bossImg}
                        alt=""
                        draggable={false}
                        style={anchorStyle(level.bossImg, { faceH: 0.20, eyeY: 0.42, faceX: 0.16 })}
                        className={open ? 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]' : 'opacity-45 grayscale brightness-[0.42]'}
                      />
                    </>
                  ) : (
                    <img
                      src={level.bossImg}
                      alt=""
                      draggable={false}
                      style={chapterCardPortraitStyle(level.bossImg, { faceH: alignedFaceH, eyeY: 0.42, faceX: 0.30 })}
                      className={open ? 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]' : 'opacity-45 grayscale brightness-[0.42]'}
                    />
                  )}
                </div>
              )}

              {/* 右至左漸變可讀性保護：右側完全透明不白化人物，左側柔順承接標題文字 */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: !open
                    ? 'linear-gradient(270deg, rgba(10,14,12,0.56) 0%, rgba(10,14,12,0.78) 100%)'
                    : isDark
                      ? 'linear-gradient(270deg, transparent 0%, rgba(8,18,15,0.20) 42%, rgba(8,18,15,0.78) 78%, rgba(6,15,12,0.92) 100%)'
                      : 'linear-gradient(270deg, transparent 0%, rgba(248,244,235,0.16) 40%, rgba(248,244,235,0.76) 76%, rgba(248,244,235,0.92) 100%)',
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
                        ? 'rgba(0, 0, 0, 0.52)'
                        : isDark
                          ? 'rgba(14, 29, 23, 0.88)'
                          : 'rgba(255, 252, 245, 0.90)',
                      borderColor: open ? 'rgba(196, 158, 68, 0.62)' : 'rgba(255, 255, 255, 0.2)',
                      color: open ? 'var(--gf-gold-bright)' : 'rgba(230, 222, 205, 0.72)',
                    }}
                  >
                    {label}
                  </span>
                  {!open && (
                    <span className="text-[#e6dec8]/72" aria-hidden="true">
                      <IconLock />
                    </span>
                  )}
                </div>

                <div className="w-full pr-1">
                  <div
                    className="text-[13.5px] leading-tight font-black tracking-[0.02em] whitespace-nowrap truncate"
                    style={{
                      fontFamily: 'var(--font-display)',
                      color: !open ? 'rgba(235, 228, 212, 0.72)' : isDark ? '#fbf2d8' : '#16201b',
                      textShadow: !open || isDark
                        ? '0 1px 4px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.65)'
                        : '0 1px 3px rgba(255,252,244,0.98), 0 0 8px rgba(255,252,244,0.85)',
                    }}
                    title={title}
                  >
                    {title}
                  </div>
                  <div
                    className="text-[10px] font-bold mt-0.5 whitespace-nowrap truncate"
                    style={{
                      color: !open ? 'rgba(215, 208, 192, 0.56)' : isDark ? 'rgba(240, 230, 204, 0.86)' : 'rgba(32, 44, 38, 0.86)',
                      textShadow: !open || isDark ? '0 1px 3px rgba(0,0,0,0.85)' : '0 1px 2px rgba(255,252,244,0.9)',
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
