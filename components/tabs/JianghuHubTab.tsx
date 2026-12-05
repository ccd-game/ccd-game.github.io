import React, { useEffect, useState } from 'react';
import { LevelConfig } from '../../types';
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

  const openLevelsCount = levels.filter((l) => !l.locked).length;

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
        <div className="shrink-0 px-3.5 pt-2 pb-1.5 flex items-center justify-between gap-2 z-[35]">
          <GuofengButton
            variant="back"
            data-testid="campaign-back-to-hub"
            onClick={() => setInCampaign(false)}
          >
            返回江湖
          </GuofengButton>
          <span
            className="text-[11px] font-black tracking-[0.22em] px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: 'var(--gf-back-bg)',
              borderColor: 'var(--gf-card-border)',
              color: 'var(--gf-gold-bright)',
            }}
          >
            闖關・十二篇章
          </span>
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
      accentHex: '#f0d484',
    },
    {
      id: 'coop-boss',
      title: '共鬥',
      badge: '暫未開放',
      available: false,
      artWebp: `${MODES_BASE}/mode-coop-boss.webp`,
      artPng: `${MODES_BASE}/mode-coop-boss.png`,
      accentHex: '#f59e0b',
    },
    {
      id: 'guild-war',
      title: '公會戰',
      badge: '暫未開放',
      available: false,
      artWebp: `${MODES_BASE}/mode-guild-war.webp`,
      artPng: `${MODES_BASE}/mode-guild-war.png`,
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
        {modeCards.map((mode) => (
          <button
            key={mode.id}
            type="button"
            data-testid={`jianghu-mode-${mode.id}`}
            onClick={() => handleCardClick(mode)}
            className="gf-card gf-card--banner group relative w-full min-h-[148px] flex-1 max-h-[180px] text-left transition-transform active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
          >
            {/* 模式專屬宋韻清透底圖（日間保留宣紙青綠原色，夜間微調月夜墨翠氛圍） */}
            <picture className="absolute inset-0 block w-full h-full pointer-events-none">
              <source srcSet={mode.artWebp} type="image/webp" />
              <img
                src={mode.artPng}
                alt=""
                draggable={false}
                className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
                  theme === 'dark'
                    ? mode.available
                      ? 'brightness-[0.68] contrast-[1.08] saturate-[0.90]'
                      : 'brightness-[0.58] contrast-[1.06] saturate-[0.76]'
                    : mode.available
                      ? ''
                      : 'saturate-[0.86] brightness-[0.96]'
                }`}
              />
            </picture>

            {/* 日／夜自適應極輕左霧（日間宣紙淡霧配墨字，夜間玄墨淡霧配鎏金字，絕不以厚黑幕破壞宋畫） */}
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

            {/* 內細金框與四隅回紋角飾 */}
            <span className="gf-card-inner-frame" aria-hidden="true" />
            <span className="gf-corner gf-corner--tl" aria-hidden="true" />
            <span className="gf-corner gf-corner--tr" aria-hidden="true" />
            <span className="gf-corner gf-corner--bl" aria-hidden="true" />
            <span className="gf-corner gf-corner--br" aria-hidden="true" />

            {/* 卡片內容層：極簡呈現，僅保留標題、必要狀態（已解鎖／暫未開放）與入口小鍵，完全不遮擋主畫 */}
            <div className="relative z-[3] h-full p-4 flex flex-col justify-between">
              <div className="flex items-center gap-2.5 flex-wrap max-w-[68%]">
                <h2
                  className="text-[26px] leading-none font-black tracking-[0.16em]"
                  style={{
                    fontFamily: 'var(--font-display)',
                    color: theme === 'dark' ? '#fbf2d8' : '#1b2620',
                    textShadow:
                      theme === 'dark'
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
                      : 'bg-[#23211d]/80 border-[#b68a28]/45 text-[#efe5cf]'
                  }`}
                >
                  {mode.badge}
                </span>
              </div>

              <div className="flex items-end justify-end pt-3">
                <span
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10.5px] font-black tracking-widest border transition-transform group-hover:translate-x-0.5"
                  style={{
                    background: mode.available
                      ? 'var(--gf-gold-metal)'
                      : 'rgba(16, 26, 23, 0.82)',
                    color: mode.available ? '#14110b' : mode.accentHex,
                    borderColor: mode.available ? '#f7e3a1' : 'rgba(212, 175, 55, 0.45)',
                  }}
                >
                  {mode.available ? '入陣' : '預覽'}
                  <span aria-hidden="true">▸</span>
                </span>
              </div>
            </div>
          </button>
        ))}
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
