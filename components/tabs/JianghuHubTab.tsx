import React, { useEffect, useState } from 'react';
import { LevelConfig } from '../../types';
import { isGuestAuth, watchAuthState } from '../../src/lib/firebase';
import DungeonTab from './DungeonTab';
import { GuofengButton, GuofengSectionHeader } from '../ui/GuofengUI';
import { CoopBossPreviewModal, GuildWarPreviewModal } from '../modals/GuildModeModals';

interface JianghuHubTabProps {
  levels: LevelConfig[];
  onSelect: (l: LevelConfig) => void;
  theme: 'light' | 'dark';
  isActive?: boolean;
  onDrawerOpenChange?: (open: boolean) => void;
}

const MODES_BASE = `${import.meta.env.BASE_URL}resources/ui/modes`;

interface ModeCardMeta {
  id: 'campaign' | 'coop-boss' | 'guild-war';
  title: string;
  badge: string;
  available: boolean;
  artWebp: string;
  artPng: string;
  artNightWebp?: string;
  artNightPng?: string;
  objectPosition?: string;
  accentHex: string;
}

const JianghuHubTab: React.FC<JianghuHubTabProps> = ({
  levels,
  onSelect,
  theme,
  isActive = true,
  onDrawerOpenChange,
}) => {
  const [inCampaign, setInCampaign] = useState(false);
  const [previewModal, setPreviewModal] = useState<'coop-boss' | 'guild-war' | null>(null);
  const [isGuest, setIsGuest] = useState(() => isGuestAuth());

  useEffect(() => watchAuthState((s) => {
    setIsGuest(s.status === 'guest' || s.isGuest === true);
  }), []);

  const openLevelsCount = isGuest ? levels.length : levels.filter((l) => !l.locked).length;

  useEffect(() => {
    // 江湖大廳不覆蓋主頁山水底圖；進入闖關時交回 DungeonTab 控制抽屜底紙狀態
    if (!inCampaign) {
      onDrawerOpenChange?.(false);
    }
  }, [inCampaign, onDrawerOpenChange]);

  useEffect(() => {
    if (!inCampaign || !isActive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInCampaign(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inCampaign, isActive]);

  if (inCampaign) {
    return (
      <div className="flex-1 flex flex-col min-h-0 relative" data-testid="jianghu-campaign-view">
        <div className="shrink-0 px-3.5 pt-2 pb-1.5 flex items-center justify-start gap-2 z-[35]">
          <GuofengButton
            variant="back"
            data-testid="campaign-back-to-hub"
            onClick={() => setInCampaign(false)}
          >
            返回
          </GuofengButton>
        </div>
        <div className="flex-1 min-h-0 flex flex-col">
          <DungeonTab
            levels={levels}
            onSelect={onSelect}
            theme={theme}
            isActive={isActive}
            onDrawerOpenChange={onDrawerOpenChange}
          />
        </div>
      </div>
    );
  }

  const modeCards: ModeCardMeta[] = [
    {
      id: 'campaign',
      title: '闖關',
      badge: `已解鎖 ${openLevelsCount}/${levels.length}`,
      available: true,
      artWebp: `${MODES_BASE}/mode-campaign.webp`,
      artPng: `${MODES_BASE}/mode-campaign.png`,
      artNightWebp: `${MODES_BASE}/mode-campaign-night.webp`,
      artNightPng: `${MODES_BASE}/mode-campaign-night.png`,
      objectPosition: '50% 48%',
      accentHex: '#f0d484',
    },
    {
      id: 'coop-boss',
      title: '共鬥',
      badge: isGuest ? '預覽開放' : '暫未開放',
      available: isGuest,
      artWebp: `${MODES_BASE}/mode-coop-boss-warm.webp`,
      artPng: `${MODES_BASE}/mode-coop-boss-warm.png`,
      artNightWebp: `${MODES_BASE}/mode-coop-boss-night.webp`,
      artNightPng: `${MODES_BASE}/mode-coop-boss-night.png`,
      objectPosition: '50% 48%',
      accentHex: '#f59e0b',
    },
    {
      id: 'guild-war',
      title: '公會戰',
      badge: isGuest ? '預覽開放' : '暫未開放',
      available: isGuest,
      artWebp: `${MODES_BASE}/mode-guild-war.webp`,
      artPng: `${MODES_BASE}/mode-guild-war.png`,
      artNightWebp: `${MODES_BASE}/mode-guild-war-night.webp`,
      artNightPng: `${MODES_BASE}/mode-guild-war-night.png`,
      objectPosition: '50% 48%',
      accentHex: '#93c5fd',
    },
  ];

  const handleCardClick = (mode: ModeCardMeta) => {
    if (mode.id === 'campaign') {
      setInCampaign(true);
    } else {
      setPreviewModal(mode.id);
    }
  };

  return (
    <div
      className="flex-1 flex flex-col px-4 pt-2 pb-4 overflow-y-auto custom-scrollbar tab-slide-active"
      data-testid="jianghu-hub"
      style={{ backgroundColor: 'transparent' }}
    >
      <GuofengSectionHeader
        title="江湖歷練"
        className="mb-3 shrink-0"
      />

      <div className="flex-1 flex flex-col gap-3.5 justify-start">
        {modeCards.map((mode) => {
          const hasNightArt = Boolean(mode.artNightWebp && mode.artNightPng);
          const useNightArt = theme === 'dark' && hasNightArt;
          const activeWebp = useNightArt ? mode.artNightWebp! : mode.artWebp;
          const activePng = useNightArt ? mode.artNightPng! : mode.artPng;
          return (
          <button
            key={mode.id}
            type="button"
            data-testid={`jianghu-mode-${mode.id}`}
            onClick={() => handleCardClick(mode)}
            className="gf-card gf-card--banner group relative w-full min-h-[148px] flex-1 max-h-[180px] text-left transition-transform active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
          >
            {/* 模式專屬宋韻清透底圖（已有專屬夜圖者於夜間直接換圖不重壓濾鏡；未解鎖卡片套用變暗遮罩） */}
            <picture
              key={`${mode.id}-${useNightArt ? 'night' : 'day'}`}
              className="absolute inset-0 block w-full h-full pointer-events-none"
            >
              <source srcSet={activeWebp} type="image/webp" />
              <img
                src={activePng}
                alt=""
                draggable={false}
                style={mode.objectPosition ? { objectPosition: mode.objectPosition } : undefined}
                className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
                  !mode.available
                    ? 'brightness-[0.52] saturate-[0.65]'
                    : theme === 'dark' && !hasNightArt
                      ? 'brightness-[0.68] contrast-[1.08] saturate-[0.90]'
                      : ''
                }`}
              />
            </picture>

            {/* 未解鎖卡片統一變暗遮罩（清楚區分已解鎖／未開放） */}
            {!mode.available ? (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: 'linear-gradient(90deg, rgba(8,14,12,0.68) 0%, rgba(8,14,12,0.46) 55%, rgba(8,14,12,0.36) 100%)',
                }}
                aria-hidden="true"
              />
            ) : (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    theme === 'dark'
                      ? 'linear-gradient(90deg, rgba(6,15,12,0.72) 0%, rgba(6,15,12,0.28) 46%, rgba(6,15,12,0.06) 100%)'
                      : 'linear-gradient(90deg, rgba(250,247,239,0.70) 0%, rgba(250,247,239,0.22) 38%, transparent 60%)',
                }}
                aria-hidden="true"
              />
            )}

            {/* 卡片內容層：極簡呈現，僅保留標題與必要狀態，取消入陣／預覽字眼 */}
            <div className="relative z-[3] h-full p-4 flex flex-col justify-between">
              <div className="flex items-center gap-2.5 flex-wrap max-w-[72%]">
                <h2
                  className="text-[26px] leading-none font-black tracking-[0.16em]"
                  style={{
                    fontFamily: 'var(--font-display)',
                    color: !mode.available || theme === 'dark' ? '#fbf2d8' : '#1b2620',
                    textShadow:
                      !mode.available || theme === 'dark'
                        ? '0 2px 10px rgba(0, 0, 0, 0.88)'
                        : '0 1px 10px rgba(252, 249, 240, 0.95)',
                  }}
                >
                  {mode.title}
                </h2>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-full text-[9.5px] font-black tracking-[0.12em] border backdrop-blur-sm ${
                    mode.available
                      ? 'bg-[#183329]/90 border-[#c99e3c]/80 text-[#f8ecc8]'
                      : 'bg-black/65 border-white/25 text-[#e5dcc5]'
                  }`}
                >
                  {mode.badge}
                </span>
              </div>
            </div>
          </button>
          );
        })}
      </div>

      {previewModal === 'coop-boss' && (
        <CoopBossPreviewModal onClose={() => setPreviewModal(null)} />
      )}
      {previewModal === 'guild-war' && (
        <GuildWarPreviewModal onClose={() => setPreviewModal(null)} />
      )}
    </div>
  );
};

export default React.memo(JianghuHubTab);
