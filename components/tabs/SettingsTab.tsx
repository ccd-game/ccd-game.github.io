
import React, { useEffect, useState } from 'react';
import { watchAuthState, signOutUser, exitGuestMode, watchSurnameState, setSurnameEditorOpen, SurnameState, applyAuthPersistence } from '../../src/lib/firebase';
import { labelFor } from '../../src/lib/displayLabel';
import { loadSettings, updateSettings, pushSettingsIfSynced } from '../../src/lib/settingsStore';
import { loadMistakeNotebook } from '../../src/lib/mistakeNotebook';
import { GuofengButton, GuofengSectionHeader } from '../ui/GuofengUI';

interface SettingsTabProps {
  theme: 'light' | 'dark';
  onThemeToggle: () => void;
  bgmEnabled: boolean;
  onBgmToggle: () => void;
  bgmVolume: number;
  onVolumeChange: (val: number) => void;
  isActive?: boolean;
  onOpenRepractice?: () => void;
}

const AudioVisualizer = ({ active }: { active: boolean }) => (
  <div className="flex items-center gap-[3px] h-3">
    {[0.6, 1, 0.4, 0.8, 0.5].map((s, i) => (
      <div 
        key={i} 
        className={`w-[2px] bg-[var(--gold-accent)] rounded-full transition-all duration-500 ${active ? 'animate-visualizer' : 'h-[2px] opacity-30'}`} 
        style={{ height: active ? '100%' : '2px', animationDelay: `${i * 0.12}s`, animationDuration: `${0.5 + s}s` }}
      />
    ))}
  </div>
);

const IconSpeaker = ({ active }: { active: boolean }) => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    {active ? (
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>
    ) : (
      <line x1="23" y1="1" x2="1" y2="23"/>
    )}
  </svg>
);

