import React from 'react';
import { anchorStyle } from './home/heroUtils';

const AVATAR_FRAME_DUAL_DAY = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_gold_day.webp`;
const AVATAR_FRAME_DUAL_NIGHT = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_gold_night.webp`;
const AVATAR_FRAME_SINGLE_DAY = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_gold_single_day.webp`;
const AVATAR_FRAME_SINGLE_NIGHT = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_gold_single_night.webp`;
const AVATAR_FRAME_LEADER_DAY = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_leader_day.webp`;
const AVATAR_FRAME_LEADER_NIGHT = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_leader_night.webp`;
const AVATAR_FRAME_LEADER_SINGLE_DAY = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_leader_single_day.webp`;
const AVATAR_FRAME_LEADER_SINGLE_NIGHT = `${import.meta.env.BASE_URL}resources/ui/avatar-frames/avatar_frame_leader_single_night.webp`;

const TAG_LOGO_BY_CHAR: Readonly<Record<string, string>> = {
  '先秦': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_qin_ding.webp`,
  '三國': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_sanguo_halberds.webp`,
  '魏': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_sanguo_halberds.webp`,
  '蜀': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_sanguo_halberds.webp`,
  '吳': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_sanguo_halberds.webp`,
  '王': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_wang_crown.webp`,
  '唐': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_tang_peony.webp`,
  '秦': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_qin_ding.webp`,
  '儒': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_ru_scroll.webp`,
  '道': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_dao_taiji.webp`,
  '宋': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_song_plum.webp`,
  '漢': `${import.meta.env.BASE_URL}resources/ui/tag-logos/logo_han_seal.webp`,
};

export function getTagLogoSrc(tag: string): string | undefined {
  const primary = tag.split(/[．·・]/)[0];
  return TAG_LOGO_BY_CHAR[primary] ?? TAG_LOGO_BY_CHAR[tag] ?? TAG_LOGO_BY_CHAR[tag.slice(0, 1)];
}

export interface CharacterAvatarTileProps {
  id: number | string;
  name: string;
  avatar?: string;
  bg?: string;
  bgPos?: string;
  tags: readonly string[];
  isLeader?: boolean;
  isDark?: boolean;
  breakthrough?: number;
  /** 突破標籤位置：預設沿用原位；'top-right' 放右上角（隊伍編成欄用） */
  breakthroughPosition?: 'default' | 'top-right';
  compact?: boolean;
  showMetadata?: boolean;
  isFocused?: boolean;
  isDropTarget?: boolean;
  tileBackgroundColor?: string;
  overlay?: React.ReactNode;
}

export const CharacterAvatarTile: React.FC<CharacterAvatarTileProps> = ({
  id: _id,
  name,
  avatar,
  bg,
  bgPos,
  tags,
  isLeader = false,
  isDark = false,
  breakthrough = 0,
  breakthroughPosition = 'default',
  compact = false,
  showMetadata = true,
  isFocused = false,
  isDropTarget = false,
  tileBackgroundColor = '#12211c',
  overlay,
}) => {
  const visibleTags = showMetadata ? tags.slice(0, 2) : [];
  const frameSrc = isLeader
    ? visibleTags.length <= 1
      ? (isDark ? AVATAR_FRAME_LEADER_SINGLE_NIGHT : AVATAR_FRAME_LEADER_SINGLE_DAY)
      : (isDark ? AVATAR_FRAME_LEADER_NIGHT : AVATAR_FRAME_LEADER_DAY)
    : visibleTags.length <= 1
      ? (isDark ? AVATAR_FRAME_SINGLE_NIGHT : AVATAR_FRAME_SINGLE_DAY)
      : (isDark ? AVATAR_FRAME_DUAL_NIGHT : AVATAR_FRAME_DUAL_DAY);

  const isDual = visibleTags.length >= 2;
  const socketPos = isDual
    ? [
        { left: '15.85%', top: '16.59%' },
        { left: '87.56%', top: '87.56%' },
      ]
    : [{ left: '16.06%', top: '16.59%' }];
  const socketSize = '19.5%';

  return (
    <div
      className="relative w-full aspect-square select-none"
      style={{
        filter: isDropTarget || (isFocused && !isLeader)
          ? 'drop-shadow(0 0 8px rgba(212, 175, 55, 0.72))'
          : isLeader
            ? 'drop-shadow(0 0 5px rgba(212, 175, 55, 0.5))'
            : 'drop-shadow(0 2px 5px rgba(0, 0, 0, 0.22))',
      }}
    >
      <div
        className="absolute inset-[3.2%] rounded-[4%] overflow-hidden z-10 flex items-center justify-center"
        style={{ backgroundColor: tileBackgroundColor }}
      >
        {bg && (
          <img
            src={bg}
            alt=""
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover opacity-60 pointer-events-none"
            style={bgPos ? { objectPosition: bgPos } : undefined}
          />
        )}
        {avatar ? (
          <img
            src={avatar}
            alt={name}
            draggable={false}
            style={anchorStyle(avatar, {
              faceH: 0.44,
              eyeY: 0.48,
              faceX: 0,
            })}
            className="z-10 pointer-events-none"
          />
        ) : (
          <div className="relative z-10 flex flex-col items-center justify-center pointer-events-none">
            {showMetadata && (
              <span
                className={`${compact ? 'text-[17px]' : 'text-[20px]'} font-black text-[#f5e3ad] leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]`}
                style={{ fontFamily: 'var(--font-body)' }}
              >
                {name.slice(0, 1)}
              </span>
            )}
          </div>
        )}
      </div>

      {visibleTags.map((tag, idx) => {
        const key = tag.slice(0, 1);
        const logoSrc = getTagLogoSrc(tag);
        return (
          <div
            key={`${tag}-${idx}`}
            className="absolute z-[15] rounded-full overflow-hidden flex items-center justify-center pointer-events-none"
            style={{
              left: socketPos[idx].left,
              top: socketPos[idx].top,
              width: socketSize,
              height: socketSize,
              transform: 'translate(-50%, -50%)',
              backgroundColor: '#10241d',
            }}
          >
            {logoSrc ? (
              <img src={logoSrc} alt={key} draggable={false} className="w-full h-full object-cover" />
            ) : (
              <span
                className="text-[9px] font-black leading-none text-[#f3d78a]"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                {key}
              </span>
            )}
          </div>
        );
      })}

      <img
        src={frameSrc}
        alt=""
        draggable={false}
        className="absolute z-20 pointer-events-none select-none"
        style={
          isLeader
            ? { top: '-9.375%', left: 0, width: '100%', height: '109.375%', objectFit: 'fill' }
            : { inset: 0, width: '100%', height: '100%', objectFit: 'contain' }
        }
      />

      {showMetadata && breakthrough > 0 && (
        <span
          aria-label={`突破 +${Math.min(5, breakthrough)}`}
          className={`absolute ${breakthroughPosition === 'top-right' ? 'right-[6%]' : 'left-[27%]'} top-[4.5%] z-[25] pointer-events-none select-none px-[4px] py-[1px] rounded-[4px] bg-[#1a140d]/85 border border-[#d6b36a]/90 text-[#ffe39c] font-black leading-none tracking-tight shadow-[0_1px_3px_rgba(0,0,0,0.85)] ${compact ? 'text-[9px]' : 'text-[10px]'}`}
          style={{ fontFamily: 'var(--font-body)' }}
        >
          +{Math.min(5, breakthrough)}
        </span>
      )}

      {overlay && (
        <div className="absolute inset-[3.2%] rounded-[4%] overflow-hidden z-[28] pointer-events-none">
          {overlay}
        </div>
      )}
    </div>
  );
};
