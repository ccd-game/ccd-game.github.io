import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

/* ============================================================================
 * 《文言地城》國風產品級複用 UI 元件庫（GuofengUI）
 * 統一全站視覺語言：回紋委角雙框卡、鎏金確認鍵、玄玉取消鍵、返回上頁卷耳鍵、標題印列與彈窗殼
 * ============================================================================ */

export interface GuofengCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'panel' | 'elevated' | 'inset';
  /** 是否顯示四隅鎏金回紋角飾與內細框（預設 panel/elevated 開啟） */
  ornate?: boolean;
}

export const GuofengCard: React.FC<GuofengCardProps> = ({
  variant = 'panel',
  ornate = variant !== 'inset',
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`gf-card ${variant === 'elevated' ? 'gf-card--elevated' : variant === 'inset' ? 'gf-card--inset' : ''} ${className}`}
    {...rest}
  >
    {ornate && (
      <>
        <span className="gf-card-inner-frame" aria-hidden="true" />
        <span className="gf-corner gf-corner--tl" aria-hidden="true" />
        <span className="gf-corner gf-corner--tr" aria-hidden="true" />
        <span className="gf-corner gf-corner--bl" aria-hidden="true" />
        <span className="gf-corner gf-corner--br" aria-hidden="true" />
      </>
    )}
    <div className="relative z-[3] h-full">{children}</div>
  </div>
);

export interface GuofengButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'confirm' | 'jade' | 'cancel' | 'back' | 'danger';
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
    className={`gf-btn gf-btn--${variant} ${variant !== 'back' ? `gf-btn--${size}` : ''} ${className}`}
    {...rest}
  >
    {variant === 'back' && (
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    )}
    {children}
  </button>
);

export const GuofengSectionHeader: React.FC<{
  title: string;
  tag?: string;
  right?: React.ReactNode;
  className?: string;
}> = ({ title, tag, right, className = '' }) => (
  <div className={`flex items-center justify-between gap-2 px-1 ${className}`}>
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
      className="absolute inset-0 z-[100025] flex items-center justify-center px-4 py-6 bg-black/75 backdrop-blur-md animate-simpleFadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? title}
        className="gf-card gf-card--elevated relative w-full max-w-[358px] max-h-[84%] flex flex-col overflow-hidden text-left"
      >
        <span className="gf-card-inner-frame" aria-hidden="true" />
        <span className="gf-corner gf-corner--tl" aria-hidden="true" />
        <span className="gf-corner gf-corner--tr" aria-hidden="true" />
        <span className="gf-corner gf-corner--bl" aria-hidden="true" />
        <span className="gf-corner gf-corner--br" aria-hidden="true" />

        <div
          className="relative z-[3] px-5 pt-4 pb-3 border-b flex items-start justify-between gap-2"
          style={{ borderColor: 'var(--gf-card-inner-border)' }}
        >
          <div className="min-w-0">
            <h3 className="text-[16px] font-black tracking-[0.18em] truncate" style={{ color: 'var(--gf-gold-bright)' }}>
              {title}
            </h3>
            {subtitle && (
              <p className="text-[10.5px] opacity-75 mt-0.5 leading-snug" style={{ color: 'var(--text-sub)' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="shrink-0 w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold active:scale-90"
            style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)' }}
          >
            ✕
          </button>
        </div>

        <div className="relative z-[3] flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 py-3.5">
          {children}
        </div>

        {footer && (
          <div
            className="relative z-[3] px-4 py-3 border-t flex items-center justify-end gap-2"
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
