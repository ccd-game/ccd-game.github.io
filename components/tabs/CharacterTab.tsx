
import React, { useEffect, useMemo, useState } from 'react';
import { LevelConfig } from '../../types';
import { portraitStyle } from '../../data/portraits';
import { watchAuthState } from '../../src/lib/firebase';
import { wrapSoukouFbParts } from '../../src/lib/wrapSoukouFb';
import type { CharacterDetailProps } from '../CharacterDetailView';
import { GuofengButton } from '../ui/GuofengUI';

/** 主力：裝甲明朝 Display；降級：源雲明體 SB（缺字／空殼經 span.fb） */
const SoukouFb: React.FC<{ text: string }> = ({ text }) => (
  <>
    {wrapSoukouFbParts(text).map((part, i) =>
      part.fb ? (
        <span key={i} className="fb">{part.t}</span>
      ) : (
        <React.Fragment key={i}>{part.t}</React.Fragment>
      )
    )}
  </>
);

export type CodexCharacter = CharacterDetailProps['char'] & {
  weaponImg?: string;
  bgObjectPosition?: string;
  unlocked: boolean;
  bgOpacity: number;
  bgFilter: string;
  mixBlendMode: React.CSSProperties['mixBlendMode'];
  hasArt: boolean;
};

interface CharacterTabProps {
  levels: LevelConfig[];
  onShowDetail: (char: CharacterDetailProps['char']) => void;
  onBack?: () => void;
}

type CodexEntry = {
  id: number;
  name: string;
  title: string;
  /** 關聯戰鬥關卡（取 bg）；廉／藺共用 level 1 */
  levelId: number;
  img?: string;
  /** 外頁可選虎／武器層（與人物同幅，同 portraitStyle） */
  weaponImg?: string;
  /** 外頁卡背景（缺省用 level.bgImg） */
  bgImg?: string;
  /** 外頁 bg object-position（同關 bg 分裁：藺偏左、廉偏右） */
  bgObjectPosition?: string;
};

/**
 * 圖鑑格：原「廉頗&藺相如」合併格拆為兩人。
 * 廉＝id 2；柳＝id 3（原 18），levelId 仍 2。
 * 顯示順序：藺 → 廉 → 柳 → …；舊 03 起依次後移（孔＝07）。
 * 諸葛（10）／李白（13）：無立繪圖（資產已刪）。
 */
const AV = `${import.meta.env.BASE_URL}resources/avatar`;
const BG = `${import.meta.env.BASE_URL}resources/background`;
const CODEX_ENTRIES: CodexEntry[] = [
  { id: 1,  name: '藺相如', title: '《廉頗藺相如列傳》', levelId: 1,
    img: `${AV}/lin_xiang_ru/lin_xiang_ru_character.webp`,
    weaponImg: `${AV}/lin_xiang_ru/lin_xiang_ru_weapon.webp`,
    bgImg: `${BG}/lian_lin_bg.webp`,
    bgObjectPosition: '37.7% 45%' },  // faceX 482/1280 — 偏左景
  { id: 2,  name: '廉頗',   title: '《廉頗藺相如列傳》', levelId: 1,
    img: `${AV}/lian_po/lian_po_character.webp`,
    weaponImg: `${AV}/lian_po/lian_po_weapon.webp`,
    bgImg: `${BG}/lian_lin_bg.webp`,
    bgObjectPosition: '66.3% 45%' },  // faceX 848/1280 — 偏右景
  { id: 3,  name: '柳宗元', title: '《始得西山宴遊記》', levelId: 2,
    img: `${AV}/liu_zong_yuan/liu_zong_yuan.webp` },
  { id: 4,  name: '范仲淹', title: '《岳陽樓記》', levelId: 3 },
  { id: 5,  name: '韓愈',   title: '《師說》', levelId: 4 },
  { id: 6,  name: '荀子',   title: '《勸學》', levelId: 5 },
  { id: 7,  name: '孔子',   title: '《論仁、論孝、論君子》', levelId: 6,
    img: `${AV}/kong_zi/kong_zi_character.webp` },
  { id: 8,  name: '孟子',   title: '《魚我所欲也》', levelId: 7 },
  { id: 9,  name: '莊子',   title: '《逍遙遊》', levelId: 8 },
  { id: 10, name: '諸葛亮', title: '《出師表》', levelId: 9 },
  { id: 11, name: '蘇洵',   title: '《六國論》', levelId: 10 },
  { id: 12, name: '王維',   title: '《山居秋暝》', levelId: 11 },
  { id: 13, name: '李白',   title: '《月下獨酌》', levelId: 11 },
  { id: 14, name: '杜甫',   title: '《登樓》', levelId: 11 },
  { id: 15, name: '蘇軾',   title: '《念奴嬌．赤壁懷古》', levelId: 12 },
  { id: 16, name: '李清照', title: '《聲聲慢．秋情》', levelId: 12 },
  { id: 17, name: '辛棄疾', title: '《青玉案．元夕》', levelId: 12 },
];

