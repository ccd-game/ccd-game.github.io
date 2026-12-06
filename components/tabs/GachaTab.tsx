
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { GachaItem, pullGacha, Rarity } from '../../src/lib/gachaSystem';
import { subscribeToUser, CURRENT_USER, updateUserJiyuan, spendUserJiyuan, watchAuthState, UserData } from '../../src/lib/firebase';
import { GuofengButton } from '../ui/GuofengUI';

const RARITY_COLORS = {
  [Rarity.COMMON]: { 
    text: 'text-slate-400', 
    border: 'border-slate-500/30', 
    bg: 'bg-slate-500/10', 
    glow: 'shadow-[0_0_15px_rgba(148,163,184,0.2)]',
    bottomGlow: 'bg-slate-400/20'
  },
  [Rarity.RARE]: { 
    text: 'text-blue-400', 
    border: 'border-blue-500/50', 
    bg: 'bg-blue-500/10', 
    glow: 'shadow-[0_0_20px_rgba(59,130,246,0.4)]',
    bottomGlow: 'bg-blue-400/30'
  },
  [Rarity.EPIC]: { 
    text: 'text-purple-400', 
    border: 'border-purple-500/60', 
    bg: 'bg-purple-500/10', 
    glow: 'shadow-[0_0_25px_rgba(168,85,247,0.5)]',
    bottomGlow: 'bg-purple-400/40'
  },
  [Rarity.LEGENDARY]: { 
    text: 'text-amber-400', 
    border: 'border-amber-500/80', 
    bg: 'bg-amber-500/15', 
    glow: 'shadow-[0_0_40px_rgba(245,158,11,0.6)]',
    bottomGlow: 'bg-amber-400/50'
  },
};

interface GachaTabProps {
  onIsSummoningChange: (isSummoning: boolean) => void;
  isActive?: boolean;
}

