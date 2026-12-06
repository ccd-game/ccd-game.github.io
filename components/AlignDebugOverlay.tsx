import React from 'react';

/**
 * 波次 1 虛線對位層（僅於 URL 含 `?align=1` 時顯示）。
 * 標示頂殼底邊（118px）、底殼頂邊（76px+sab）、content inset（16px）、
 * 返回鈕槽（32px）、BannerCard 外框與立繪金區（20%–82%）。
 */
export const AlignDebugOverlay: React.FC = () => {
  const isEnabled =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('align') === '1';

  if (!isEnabled) return null;

  return (
    <div
      data-testid="align-debug-overlay"
      className="pointer-events-none fixed inset-0 z-[99999] overflow-hidden"
      aria-hidden="true"
    >
      {/* chrome.top 底邊 (y = 118px) */}
      <div
        className="absolute left-0 right-0 border-b border-dashed border-[#00e5ff]/80"
        style={{ top: 'var(--chrome-top-h, 118px)' }}
      >
        <span className="absolute right-1 -top-3.5 text-[9px] font-mono px-1 rounded bg-black/70 text-[#00e5ff]">
          top 118
        </span>
      </div>

      {/* 卡片統一底線 (card bottom = bottom 76 + sab + 34 = y 734 @844) */}
      <div
        className="absolute left-0 right-0 border-t border-dashed border-[#00e676]/90"
        style={{ bottom: 'var(--content-card-bottom, calc(76px + 34px))' }}
      >
        <span className="absolute right-1 -top-3.5 text-[9px] font-mono px-1 rounded bg-black/75 text-[#00e676]">
          card btm
        </span>
      </div>

      {/* chrome.bottom 頂邊 (bottom = 76px + sab) */}
      <div
        className="absolute left-0 right-0 border-t border-dashed border-[#00e5ff]/80"
        style={{ bottom: 'calc(var(--chrome-bottom-h, 76px) + var(--chrome-sab, 0px))' }}
      >
        <span className="absolute right-1 top-0.5 text-[9px] font-mono px-1 rounded bg-black/70 text-[#00e5ff]">
          btm 76+sab
        </span>
      </div>

      {/* content 左右 inset (16px) */}
      <div
        className="absolute border-x border-dashed border-[#ff4081]/65"
        style={{
          top: 'var(--content-top, 118px)',
          bottom: 'calc(var(--chrome-bottom-h, 76px) + var(--chrome-sab, 0px))',
          left: 'var(--content-inset-x, 16px)',
          right: 'var(--content-inset-x, 16px)',
        }}
      />

      {/* BackButton 槽位 (h=32) */}
      <div
        className="absolute border border-dashed border-[#76ff03]/80 rounded-full"
        style={{
          top: 'calc(var(--content-top, 118px) + 8px)',
          left: 'var(--content-inset-x, 16px)',
          width: '72px',
          height: 'var(--back-btn-h, 32px)',
        }}
      >
        <span className="absolute left-full ml-1 top-1/2 -translate-y-1/2 text-[8px] font-mono px-1 rounded bg-black/70 text-[#76ff03] whitespace-nowrap">
          back 32
        </span>
      </div>

      {/* BannerCard 外框參考 */}
      <div
        className="absolute border border-dashed border-[#ffab40]/70"
        style={{
          top: 'calc(var(--content-top, 118px) + 14px)',
          left: 'var(--content-inset-x, 16px)',
          right: 'var(--content-inset-x, 16px)',
          height: 'var(--banner-card-h, clamp(148px, 24dvh, 180px))',
          borderRadius: 'var(--banner-card-radius, 14px)',
        }}
      >
        <span className="absolute right-1.5 top-1 text-[8px] font-mono px-1 rounded bg-black/70 text-[#ffab40]">
          banner 148–180
        </span>
      </div>

      {/* 立繪金區 20% 橫線 */}
      <div
        className="absolute left-0 right-0 border-t border-dashed border-[#ffd740]/75"
        style={{ top: 'var(--portrait-gold-top, 20%)' }}
      >
        <span className="absolute left-1 top-0.5 text-[9px] font-mono px-1 rounded bg-black/70 text-[#ffd740]">
          gold 20%
        </span>
      </div>

      {/* 立繪金區 82% 橫線 */}
      <div
        className="absolute left-0 right-0 border-t border-dashed border-[#ffd740]/75"
        style={{ top: 'var(--portrait-gold-bottom, 82%)' }}
      >
        <span className="absolute left-1 -top-3.5 text-[9px] font-mono px-1 rounded bg-black/70 text-[#ffd740]">
          gold 82%
        </span>
      </div>
    </div>
  );
};

export default AlignDebugOverlay;
