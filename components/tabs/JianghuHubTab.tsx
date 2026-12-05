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
  subtitle: string;
  badge: string;
  available: boolean;
  detailLine: string;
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
      subtitle: '十二篇章・文言地城歷練',
      badge: `已解鎖 ${openLevelsCount}/${levels.length}`,
      available: true,
      detailLine: '單人破陣闖關，解鎖十二篇範文考題與溫故手札',
      artWebp: `${MODES_BASE}/mode-campaign.webp`,
      artPng: `${MODES_BASE}/mode-campaign.png`,
      accentHex: '#f0d484',
    },
    {
      id: 'coop-boss',
      title: '共鬥',
      subtitle: '公會首領戰・全校共討',
      badge: '暫未開放',
      available: false,
      detailLine: '超高血攻強化首領＋特殊禁制，按輸出％分紅機緣',
      artWebp: `${MODES_BASE}/mode-coop-boss.webp`,
      artPng: `${MODES_BASE}/mode-coop-boss.png`,
      accentHex: '#f59e0b',
    },
    {
      id: 'guild-war',
      title: '公會戰',
      subtitle: '七校總體戰・戰國據點攻防',
      badge: '暫未開放',
      available: false,
      detailLine: '週末兩日七校沙盤城池戰・十二篇章駐防對決',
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
        tag="三途出陣"
        className="mb-3 shrink-0"
      />

      <div className="flex-1 flex flex-col gap-3.5 justify-start">
        {modeCards.map((mode) => (
          <button
            key={mode.id}
            type="button"
            data-testid={`jianghu-mode-${mode.id}`}
            onClick={() => handleCardClick(mode)}
            className="gf-card gf-card--elevated group relative w-full min-h-[146px] flex-1 max-h-[178px] text-left transition-transform active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
          >
            {/* 模式專屬底圖 */}
            <picture className="absolute inset-0 block w-full h-full pointer-events-none">
              <source srcSet={mode.artWebp} type="image/webp" />
              <img
                src={mode.artPng}
                alt=""
                draggable={false}
                className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
                  mode.available ? '' : 'saturate-[0.82] brightness-[0.88]'
                }`}
              />
            </picture>

            {/* 暗色可讀性保護漸層（兼顧日夜高對比） */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  theme === 'dark'
                    ? 'linear-gradient(90deg, rgba(6,14,11,0.58) 0%, rgba(6,14,11,0.22) 58%, rgba(6,14,11,0.08) 100%)'
                    : 'linear-gradient(90deg, rgba(10,20,16,0.52) 0%, rgba(10,20,16,0.18) 58%, transparent 100%)',
              }}
              aria-hidden="true"
            />

            {/* 內細金框與四隅回紋角飾 */}
            <span className="gf-card-inner-frame" aria-hidden="true" />
            <span className="gf-corner gf-corner--tl" aria-hidden="true" />
            <span className="gf-corner gf-corner--tr" aria-hidden="true" />
            <span className="gf-corner gf-corner--bl" aria-hidden="true" />
            <span className="gf-corner gf-corner--br" aria-hidden="true" />

            {/* 卡片內容層 */}
            <div className="relative z-[3] h-full p-4 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2
                      className="text-[24px] leading-none font-black tracking-[0.14em] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
                      style={{ fontFamily: 'var(--font-display)', color: '#fbf2d8' }}
                    >
                      {mode.title}
                    </h2>
                  </div>
                  <p className="mt-1.5 text-[11.5px] font-bold tracking-[0.14em] text-[#f0dfb8] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                    {mode.subtitle}
                  </p>
                </div>

                <span
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-black tracking-[0.14em] border backdrop-blur-sm ${
                    mode.available
                      ? 'bg-emerald-950/80 border-[#d4af37]/75 text-[#f7e6ba]'
                      : 'bg-black/65 border-white/25 text-[#e5dcc5]'
                  }`}
                >
                  {mode.badge}
                </span>
              </div>

              <div className="flex items-end justify-between gap-3 pt-3">
                <p className="text-[10.5px] leading-snug text-[#e8dfcb]/90 max-w-[74%] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                  {mode.detailLine}
                </p>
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
