import React, { useEffect, useRef, useState } from 'react';
import {
  AuthState,
  applyAuthPersistence,
  canEnterGame,
  enterGuestMode,
  exitGuestMode,
  signInWithGoogle,
  signOutUser,
} from '../src/lib/firebase';
import { ALLOWED_EMAIL_DOMAINS } from '../src/config/auth';
import { loadSettings, updateSettings } from '../src/lib/settingsStore';

const ALLOWED_DOMAIN_LABEL = ALLOWED_EMAIL_DOMAINS.map(d => `@${d}`).join('、');

const GoogleIcon = () => (
  <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
  </svg>
);

export interface LoginGateProps {
  onLogin: () => void;
  isExiting: boolean;
  authState: AuthState;
}

const LoginGate: React.FC<LoginGateProps> = ({ onLogin, isExiting, authState }) => {
  const [isActivating, setIsActivating] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => loadSettings().rememberMe);
  const enterAfterSignIn = useRef(false);
  const isAuthorized = canEnterGame(authState);
  const isGuest = authState.status === 'guest' || authState.isGuest;

  const handleRememberMeChange = async (checked: boolean) => {
    setRememberMe(checked);
    updateSettings({ rememberMe: checked });
    try {
      await applyAuthPersistence(checked);
    } catch (e) {
      console.warn('applyAuthPersistence failed', e);
    }
  };

  // 登入頁不再播進場動畫（原本的透視形變＋推軌鏡頭已移除）：直接進入遊戲
  const handleEnter = () => {
    if (isActivating) return;
    setIsActivating(true);
    onLogin();
  };

  // 只使用 Google 登入；網域及電郵驗證檢查於 src/lib/firebase.ts 統一處理
  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    enterAfterSignIn.current = true;
    try {
      await signInWithGoogle();
    } finally {
      setIsSigningIn(false);
    }
  };

  /** Teacher guest path: no Firebase Auth; domain gate does not apply. 按下即直接進入遊戲（按鈕不會先變成「進入地城」） */
  const handleGuestEnter = () => {
    if (isActivating || isSigningIn) return;
    setIsActivating(true);
    enterAfterSignIn.current = true;
    enterGuestMode();
  };

  // 新登入／遊客進入後（身分已生效）直接進入遊戲，不播動畫
  useEffect(() => {
    if (canEnterGame(authState) && enterAfterSignIn.current) {
      enterAfterSignIn.current = false;
      setIsActivating(true);
      onLogin();
    } else if (authState.status === 'rejected' || authState.status === 'signedOut') {
      if (!isSigningIn) enterAfterSignIn.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState.status]);

  return (
    <div className={`absolute inset-0 z-[99999] flex flex-col items-center justify-start bg-[#dfd2bc] transition-opacity duration-500 ease-out ${isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'} overflow-hidden`}>
      <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none">
        {/* 頂部雲霞無縫延展層，承接 390×844 畫布最上方天色 */}
        <img
          src={`${import.meta.env.BASE_URL}resources/background/bg_loginscreen.webp`}
          alt=""
          aria-hidden="true"
          className="absolute top-0 left-0 w-full h-[38%] object-cover object-top scale-y-[-1] scale-110 blur-[10px] select-none pointer-events-none"
        />
        {/* 主底圖：貼底滿寬拉遠（左右零裁切），頂緣柔化融合雲層 */}
        <img
          src={`${import.meta.env.BASE_URL}resources/background/bg_loginscreen.webp`}
          alt="背景"
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 16%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 16%)',
          }}
          className="absolute bottom-0 left-0 w-full h-auto max-w-none select-none pointer-events-none"
        />
      </div>

      <div className="relative z-20 mt-[152px] flex flex-col items-center w-full px-4">
        <img
          src={`${import.meta.env.BASE_URL}resources/background/bg_logingamename.webp`}
          alt="遊戲名稱"
          className="w-[95%] max-w-[675px] h-auto drop-shadow-[0_0_15px_rgba(212,175,55,0.3)]"
        />
      </div>

      <div className="absolute bottom-[20px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-full px-8">
        {authState.message && (
          <div
            role="alert"
            data-testid="login-error"
            className="pointer-events-auto mb-3 w-full max-w-[360px] rounded-2xl border border-[#e0675a]/70 bg-black/80 px-5 py-3 text-center text-[14px] leading-relaxed text-[#ffd9d2] shadow-[0_0_30px_rgba(0,0,0,0.6)]"
          >
            {authState.message}
          </div>
        )}

        {isAuthorized && !isActivating && !enterAfterSignIn.current ? (
          <>
            <div className="relative w-full max-w-[320px] pointer-events-auto">
              <div className="absolute inset-0 bg-[#d4af37]/10 blur-2xl rounded-full"></div>
              <button
                onClick={handleEnter}
                disabled={isActivating}
                className="w-full py-3 bg-black/70 text-[#d4af37] border-2 border-[#d4af37]/40 rounded-full font-bold text-xl tracking-[16px] indent-[16px] transition-all duration-300 active:scale-95 active:bg-black/90 shadow-[0_0_30px_rgba(0,0,0,0.6)] hover:border-[#d4af37] relative z-30"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                進入地城
              </button>
            </div>

            {!isActivating && (isGuest ? (
              <p className="login-identity pointer-events-auto !mt-2 !text-[#f8e7b5] [text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_0_10px_rgba(0,0,0,0.75)]" data-testid="login-guest-identity">
                目前身分：遊客
                <button type="button" onClick={() => exitGuestMode()} className="login-link">改用學校帳戶登入</button>
              </p>
            ) : (
              <p className="mt-2 pointer-events-auto text-center text-xs text-[#f8e7b5] [text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_0_10px_rgba(0,0,0,0.75)]">
                已登入：{authState.user?.email}
                <button onClick={() => signOutUser()} className="ml-2 underline hover:text-[#f0d484]">切換帳戶</button>
              </p>
            ))}
          </>
        ) : (
          <>
            <div className="relative w-full max-w-[320px] pointer-events-auto">
              <div className="absolute inset-0 bg-[#d4af37]/10 blur-2xl rounded-full"></div>
              <button
                onClick={handleGoogleSignIn}
                disabled={isSigningIn || authState.status === 'loading'}
                data-testid="google-sign-in"
                className="w-full py-2.5 px-4 bg-black/70 text-[#d4af37] border-2 border-[#d4af37]/40 rounded-full font-bold text-[15px] tracking-[1px] whitespace-nowrap transition-all duration-300 active:scale-95 active:bg-black/90 shadow-[0_0_30px_rgba(0,0,0,0.6)] hover:border-[#d4af37] disabled:opacity-60 relative z-30 flex items-center justify-center gap-2.5"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                <span className="shrink-0 w-7 h-7 rounded-full bg-white flex items-center justify-center"><GoogleIcon /></span>
                {authState.status === 'loading' ? '正在確認登入狀態…' : isSigningIn ? '登入中…' : '以學校 Google 帳戶登入'}
              </button>
            </div>
            <label className="mt-2 pointer-events-auto flex items-center gap-2 text-xs text-[#f8e7b5] [text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_0_10px_rgba(0,0,0,0.75)] cursor-pointer select-none">
              <input type="checkbox" data-testid="remember-me" checked={rememberMe} onChange={(e) => handleRememberMeChange(e.target.checked)} className="accent-[#d4af37] w-3.5 h-3.5" />
              記住我（關閉瀏覽器後保持登入）
            </label>
            <p className="mt-1 text-center text-xs text-[#f8e7b5] [text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_0_10px_rgba(0,0,0,0.75)]">只限 {ALLOWED_DOMAIN_LABEL} 學生帳戶</p>

            {/* 次要入口：遊客（不經 Firebase Auth） */}
            <div className="login-or !my-2 !text-xs !text-[#f8e7b5] [text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_0_10px_rgba(0,0,0,0.75)]" aria-hidden="true">或</div>
            <button
              type="button"
              onClick={handleGuestEnter}
              disabled={isSigningIn || isActivating || authState.status === 'loading'}
              data-testid="guest-enter"
              aria-describedby="guest-enter-caption"
              className="login-guest-btn !text-[15px] !bg-black/60 pointer-events-auto"
              style={{ minHeight: 'calc(45px / var(--game-scale, 1))' }}
            >
              遊客進入
            </button>
            <p id="guest-enter-caption" className="login-guest-caption !mt-1.5 !text-[11px] !leading-snug !text-[#f4ecdc] [text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_0_10px_rgba(0,0,0,0.75)]">遊客模式不會保存進度，亦不會登上排行榜</p>
          </>
        )}
      </div>
    </div>
  );
};

export default React.memo(LoginGate);