const GachaTab: React.FC<GachaTabProps> = ({ onIsSummoningChange, isActive = true }) => {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isSummoning, setIsSummoning] = useState(false);
  const [results, setResults] = useState<GachaItem[] | null>(null);
  const [charging, setCharging] = useState(false);
  const [lastCount, setLastCount] = useState<number>(1);
  const summonTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (summonTimerRef.current != null) window.clearTimeout(summonTimerRef.current);
  }, []);

  useEffect(() => watchAuthState((s) => {
    setIsGuest(s.status === 'guest' || s.isGuest === true);
  }), []);

  useEffect(() => {
    const unsubscribe = subscribeToUser(CURRENT_USER, (data) => {
      setUserData(data);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    onIsSummoningChange(isSummoning);
  }, [isSummoning, onIsSummoningChange]);

  const handleSummon = async (count: number) => {
    if (charging) return;
    const cost = count === 1 ? 10 : 45;
    const isTestMode = !userData || userData.jiyuan < cost;

    setLastCount(count);
    setIsSummoning(true);
    setCharging(true);
    setResults(null);

    if (!isTestMode && userData) {
      try {
        if (isGuest) {
          await updateUserJiyuan(CURRENT_USER, userData.jiyuan - cost);
        } else {
          await spendUserJiyuan(cost);
        }
      } catch (e) {
        console.error('扣除機緣失敗', e);
      }
    }

    if (summonTimerRef.current != null) window.clearTimeout(summonTimerRef.current);
    summonTimerRef.current = window.setTimeout(() => {
      summonTimerRef.current = null;
      setCharging(false);
      const newItems = pullGacha(count);
      setResults(newItems);
    }, 1500);
  };

  const closeResults = () => {
    setResults(null);
    setIsSummoning(false);
  };

  const hasEnoughOne = (userData?.jiyuan || 0) >= 10;
  const hasEnoughFive = (userData?.jiyuan || 0) >= 45;

  return (
    <div
      className="flex-1 flex flex-col items-center justify-between px-4 pt-2 tab-slide-active relative overflow-y-auto overflow-x-hidden"
      style={{ backgroundColor: 'transparent', paddingBottom: 'var(--content-card-bottom-gap, 34px)' }}
    >
      {/* 背景裝飾法陣（僅在本分頁顯示時運轉，背景保活零耗電） */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-10">
        <motion.div 
          animate={isActive ? { rotate: 360 } : false}
          transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
          className="w-[600px] h-[600px] rounded-full border border-dashed"
          style={{ borderColor: 'var(--gold-accent)' }}
        />
        <motion.div 
          animate={isActive ? { rotate: -360 } : false}
          transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
          className="absolute w-[450px] h-[450px] rounded-full border border-double border-2"
          style={{ borderColor: 'var(--gold-accent)' }}
        />
      </div>

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-sm">
        {/* 召喚中心裝飾：實繪星宿羅盤法陣 PNG */}
        <div className="w-56 h-56 relative mb-8 flex items-center justify-center">
            <motion.img
              src={`${import.meta.env.BASE_URL}resources/ui/kit/gacha-circle.webp`}
              alt=""
              draggable={false}
              animate={isActive ? { rotate: 360, scale: charging ? 1.18 : 1 } : { scale: 1 }}
              transition={{ rotate: { duration: 24, repeat: Infinity, ease: "linear" }, scale: { duration: 0.5 } }}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
              style={{ filter: charging ? 'drop-shadow(0 0 28px rgba(240,212,132,0.85))' : 'drop-shadow(0 8px 24px rgba(0,0,0,0.45))' }}
            />
            
            <AnimatePresence>
              {charging && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1.5 }}
                  exit={{ opacity: 0, scale: 2 }}
                  className="absolute inset-0 rounded-full bg-white blur-3xl z-0"
                />
              )}
            </AnimatePresence>

            <div className="relative z-10 flex items-center justify-center pointer-events-none">
               <div className="text-5xl font-black" style={{ color: '#f7e6ba', textShadow: '0 2px 14px rgba(0,0,0,0.92), 0 0 18px rgba(212,175,55,0.65)' }}>訪</div>
            </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <h3 className="text-2xl font-black tracking-[8px] mb-1" style={{ color: 'var(--text-main)' }}>尋訪聖賢</h3>
          <p className="text-[11px] tracking-[3px] opacity-50" style={{ color: 'var(--text-sub)' }}>
            天命感召 ・ 聖賢歸位
          </p>
        </motion.div>
      </div>

      <div className="relative z-10 flex flex-col items-center w-full max-w-sm">
        <div className="flex items-center gap-2 mb-6 px-4 py-1.5 rounded-full" style={{ backgroundColor: 'var(--panel-bg)', border: '1px solid var(--panel-border)' }}>
          <span className="text-[11px] font-bold" style={{ color: 'var(--gold-accent)' }}>現有機緣</span>
          <span className="text-[14px] font-black" style={{ color: 'var(--text-main)' }}>{userData?.jiyuan || 0}</span>
        </div>
        {isGuest && (
          <p className="gacha-guest-note" data-testid="gacha-guest-hint">
            遊客的機緣只在本機暫存，不會保存
          </p>
        )}

        <div className="flex gap-3 w-full">
          <GuofengButton
            variant="cancel"
            size="lg"
            onClick={() => handleSummon(1)}
            disabled={isSummoning}
            className="flex-1 !flex-col !gap-0.5 !py-2.5 !min-h-[60px]"
          >
            <span className="text-[14px] font-black">{hasEnoughOne ? '探索一次' : '測試召喚'}</span>
            <span className={`text-[10.5px] font-bold ${!hasEnoughOne ? 'opacity-50 line-through' : 'text-[#f0d484]'}`}>✨ 10 機緣</span>
          </GuofengButton>
          
          <GuofengButton
            variant="confirm"
            size="lg"
            onClick={() => handleSummon(5)}
            disabled={isSummoning}
            className="flex-1 !flex-col !gap-0.5 !py-2.5 !min-h-[60px]"
          >
            <span className="text-[14px] font-black">{hasEnoughFive ? '探索五次' : '測試召喚'}</span>
            <span className={`text-[10.5px] font-black opacity-80 ${!hasEnoughFive ? 'opacity-40 line-through' : ''}`}>✨ 45 機緣</span>
          </GuofengButton>
        </div>
      </div>

      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {results && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="gf-shanshui-night-overlay absolute inset-0 z-[1000] flex flex-col items-center justify-center p-4"
            >
              <motion.h4 
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="text-2xl font-black text-white tracking-[8px] mb-8"
              >
                尋訪所得
              </motion.h4>
              
              <div className="w-full relative py-2 group">
                {/* 滾動容器感應區 */}
                <div 
                  className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory px-4 items-center"
                  style={{ 
                    scrollPadding: '0 4rem',
                    maskImage: 'linear-gradient(to right, transparent, black 15%, black 85%, transparent)',
                    WebkitMaskImage: 'linear-gradient(to right, transparent, black 15%, black 85%, transparent)'
                  }}
                >
                  <div className={`flex py-10 px-[56px] gap-4 ${results.length <= 2 ? 'mx-auto justify-center' : ''}`}>
                    {results.map((item, idx) => (
                      <motion.div
                        key={`${item.id}-${idx}`}
                        initial={{ scale: 0.5, x: 50, opacity: 0, rotateY: 45 }}
                        animate={{ scale: 1, x: 0, opacity: 1, rotateY: 0 }}
                        transition={{ 
                          delay: idx * 0.1, 
                          type: "spring", 
                          stiffness: 100, 
                          damping: 15 
                        }}
                        whileHover={{ 
                          scale: 1.05, 
                          zIndex: 50,
                          y: -10,
                          transition: { duration: 0.2 }
                        }}
                        className={`relative shrink-0 snap-center w-56 aspect-[0.75] p-8 flex flex-col items-center justify-center text-center overflow-hidden transition-shadow ${RARITY_COLORS[item.rarity].glow}`}
                        style={{
                          backgroundImage: `url(${import.meta.env.BASE_URL}resources/ui/kit/gacha-result-card.webp)`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                      {/* 稀有度標籤 */}
                      <div className={`absolute top-6 left-6 text-[10px] font-black px-2 py-0.5 rounded-full uppercase bg-[#11211b]/90 z-10 border border-[#d4af37]/50 ${RARITY_COLORS[item.rarity].text}`}>
                        {item.rarity === Rarity.LEGENDARY ? '傳說' : item.rarity === Rarity.EPIC ? '史詩' : item.rarity === Rarity.RARE ? '稀有' : '普通'}
                      </div>
                      
                      <div className="text-lg font-black mb-1 relative z-10 text-[#1b150c]">
                        {item.name}
                      </div>
                      
                      <div className="text-[11px] text-[#5c4a26] font-bold tracking-[2px] relative z-10">
                        {item.type === 'CHARACTER' ? '人物' : item.type === 'WEAPON' ? '神兵' : '道具'}
                      </div>

                      {item.rarity === Rarity.LEGENDARY && (
                        <motion.div 
                          animate={{ opacity: [0.1, 0.4, 0.1] }}
                          transition={{ duration: 1.5, repeat: Infinity }}
                          className="absolute inset-0 bg-gradient-to-t from-amber-400/20 to-transparent pointer-events-none z-0"
                        />
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
              
              {/* 滑動提示 */}
              {results.length > 1 && (
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 opacity-30">
                  {results.map((_, i) => (
                    <div key={i} className="w-1.5 h-1.5 rounded-full bg-white" />
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-3 w-full max-w-[348px] mt-6">
              <GuofengButton variant="cancel" size="md" onClick={closeResults} className="flex-1">
                收入行囊
              </GuofengButton>
              <GuofengButton variant="confirm" size="md" onClick={() => handleSummon(lastCount)} className="flex-1">
                再試一次（{userData?.jiyuan || 0}）
              </GuofengButton>
            </div>
          </motion.div>
          )}
        </AnimatePresence>,
        document.getElementById('root') ?? document.body
      )}
    </div>
  );
};

export default React.memo(GachaTab);