const SettingsTab: React.FC<SettingsTabProps> = ({ theme, onThemeToggle, bgmEnabled, onBgmToggle, bgmVolume, onVolumeChange, isActive = true, onOpenRepractice }) => {
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [accountUid, setAccountUid] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => loadSettings().rememberMe);
  const [mistakeCount, setMistakeCount] = useState(() => loadMistakeNotebook().length);

  const [surname, setSurname] = useState<SurnameState | null>(null);

  useEffect(() => {
    setMistakeCount(loadMistakeNotebook().length);
  }, [isActive]);

  useEffect(() => {
    const syncMistakes = () => setMistakeCount(loadMistakeNotebook().length);
    window.addEventListener('ccd-mistakes-changed', syncMistakes);
    return () => window.removeEventListener('ccd-mistakes-changed', syncMistakes);
  }, []);

  useEffect(() => watchAuthState((s) => {
    setIsGuest(s.status === 'guest' || s.isGuest === true);
    setAccountEmail(s.status === 'authorized' ? s.user?.email ?? null : null);
    setAccountUid(s.status === 'authorized' ? s.user?.uid ?? null : null);
  }), []);
  useEffect(() => watchSurnameState(setSurname), []);

  const handleRememberMeChange = async (checked: boolean) => {
    setRememberMe(checked);
    updateSettings({ rememberMe: checked });
    void pushSettingsIfSynced(accountUid);
    try {
      await applyAuthPersistence(checked);
    } catch (e) {
      console.warn('applyAuthPersistence from Settings failed', e);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOutUser();
    } finally {
      setIsSigningOut(false);
    }
  };

  /** Clear guest and return to LoginGate for real Google sign-in. */
  const handleLoginAccount = () => {
    exitGuestMode();
  };

  return (
    <div
      className="flex-1 flex flex-col px-4 pt-2 tab-slide-active overflow-y-auto custom-scrollbar"
      style={{ backgroundColor: 'transparent', paddingBottom: 'var(--content-card-bottom-gap, 34px)' }}
    >
      {/* 統一標題樣式 */}
      <GuofengSectionHeader
        title="修煉環境設定"
        tag="SYSTEM"
        className="mb-3"
      />

      <div className="flex-1 w-full flex flex-col justify-between gap-2.5">
        {/* 溫故重煉場入口（通习入口，免體力不入金榜） */}
        <div
          data-testid="settings-open-repractice"
          className="gf-card flex items-center justify-between gap-3 p-4"
        >
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-[2px]" style={{ color: 'var(--text-main)' }}>
                溫故重煉
              </span>
              <span
                className="text-[9.5px] px-1.5 py-0.5 rounded-full border font-bold tracking-wider shrink-0"
                style={{ borderColor: 'var(--gf-card-border)', color: 'var(--gf-gold-bright)' }}
              >
                免體力
              </span>
            </div>
            <span className="text-[11px] opacity-80 leading-snug" style={{ color: 'var(--text-sub)' }}>
              {mistakeCount > 0
                ? `手札 ${mistakeCount} 題，專練錯題、不入金榜`
                : '手札尚空，先在關卡中答錯過再來'}
            </span>
          </div>
          <GuofengButton
            variant="jade"
            size="sm"
            onClick={() => onOpenRepractice?.()}
            className="shrink-0"
          >
            開始重煉
          </GuofengButton>
        </div>

        {/* 帳戶 */}
        <div className="gf-card flex flex-col gap-4 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-sm font-bold tracking-[2px]" style={{ color: 'var(--text-main)' }}>帳戶</span>
              <span className="text-[10px] opacity-60 font-bold truncate" style={{ color: 'var(--text-sub)' }} data-testid="settings-account-label">
                {isGuest ? '遊客' : (accountEmail ?? '未登入')}
              </span>
            </div>
            {isGuest ? (
              <button
                type="button"
                onClick={handleLoginAccount}
                data-testid="guest-login-account"
                className="guest-pill-btn"
              >
                登入學校帳戶
              </button>
            ) : (
              <button
                onClick={handleSignOut}
                disabled={isSigningOut || !accountEmail}
                className="shrink-0 px-4 py-2 rounded-full border text-sm font-bold tracking-[2px] transition-all active:scale-95 disabled:opacity-40"
                style={{ borderColor: 'var(--gold-accent)', color: 'var(--gold-accent)' }}
              >
                登出
              </button>
            )}
          </div>
          {isGuest ? (
            <div className="flex flex-col gap-1 min-w-0" data-testid="guest-cloud-hint">
              <span className="text-sm font-bold tracking-[2px]" style={{ color: 'var(--text-main)' }}>進度</span>
              <span className="text-[12px] leading-relaxed opacity-70" style={{ color: 'var(--text-sub)' }}>
                遊客模式只在本機暫存，不會保存進度。
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-sm font-bold tracking-[2px]" style={{ color: 'var(--text-main)' }}>排行榜名稱</span>
                  <span className="text-[10px] opacity-60 font-bold truncate" style={{ color: 'var(--text-sub)' }} data-testid="settings-display-label">
                    {surname?.ready && surname.school ? labelFor(surname.school, surname.surname) : '—'}
                  </span>
                </div>
                <button
                  onClick={() => setSurnameEditorOpen(true)}
                  disabled={!surname?.ready}
                  data-testid="change-surname"
                  className="shrink-0 px-4 py-2 rounded-full border text-sm font-bold tracking-[2px] transition-all active:scale-95 disabled:opacity-40"
                  style={{ borderColor: 'var(--gold-accent)', color: 'var(--gold-accent)' }}
                >
                  更改姓氏
                </button>
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none" style={{ color: 'var(--text-main)' }}>
                <input
                  type="checkbox"
                  data-testid="settings-remember-me"
                  checked={rememberMe}
                  onChange={(e) => handleRememberMeChange(e.target.checked)}
                  className="accent-[var(--gold-accent)] w-4 h-4"
                />
                記住我（關閉瀏覽器後保持登入）
              </label>
            </>
          )}
        </div>

        <div className="flex flex-col gap-4">
           {/* 主題切換 */}
           <div className="gf-card flex items-center justify-between p-4 transition-all">
             <div className="flex flex-col gap-1">
                <span className="text-lg font-black tracking-[2px]" style={{ color: 'var(--text-main)' }}>境界切換</span>
                <span className="text-[10px] opacity-60 font-bold" style={{ color: 'var(--text-sub)' }}>
                  {theme === 'light' ? '當前：日間模式' : '當前：黑夜模式'}
                </span>
             </div>
             
              <button 
                type="button"
                role="switch"
                aria-checked={theme === 'dark'}
                aria-label="境界切換"
                onClick={onThemeToggle}
                className={`w-[58px] h-8 rounded-full flex items-center px-1 transition-all duration-500 border relative overflow-hidden`}
                style={{ 
                  backgroundColor: theme === 'light' ? 'rgba(212, 175, 55, 0.2)' : 'rgba(14, 21, 19, 0.78)',
                  borderColor: 'var(--gold-accent)'
                }}
              >
                <div 
                  className="w-6 h-6 rounded-full flex items-center justify-center transition-all duration-500 shadow-lg z-10"
                  style={{ 
                    backgroundColor: theme === 'light' ? '#ffd700' : 'var(--gold-accent)',
                    transform: `translateX(${theme === 'light' ? '0' : '24px'})`
                  }}
                >
                 {theme === 'light' ? (
                   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="3.5" strokeLinecap="round">
                     <circle cx="12" cy="12" r="4"/>
                     <line x1="12" y1="2" x2="12" y2="4"/>
                     <line x1="12" y1="20" x2="12" y2="22"/>
                     <line x1="2" y1="12" x2="4" y2="12"/>
                     <line x1="20" y1="12" x2="22" y2="12"/>
                     <line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/>
                     <line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/>
                     <line x1="4.93" y1="19.07" x2="6.34" y2="17.66"/>
                     <line x1="17.66" y1="6.34" x2="19.07" y2="4.93"/>
                   </svg>
                 ) : (
                   <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="4"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                 )}
               </div>
             </button>
           </div>

           {/* 背景音樂切換 */}
           <div className="gf-card flex flex-col gap-4 p-4 transition-all">
             <div className="flex items-center justify-between">
               <div className="flex items-center gap-3">
                  <span className="text-lg font-black tracking-[2px]" style={{ color: 'var(--text-main)' }}>播放音樂</span>
                  <div className="mt-1">
                    <AudioVisualizer active={bgmEnabled && isActive} />
                  </div>
               </div>
               
               <button 
                 type="button"
                 role="switch"
                 aria-checked={bgmEnabled}
                 aria-label="播放音樂"
                 onClick={onBgmToggle}
                 className={`w-[58px] h-8 rounded-full flex items-center px-1 transition-all duration-500 border relative overflow-hidden`}
                 style={{ 
                   backgroundColor: bgmEnabled ? 'rgba(212, 175, 55, 0.2)' : 'rgba(14, 21, 19, 0.78)',
                   borderColor: 'var(--gold-accent)'
                 }}
               >
                 <div 
                   className={`w-6 h-6 rounded-full flex items-center justify-center transition-all duration-500 shadow-lg z-10`}
                   style={{ 
                     backgroundColor: bgmEnabled ? '#ffd700' : '#0e1513',
                     color: bgmEnabled ? '#0e1513' : 'var(--gold-accent)',
                     transform: `translateX(${bgmEnabled ? '24px' : '0'})`,
                     border: bgmEnabled ? 'none' : '1.5px solid var(--gold-accent)'
                   }}
                 >
                   <IconSpeaker active={bgmEnabled} />
                 </div>
               </button>
             </div>

             {/* 音量滑塊 - 僅在開起音樂時顯示 */}
             <div
               className={`transition-all duration-500 flex flex-col gap-3 overflow-hidden ${bgmEnabled ? 'max-h-24 opacity-100 mt-2' : 'max-h-0 opacity-0'}`}
               aria-hidden={!bgmEnabled}
               inert={!bgmEnabled || undefined}
             >
                <div className="flex items-center justify-between px-1">
                   <div className="flex items-center gap-2 opacity-60">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-main)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                         <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                         <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
                      </svg>
                      <span className="text-[10px] font-bold tracking-[2px]" style={{ color: 'var(--text-main)' }}>音量調節</span>
                   </div>
                   <span className="text-[12px] font-black tabular-nums" style={{ color: 'var(--gold-accent)' }}>{Math.round(bgmVolume * 100)}%</span>
                </div>
                <div className="px-1 py-2">
                   <input 
                      type="range" 
                      disabled={!bgmEnabled}
                      aria-label="音量調節"
                      min="0" 
                      max="1"
                      step="0.01" 
                      value={bgmVolume} 
                      onInput={(e) => onVolumeChange(parseFloat((e.target as HTMLInputElement).value))}
                      onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onPointerDown={(e) => e.stopPropagation()}
                      className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[var(--gold-accent)]"
                      style={{ 
                        background: `linear-gradient(to right, var(--gold-accent) ${bgmVolume * 100}%, rgba(128,128,128,0.2) ${bgmVolume * 100}%)`,
                        WebkitAppearance: 'none',
                        // 父層 main 為 pan-y；讓滑桿可水平拖曳
                        touchAction: 'none'
                      }}
                   />
                </div>
             </div>
           </div>
        </div>

        <div className="gf-card flex items-center justify-between p-3.5 opacity-80">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-bold tracking-[2px]" style={{ color: 'var(--text-main)' }}>版本資訊</span>
            <span className="text-[9.5px] opacity-50 tracking-[1.5px] uppercase" style={{ color: 'var(--text-sub)' }}>HKDSE Classics RPG © 2024</span>
          </div>
          <span className="text-[10px] font-black" style={{ color: 'var(--gold-accent)' }}>v{__APP_VERSION__}</span>
        </div>
      </div>
    </div>
  );
};

export default React.memo(SettingsTab);