/**
 * 解鎖：遊客模式默認開通全部 17 位聖賢；正式帳戶依既有解鎖規則（廉／藺／柳／孔／諸葛＋已開關卡）。
 */
function isCodexUnlocked(id: number, levels: LevelConfig[], isGuest: boolean): boolean {
  if (isGuest) return true;
  if (id === 1 || id === 2) return true; // 廉／藺暫開，待關卡邏輯定案
  if (id === 3 || id === 7 || id === 10) return true;
  if (id === 13 && levels.find(l => l.id === 11)?.locked === false) return true;
  if (id === 12 || id === 14) return false;
  return false;
}

const CharacterTab: React.FC<CharacterTabProps> = ({ levels, onShowDetail, onBack }) => {
  const [isGuest, setIsGuest] = useState(false);
  useEffect(() => watchAuthState((s) => {
    setIsGuest(s.status === 'guest' || s.isGuest === true);
  }), []);

  const allCharacters = useMemo(() => {
    return CODEX_ENTRIES.map((entry) => {
      const levelData = levels.find(l => l.id === entry.levelId);
      const unlocked = isCodexUnlocked(entry.id, levels, isGuest);
      // 僅顯示擁有專屬立繪之角色；其餘未有設計圖者一律顯示「敬請期待」，絕不回落暫代圖
      const img = entry.img;
      return {
        id: entry.id,
        name: entry.name,
        img: img || '',
        weaponImg: entry.weaponImg,
        bgImg: entry.bgImg || levelData?.bgImg,
        bgObjectPosition: entry.bgObjectPosition,
        unlocked,
        title: entry.title,
        bgOpacity: 0.6,
        bgFilter: '',  // OFF：無 grayscale／contrast／brightness
        mixBlendMode: 'normal' as const,
        hasArt: Boolean(img),
      };
    });
  }, [levels, isGuest]);

  return (
    <div className="codex-outer flex-1 overflow-y-auto p-5 custom-scrollbar tab-slide-active relative" style={{ backgroundColor: 'transparent' }}>
      {onBack && (
        <div className="mb-3.5 flex items-center justify-between">
          <GuofengButton variant="back" data-testid="codex-back-to-party" onClick={onBack}>
            返回編成
          </GuofengButton>
          <span className="text-[10.5px] font-bold tracking-[0.2em]" style={{ color: 'var(--gf-gold-bright)' }}>
            豪杰圖鑒
          </span>
        </div>
      )}
      <div className="flex items-center justify-between mb-6 px-1">
        <div className="flex items-center gap-3">
          <div className="w-1 h-4 bg-[var(--gold-accent)]"></div>
          <span className="codex-outer-heading text-[13px] tracking-[6px] uppercase" style={{ color: 'var(--text-main)' }}><SoukouFb text="聖賢珍藏" /></span>
        </div>
        <span className="text-[10px] font-bold opacity-40" style={{ color: 'var(--text-sub)' }}>COLLECTION / {allCharacters.length}</span>
      </div>
      
      <div className="grid grid-cols-2 gap-x-5 gap-y-7">
        {allCharacters.map((char) => {
          const interactive = char.unlocked && char.hasArt;
          return (
          <div 
            key={char.id} 
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={interactive ? `${char.name}（${char.title}）` : undefined}
            onClick={() => interactive && onShowDetail(char)}
            onKeyDown={(e) => {
              if (interactive && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onShowDetail(char);
              }
            }}
            className={`
              aspect-[3/4.6] relative rounded-lg transition-all duration-700 overflow-hidden home-focus
              ${char.unlocked 
                ? 'shadow-[0_15px_35px_rgba(0,0,0,0.2)] active:scale-[0.98] cursor-pointer' 
                : 'grayscale-[0.8] opacity-100 shadow-sm'} 
            `}
            style={{ 
              backgroundColor: 'var(--gf-card-bg)', 
              '--card-bg': 'var(--gf-card-bg)',
              border: '1px solid var(--gf-card-border)',
              boxShadow: 'var(--gf-card-shadow), inset 0 0 0 1px var(--gf-card-inner-border)',
            } as React.CSSProperties}
          >
            {char.unlocked && char.bgImg && char.hasArt && (
              <div 
                className="absolute inset-0 z-0 pointer-events-none"
                style={{ opacity: char.bgOpacity, mixBlendMode: char.mixBlendMode }}
              >
                <img 
                  src={char.bgImg} 
                  alt="" 
                  className="w-full h-full object-cover"
                  style={{
                    filter: char.bgFilter,
                    objectPosition: char.bgObjectPosition || '50% 50%',
                  }}
                />
              </div>
            )}
            {/* 統一採用全站日／夜細金內線，與其餘分頁卡片色調完全一致 */}
            <div
              className="absolute inset-[6px] pointer-events-none rounded-sm z-10 border"
              style={{ borderColor: 'var(--gf-card-inner-border)' }}
            />

            <div 
              className={`absolute top-1 left-1 z-30 flex items-center justify-center transition-opacity duration-500`}
              style={{ opacity: char.unlocked ? 1 : 0.4 }}
            >
              <div className="relative w-8 h-8 flex items-center justify-center">
                <div 
                  className="absolute inset-0 bg-[#a32b2b] shadow-[1px_1px_4px_rgba(0,0,0,0.3)]" 
                  style={{ 
                    clipPath: 'polygon(0% 0%, 100% 0%, 95% 95%, 5% 100%)',
                    opacity: 0.9 
                  }}
                ></div>
                <span className="relative z-10 text-[11px] font-black text-[#f4f1ea] font-mono leading-none transform translate-y-[-1px]">
                  {char.id.toString().padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
              {char.unlocked && char.hasArt ? (
                <>
                  {char.weaponImg && (
                    <img
                      src={char.weaponImg}
                      alt=""
                      className="pointer-events-none"
                      style={portraitStyle(char.img, 'outer')}
                      draggable={false}
                    />
                  )}
                  <img 
                    src={char.img} 
                    alt="" 
                    className="drop-shadow-[0_12px_15px_rgba(0,0,0,0.4)]"
                    style={portraitStyle(char.img, 'outer')}
                    draggable={false}
                  />
                </>
              ) : (
                <span 
                  className="codex-outer-soon text-[24px] select-none pointer-events-none"
                  style={{ 
                    writingMode: 'vertical-rl',
                    textOrientation: 'upright',
                    letterSpacing: '0.3em',
                    color: 'var(--text-main)',
                    opacity: 0.3,
                    zIndex: 25,
                    transform: 'translateY(-10px)',
                    filter: 'drop-shadow(0 0 10px rgba(184, 134, 11, 0.2))'
                  }}
                >
                  <SoukouFb text="敬請期待" />
                </span>
              )}
            </div>

            <div className="absolute bottom-0 left-0 w-full z-20 pointer-events-none">
              <div
                className="h-16"
                style={{
                  background: 'linear-gradient(to top, var(--card-bg) 18%, color-mix(in srgb, var(--card-bg) 55%, transparent) 62%, transparent 100%)',
                }}
              ></div>
              <div className="absolute bottom-0 left-0 w-full pb-2.5 pt-2 flex flex-col items-center">
                <div
                  className={`w-6 h-[1px] mb-2 ${char.unlocked ? 'opacity-65' : 'opacity-25'}`}
                  style={{ backgroundColor: 'var(--gf-card-border)' }}
                />
                
                <div 
                  className="codex-outer-name text-[18px] tracking-[4px] mb-0.5 text-center px-2" 
                  style={{ 
                    color: 'var(--text-main)',
                    opacity: char.unlocked ? 1 : 0.48,
                    lineHeight: 1.2,
                    textShadow: '0 0 2px var(--card-bg), 0 0 6px var(--card-bg), 0 0 12px var(--card-bg)'
                  }}
                >
                  <SoukouFb text={char.name} />
                </div>
                
                <div 
                  className="codex-outer-title text-[10px] tracking-[1px] px-3 text-center" 
                  style={{ 
                    color: 'var(--gold-accent)',
                    opacity: char.unlocked ? 1 : 0.38,
                  }}
                >
                  <SoukouFb text={char.title} />
                </div>
              </div>
            </div>

            {(!char.unlocked || !char.hasArt) && (
              <div className="absolute inset-0 z-[25] bg-black/[0.02] pointer-events-none"></div>
            )}
          </div>
          );
        })}
      </div>
      <div className="h-10"></div>
    </div>
  );
};

export default React.memo(CharacterTab);
