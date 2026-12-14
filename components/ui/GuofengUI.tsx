import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

/* ============================================================================
 * 《文言地城》國風產品級實繪複用 UI 元件庫（GuofengUI）
 * 統一採用實繪無損去背圖像資產：九宮格雙金回紋卡框（日／夜）、雙龍鎏金確認牌匾、
 * 玄翠回紋取消牌匾、卷耳雲紋返回上頁鍵與蓮花卷軸彈窗橫樑。
 * ============================================================================ */

export interface GuofengCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'panel' | 'elevated' | 'inset' | 'banner';
  ornate?: boolean;
}

export const GuofengCard: React.FC<GuofengCardProps> = ({
  variant = 'panel',
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`gf-card ${
      variant === 'elevated'
        ? 'gf-card--elevated'
        : variant === 'inset'
          ? 'gf-card--inset'
          : variant === 'banner'
            ? 'gf-card--banner'
            : ''
    } ${className}`}
    {...rest}
  >
    <div className="relative z-[3] h-full">{children}</div>
  </div>
);

export interface GuofengButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'confirm' | 'jade' | 'cancel' | 'back' | 'back-overlay' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const GuofengButton: React.FC<GuofengButtonProps> = ({
  variant = 'confirm',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}) => (
  <button
    type={type}
    className={`gf-btn gf-btn--${variant} ${variant !== 'back' && variant !== 'back-overlay' ? `gf-btn--${size}` : ''} ${className}`}
    {...rest}
  >
    {children}
  </button>
);

export const GuofengSectionHeader: React.FC<{
  title: string;
  tag?: string;
  right?: React.ReactNode;
  className?: string;
}> = ({ title, tag, right, className = '' }) => (
  <div className={`flex items-center justify-between gap-2 min-h-[var(--section-header-h,28px)] shrink-0 ${className}`}>
    <div className="flex items-center gap-2.5 min-w-0">
      <span
        className="w-1.5 h-4 rounded-full shrink-0"
        style={{ background: 'var(--gf-gold-metal)' }}
        aria-hidden="true"
      />
      <span
        className="text-[13px] font-black tracking-[0.28em] truncate"
        style={{ color: 'var(--text-main)' }}
      >
        {title}
      </span>
      {tag && (
        <span
          className="text-[9.5px] px-1.5 py-0.5 rounded border font-bold tracking-wider shrink-0"
          style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)' }}
        >
          {tag}
        </span>
      )}
    </div>
    {right && <div className="shrink-0">{right}</div>}
  </div>
);

export const GuofengModalShell: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
  ariaLabel?: string;
}> = ({ title, subtitle, onClose, footer, children, ariaLabel }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const host = typeof document !== 'undefined' ? (document.getElementById('root') ?? document.body) : null;
  if (!host) return null;

  return createPortal(
    <div
      className="absolute inset-0 z-[100025] flex items-center justify-center px-3 py-6 bg-black/75 backdrop-blur-md animate-simpleFadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? title}
        className="gf-card gf-card--elevated relative w-full max-w-[366px] max-h-[85%] flex flex-col overflow-visible text-left"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        <div className="relative z-[4] px-2 pt-1 pb-2 flex flex-col items-center">
          <div className="gf-modal-banner">
            <h3
              className="text-[15px] font-black tracking-[0.16em] truncate"
              style={{ color: 'var(--text-main)', fontFamily: 'var(--font-display)' }}
            >
              {title}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-bold active:scale-90"
              style={{ borderColor: 'var(--gf-card-border)', color: 'var(--text-sub)', backgroundColor: 'var(--gf-back-bg)' }}
            >
              ✕
            </button>
          </div>
          {subtitle && (
            <p className="text-[10.5px] opacity-80 mt-0.5 text-center px-2 leading-snug" style={{ color: 'var(--text-sub)' }}>
              {subtitle}
            </p>
          )}
        </div>

        <div className="relative z-[3] flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3 py-2">
          {children}
        </div>

        {footer && (
          <div
            className="relative z-[3] px-3 py-2.5 border-t flex items-center justify-end gap-2"
            style={{ borderColor: 'var(--gf-card-inner-border)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    host
  );
};
