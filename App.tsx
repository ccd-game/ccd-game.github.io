
import React, { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from 'react';
import { GameStatus, GameState, Question, LevelConfig, getBossAttackStyle, isWeaponAttackStyle, weaponAttackTiming, X_SLASH_TIMING } from './types';
import { BATTLE_ANCHORS, BATTLE_SCENES, battleAnchorKey, computeBattleLayout, computeGroundedBattle } from './data/battleLayout';
import { MAX_HP, TURN_TIME, ANIMATION_CONFIG, UI_STATIC_TEXT, BOSS_MAX_HP, CORRECT_ANSWER_DAMAGE, WRONG_ANSWER_DAMAGE, BOSS_HP_SPEECH_THRESHOLDS, QUESTIONS_EXHAUSTED_POLICY } from './constants';
import { computeDamageDetail, playerHpAfterBossHit } from './src/lib/battleRules';
import { newBattleOrder, isQuestionsExhausted } from './src/lib/battleQuestions';
import { deriveCinematicActive, isBattleIntroStage, useCinematicAttribute } from './src/lib/cinematic';
import type { DamagePopupData } from './components/DamageMultiplierPopup';
import type { CharacterDetailProps } from './components/CharacterDetailView';
import { AlignDebugOverlay } from './components/AlignDebugOverlay';
import { LEVELS_DATA } from './data/levels';
import { collectHomeTabArt, preloadAllArtInBackground, preloadHomeFonts } from './src/lib/artPreload';
import { evaluateInput, editableCellCount } from './src/utils/answerMatch';
import InkSplash from './components/InkSplash';
import BootLoadingMask from './components/BootLoadingMask';
import LoginGate from './components/LoginGate';
import AudioManager, { AudioManagerHandle, applyVolumeToTracks } from './components/AudioManager';
import { watchAuthState, AuthState, canEnterGame, watchSurnameState, watchSurnameEditor, setSurnameEditorOpen, SurnameState, recordLevelClear, deductUserStamina, refundUserStamina, clearStaminaRefundable } from './src/lib/firebase';
import { useBattleRecorder } from './src/lib/useBattleRecorder';
import { ENTER_EXIT_ITEM_MS, ENTER_EXIT_MS, ENTER_EXIT_STAGGER_MS, ENTER_REDUCED_FADE_MS, ENTER_REDUCED_SCENE_FADE_MS, ENTER_SCENE_FADE_MS, enterExitTotalMs, HomeSceneBox, measureHomeScene, preloadBattleImages, prefersReducedMotion, setEnterFreeze, setHomePause, syncHeroAnimations } from './src/lib/enterTransition';
import EnterModeModal from './components/EnterModeModal';
import StaminaModal from './components/StaminaModal';
import { GuofengButton, GuofengCard } from './components/ui/GuofengUI';
import { StaminaAttemptGuard } from './src/lib/stamina';
import type { VictoryClear } from './src/lib/battleRecorder';
import {
  loadMistakeNotebook,
  markMasteredInNotebook,
  recordMistakeInNotebook,
  upsertBattleMistake,
  type BattleMistakeItem,
  type BattleSummary,
} from './src/lib/mistakeNotebook';
import {
  applySkillDamageBoost,
  applySkillStateDelta,
  castBattleSkill,
  emptyBattleBuffs,
  initBattleSkillSlots,
  tickBattleSkillsAfterTurn,
  type BattleSkillBuffs,
  type BattleSkillSlot,
  type SkillCastToast,
} from './src/lib/battleSkills';
import { loadPartyState } from './src/lib/partySystem';
import {
  applyDamageToLevel1State,
  createLevel1PhaseState,
  ENRAGE_DAMAGE_MULTIPLIER,
  pickQuestionIndexForPhase,
  type Level1BattleState,
} from './src/lib/level1MultiBoss';
import { loadSettings, updateSettings, subscribeSettings, pushSettingsIfSynced } from './src/lib/settingsStore';

const loadQuestionBankModule = () => import('./src/lib/questionBankLoader');

// 入陣轉場：戰鬥 UI 可先預載；預載完成後直接同步渲染（不經 Suspense，避免交接前多等一個 fallback 週期）
function preloadableLazy<P extends object>(factory: () => Promise<{ default: React.ComponentType<P> }>) {
  let Loaded: React.ComponentType<P> | null = null;
  const Lazy = lazy(factory);
  // 掛載時決定用哪個（之後不切換，避免中途重掛）
  const Wrapped = (props: P) => {
    const [C] = useState<React.ComponentType<P>>(() => Loaded ?? (Lazy as unknown as React.ComponentType<P>));
    return React.createElement(C, props);
  };
  Wrapped.preload = () => factory().then(m => { Loaded = m.default; });
  return Wrapped;
}

// Heavy screens / battle UI — code-split; LoginGate stays in this module for first paint.
// MenuScreen 改用 preloadableLazy：在登入頁預載完成後即可同步掛載，無 Suspense 黑屏閃爍
const MenuScreen = preloadableLazy(() => import('./components/MenuScreen'));
const BattleArea = preloadableLazy(() => import('./components/BattleArea'));
const DamageMultiplierPopup = preloadableLazy(() => import('./components/DamageMultiplierPopup'));
const SkillPanel = preloadableLazy(() => import('./components/SkillPanel'));
const InputPad = preloadableLazy(() => import('./components/InputPad'));
const GameOverScreen = lazy(() => import('./components/GameOverScreen'));
const VictoryScreen = lazy(() => import('./components/VictoryScreen'));
const HUD = preloadableLazy(() => import('./components/HUD'));
const QuestionBox = preloadableLazy(() => import('./components/QuestionBox'));
const SlotsInterface = preloadableLazy(() => import('./components/SlotsInterface'));
const BossSpeech = preloadableLazy(() => import('./components/BossSpeech'));
const SurnamePicker = lazy(() => import('./components/SurnamePicker'));
const RepracticeModal = lazy(() => import('./components/RepracticeModal'));

/** Minimal Suspense fallback matching boot ink (dark, no flash). */
const SoftFallback: React.FC = () => (
  <div className="absolute inset-0 bg-[#0a0a0a]" aria-hidden="true" data-soft-fallback />
);

/** 入陣：交接前先載入戰鬥畫面與題庫分塊 */
const preloadBattleChunks = () => Promise.all([
  BattleArea.preload(), DamageMultiplierPopup.preload(), SkillPanel.preload(), InputPad.preload(), HUD.preload(), QuestionBox.preload(), SlotsInterface.preload(), BossSpeech.preload(), loadQuestionBankModule(),
]).then(() => undefined, () => undefined);

const App: React.FC = () => {
  // Settings prefs: hydrate from localStorage before first paint/audio
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadSettings().theme);
  const [bgmEnabled, setBgmEnabled] = useState(() => loadSettings().bgmEnabled);
  const [bgmVolume, setBgmVolume] = useState(() => loadSettings().bgmVolume);
  const volumePersistTimerRef = useRef<number | null>(null);
  const pendingVolumeRef = useRef<number | null>(null);

  const [authState, setAuthState] = useState<AuthState>({ status: 'loading', user: null, message: null, isGuest: false });
  const authStateRef = useRef(authState);
  authStateRef.current = authState;

  const pushCloud = () => {
    const uid = authStateRef.current.status === 'authorized' ? authStateRef.current.user?.uid : null;
    void pushSettingsIfSynced(uid);
  };

  const handleThemeToggle = useCallback(() => {
    setTheme(prev => {
      const next = prev === 'light' ? 'dark' : 'light';
      updateSettings({ theme: next });
      pushCloud();
      return next;
    });
  }, []);

  const handleBgmToggle = useCallback(() => {
    setBgmEnabled(prev => {
      const next = !prev;
      updateSettings({ bgmEnabled: next });
      pushCloud();
      return next;
    });
  }, []);

  const handleVolumeChange = useCallback((val: number) => {
    setBgmVolume(val);
    // 同步寫入 Audio（不仰賴 useEffect 多一幀）；persist 仍 150ms debounce
    applyVolumeToTracks(val);
    pendingVolumeRef.current = val;
    if (volumePersistTimerRef.current != null) {
      window.clearTimeout(volumePersistTimerRef.current);
    }
    volumePersistTimerRef.current = window.setTimeout(() => {
      if (pendingVolumeRef.current != null) {
        updateSettings({ bgmVolume: pendingVolumeRef.current });
        pendingVolumeRef.current = null;
        pushCloud();
      }
      volumePersistTimerRef.current = null;
    }, 150);
  }, []);

  useEffect(() => {
    return () => {
      if (volumePersistTimerRef.current != null) {
        window.clearTimeout(volumePersistTimerRef.current);
        volumePersistTimerRef.current = null;
      }
      if (pendingVolumeRef.current != null) {
        updateSettings({ bgmVolume: pendingVolumeRef.current });
        pendingVolumeRef.current = null;
      }
    };
  }, []);

  useEffect(() => subscribeSettings((prefs) => {
    setTheme(prefs.theme);
    setBgmEnabled(prefs.bgmEnabled);
    setBgmVolume(prefs.bgmVolume);
  }), []);

  const [isAppVisible, setIsAppVisible] = useState(true);
  const [isBooting, setIsBooting] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoginExiting, setIsLoginExiting] = useState(false);

  const [levelQuestions, setLevelQuestions] = useState<Question[]>([]);
  /** 本場戰鬥的出題次序（每場開始時洗牌；見 src/lib/battleQuestions.ts）。ref 供非同步流程讀取最新值 */
  const [battleQuestions, setBattleQuestions] = useState<Question[]>([]);
  const battleQuestionsRef = useRef<Question[]>([]);
  const [isQuestionsFetching, setIsQuestionsFetching] = useState(false);
  /** 體力不足視窗：fullInMs 供文案「約 {time} 後回滿」 */
  const [staminaModalFullInMs, setStaminaModalFullInMs] = useState<number | null>(null);
  /** 溫故重煉場彈窗狀態（levelId 為 null 代表通习入口全庫抽題；不扣體力） */
  const [repracticeTarget, setRepracticeTarget] = useState<{ open: false } | { open: true; levelId: number | null }>({ open: false });
  /** 本場戰敗已實際返還體力（供戰敗畫面一行提示） */
  const [staminaRefunded, setStaminaRefunded] = useState(false);
  const staminaGuardRef = useRef(new StaminaAttemptGuard());

  const [currentLevel, setCurrentLevel] = useState<LevelConfig | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [viewingCharacter, setViewingCharacter] = useState<CharacterDetailProps['char'] | null>(null);

  const [gameState, setGameState] = useState<GameState>({
    playerHp: 0, maxPlayerHp: MAX_HP, enemyHp: BOSS_MAX_HP, maxEnemyHp: BOSS_MAX_HP,
    currentQuestionIndex: 0, timer: TURN_TIME, isTurnActive: false,
    status: GameStatus.MENU, userInput: [], usedIndices: new Set(), isPaused: false
  });

  const [introStage, setIntroStage] = useState<string>('none');
  /** 入陣無縫轉場：prep＝預載中；mount＝戰鬥頁已在主頁底下掛好；exit＝頂欄／抽屜／導覽滑出；done＝撤下主頁 */
  const [enterPhase, setEnterPhase] = useState<'idle' | 'prep' | 'mount' | 'exit' | 'done'>('idle');
  const [enterReduced, setEnterReduced] = useState(false);
  /** 主頁預覽場景幾何（戰鬥背景與人物沿用） */
  const [homeBox, setHomeBox] = useState<HomeSceneBox | null>(null);
  /** 交接期間背景與人物直接顯示；開場進到 Boss 現身時交回原流程 */
  const [enterHold, setEnterHold] = useState(false);
  const [enterAssetsReady, setEnterAssetsReady] = useState(false);
  const battleClipRef = useRef<HTMLDivElement>(null);
  const exitDoneRef = useRef<(() => void) | null>(null);
  const [bossSpeechMsg, setBossSpeechMsg] = useState<string | null>(null);
  const [isSpeechDimmed, setIsSpeechDimmed] = useState(false);
  const [bgDimDuration, setBgDimDuration] = useState(400);
  const [showInputPadUI, setShowInputPadUI] = useState(false);
  const [showSlotsUI, setShowSlotsUI] = useState(false);
  const [isInputPadExiting, setIsInputPadExiting] = useState(false);
  const [suppressExitAnim, setSuppressExitAnim] = useState(false);
  const [shuffledOptions, setShuffledOptions] = useState<string[]>([]);
  const [enemyAnimState, setEnemyAnimState] = useState<'idle' | 'hurt' | 'attack'>('idle');
  const [isPlayerHurt, setIsPlayerHurt] = useState(false);
  const [isBossSlashActive, setIsBossSlashActive] = useState(false);
  const [isPlayerSlashActive, setIsPlayerSlashActive] = useState(false);
  const [isConverging, setIsConverging] = useState(false);
  const [isScreenFlash, setIsScreenFlash] = useState(false);
  const [isScreenShaking, setIsScreenShaking] = useState(false);
  const [isSlotsFalling, setIsSlotsFalling] = useState(false);
  const [isInputErrorDimmed, setIsInputErrorDimmed] = useState(false);
  const [isTimerPulse, setIsTimerPulse] = useState(false);
  const [skillPanelShown, setSkillPanelShown] = useState(false);
  const [lastImpactIndex, setLastImpactIndex] = useState<number | null>(null);
  const [isPauseExiting, setIsPauseExiting] = useState(false);
  const [isFatalDefeat, setIsFatalDefeat] = useState(false);
  const [isInkActive, setIsInkActive] = useState(false);

  const audioManagerRef = useRef<AudioManagerHandle>(null);

  // 戰鬥區尺寸（ResizeObserver；Boss 版面只由此尺寸與已知的立繪錨點計算，不讀取其他 DOM 版面）
  const appRootRef = useRef<HTMLDivElement>(null);
  const [appSize, setAppSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = appRootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      const r = entries[0]?.contentRect;
      if (r) setAppSize(prev => (prev.w === r.width && prev.h === r.height ? prev : { w: r.width, h: r.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => watchAuthState(setAuthState), []);
  const isAuthorized = canEnterGame(authState);
  const isGuest = authState.status === 'guest' || authState.isGuest;

  const [surnameState, setSurnameStateLocal] = useState<SurnameState | null>(null);
  const [surnameEditorOpen, setSurnameEditorOpenLocal] = useState(false);
  useEffect(() => watchSurnameState(setSurnameStateLocal), []);
  useEffect(() => watchSurnameEditor(setSurnameEditorOpenLocal), []);

  useEffect(() => {
    if (!isAuthorized) {
      setIsLoggedIn(false);
      setIsLoginExiting(false);
      setCurrentLevel(null);
      setGameState(p => ({ ...p, status: GameStatus.MENU, isPaused: false, isTurnActive: false }));
    }
  }, [isAuthorized]);

  useEffect(() => {
    const handleVisibilityChange = () => setIsAppVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // 登入頁三張圖載完（開機遮罩結束）後，立即在背景預載主頁五個標籤頁的程式碼、圖資與字型（不擋登入按鈕）
  useEffect(() => {
    if (isBooting) return;
    void MenuScreen.preload();
    void import('./components/CharacterDetailView').catch(() => undefined);
    void preloadHomeFonts();
    void preloadAllArtInBackground(collectHomeTabArt(LEVELS_DATA));
  }, [isBooting]);

  // Boot preload: login background and title first (level art follows in the background after boot, low priority).
  const preloadAssets = useMemo(() => [
    `${import.meta.env.BASE_URL}resources/background/bg_loginscreen.webp`,
    `${import.meta.env.BASE_URL}resources/background/bg_logingamename.webp`,
  ], []);

  const timerRef = useRef<number | null>(null);
  const gameInstanceIdRef = useRef<number>(0);
  // 通關計時及紀錄（只在 VICTORY 記錄；見 src/lib/battleRecorder.ts）
  /** 結算畫面顯示的實際入帳經驗（未達防作弊下限／調試 WIN 為 0） */
  const [victoryExpGained, setVictoryExpGained] = useState(0);
  /** 結算畫面顯示的實際入帳機緣與是否首通 */
  const [victoryJiyuanGained, setVictoryJiyuanGained] = useState(0);
  const [victoryIsFirstClear, setVictoryIsFirstClear] = useState(false);
  /** 結算畫面顯示的本場戰績與錯題手札 */
  const [battleSummary, setBattleSummary] = useState<BattleSummary | null>(null);
  const streakRef = useRef(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const maxStreakRef = useRef(0);
  const correctCountRef = useRef(0);
  const wrongCountRef = useRef(0);
  const questionWrongThisTurnRef = useRef(false);
  const preBattleReviewedRef = useRef(false);
  const sessionMistakesRef = useRef<BattleMistakeItem[]>([]);
  // 戰鬥五槽主動技狀態（與廟堂隊伍聯動；見 src/lib/battleSkills.ts）
  const [skillSlots, setSkillSlots] = useState<(BattleSkillSlot | null)[]>([null, null, null, null, null]);
  const skillSlotsRef = useRef<(BattleSkillSlot | null)[]>(skillSlots);
  const [skillBuffs, setSkillBuffs] = useState<BattleSkillBuffs>(() => emptyBattleBuffs());
  const skillBuffsRef = useRef<BattleSkillBuffs>(skillBuffs);
  const [skillToast, setSkillToast] = useState<SkillCastToast | null>(null);
  const [skillCastVfx, setSkillCastVfx] = useState<(SkillCastToast & { avatar?: string }) | null>(null);
  const skillToastIdRef = useRef(0);
  const skillToastTimerRef = useRef<number | null>(null);
  const skillVfxTimerRef = useRef<number | null>(null);
  // 第一篇《廉頗藺相如列傳》三階段雙 Boss 戰狀態
  const [level1State, setLevel1State] = useState<Level1BattleState | null>(null);
  const level1StateRef = useRef<Level1BattleState | null>(null);
  const usedL1QuestionsRef = useRef<Set<number>>(new Set());
  /** 備援：若 VICTORY 時 session 尚未被 runVictorySequence 取走，仍寫入 */
  const handleVictoryClear = useCallback((clear: VictoryClear) => {
    recordLevelClear(clear)
      .then((outcome) => {
        if (outcome?.recorded) {
          setVictoryExpGained(outcome.expGained);
          setVictoryJiyuanGained(outcome.jiyuanGained);
          setVictoryIsFirstClear(outcome.previous === null);
        }
      })
      .catch((e) => console.error('通關紀錄寫入失敗', e));
  }, []);
  // 速度傷害：完成作答（最後一次點選）當刻的剩餘秒數（小數），由倒數計時器的整數秒＋上次跳秒後經過的時間推算
  const gameStateRef = useRef<GameState>(gameState);
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);
  const lastTickAtRef = useRef<number>(0);
  const answerRemainingRef = useRef<number | null>(null);
  const [damagePopup, setDamagePopup] = useState<DamagePopupData | null>(null);
  const damagePopupIdRef = useRef<number>(0);
  // 戰鬥判定（HP 歸零即勝）：避免 useCallback 閉包讀到舊 state，以及同一回合被答題／超時重複結算
  /** 本場已說過的 HP 門檻台詞 */
  const triggeredHpThresholdsRef = useRef<Set<number>>(new Set());
  /** 本回合已在結算（答對／答錯／超時），在下一回合開始前不再接受其他結算 */
  const turnLockRef = useRef<boolean>(false);
  /** 本場已分勝負（勝利或戰敗演出進行中），不再出題、不再結算 */
  const battleEndedRef = useRef<boolean>(false);
  const resetBattleRefs = useCallback(() => {
    battleEndedRef.current = false; turnLockRef.current = false;
    triggeredHpThresholdsRef.current = new Set();
    answerRemainingRef.current = null; setDamagePopup(null);
    streakRef.current = 0; setCurrentStreak(0); maxStreakRef.current = 0;
    correctCountRef.current = 0; wrongCountRef.current = 0;
    questionWrongThisTurnRef.current = false;
    sessionMistakesRef.current = [];
    setBattleSummary(null);
    const party = loadPartyState();
    const activeSlots = (party.presets[party.activePreset] ?? party.presets[0]).slots;
    const initSlots = initBattleSkillSlots(activeSlots, loadPartyState().breakthroughByChar);
    const cleanBuffs = emptyBattleBuffs();
    skillSlotsRef.current = initSlots;
    skillBuffsRef.current = cleanBuffs;
    setSkillSlots(initSlots);
    setSkillBuffs(cleanBuffs);
    setSkillToast(null);
    setSkillCastVfx(null);
    if (skillToastTimerRef.current != null) {
      window.clearTimeout(skillToastTimerRef.current);
      skillToastTimerRef.current = null;
    }
    if (skillVfxTimerRef.current != null) {
      window.clearTimeout(skillVfxTimerRef.current);
      skillVfxTimerRef.current = null;
    }
    usedL1QuestionsRef.current = new Set();
    level1StateRef.current = null;
    setLevel1State(null);
  }, []);
  const settleStamina = useCallback((outcome: 'victory' | 'defeat' | 'exit') => {
    const shouldRefund = staminaGuardRef.current.settle(outcome);
    if (outcome !== 'defeat') clearStaminaRefundable();
    return shouldRefund;
  }, []);
  /** 嘗試取得本回合的結算權；成功時同時停止倒數計時器 */
  const acquireTurnLock = useCallback(() => {
    if (turnLockRef.current || battleEndedRef.current) return false;
    turnLockRef.current = true;
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    return true;
  }, []);
  /** 取出這一擊越過、而本場尚未說過的門檻台詞（由高至低；一擊越過多個門檻時逐一說出，每個只說一次） */
  const collectThresholdSpeeches = useCallback((level: LevelConfig, newEnemyHp: number): string[] => {
    const pct = newEnemyHp / BOSS_MAX_HP;
    const speeches: string[] = [];
    for (const t of BOSS_HP_SPEECH_THRESHOLDS) {
      if (pct <= t / 100 && !triggeredHpThresholdsRef.current.has(t)) {
        triggeredHpThresholdsRef.current.add(t);
        const msg = level.hpThresholds?.[t];
        if (msg) speeches.push(msg);
      }
    }
    return speeches;
  }, []);
  /** 演出中（載入動畫、Boss 台詞、Boss 受擊）：暫停 idle 飛劍，見 src/lib/cinematic.ts */
  const isCinematicActive = deriveCinematicActive({
    isBooting,
    isQuestionsFetching,
    isBattleIntro: gameState.status === GameStatus.PLAYING && isBattleIntroStage(introStage),
    isBossSpeaking: bossSpeechMsg !== null,
    isBossHitReaction: gameState.status === GameStatus.PLAYING && enemyAnimState === 'hurt',
  });
  useCinematicAttribute(isCinematicActive);
  // Boss 說話期間（開場、門檻、勝利台詞）通關計時暫停，與回合倒數相同
  const battleRecorder = useBattleRecorder({ status: gameState.status, isPaused: gameState.isPaused, isTurnActive: gameState.isTurnActive, isAutoPlaying, isBossSpeaking: bossSpeechMsg !== null }, handleVictoryClear);
  const currentQuestion = useMemo(() => battleQuestions[gameState.currentQuestionIndex] || null, [battleQuestions, gameState.currentQuestionIndex]);
  const timeScale = useMemo(() => isAutoPlaying ? 1.0 / speedMultiplier : 1.0, [isAutoPlaying, speedMultiplier]);

  useEffect(() => {
    const root = document.getElementById('root');
    if (root) {
      if (theme === 'dark') root.classList.add('dark-mode');
      else root.classList.remove('dark-mode');
    }
  }, [theme]);

  const clearVisualEffects = useCallback(() => {
    setIsScreenShaking(false); setIsScreenFlash(false); setIsBossSlashActive(false);
    setIsPlayerSlashActive(false); setIsPlayerHurt(false); setIsInputErrorDimmed(false);
    setIsConverging(false); setIsSlotsFalling(false); setEnemyAnimState('idle');
    setBossSpeechMsg(null); setIsSpeechDimmed(false); setLastImpactIndex(null);
    setIsFatalDefeat(false); setIsInkActive(false);
  }, []);

  const resetToStart = useCallback(() => {
    // 驀然回首／還於舊都／孰能無惑：中途離開或離開結算畫面 — 不返還體力
    settleStamina('exit');
    setStaminaRefunded(false);
    setIsInkActive(false);
    setIsPlayerHurt(false);

    setTimeout(() => {
      gameInstanceIdRef.current++;
      if (timerRef.current) clearInterval(timerRef.current);
      resetBattleRefs();

      clearVisualEffects();
      setIntroStage('none');
      setIsDemoMode(false);
      setIsAutoPlaying(false);
      setSpeedMultiplier(1);
      setShowInputPadUI(false);
      setShowSlotsUI(false);
      setSkillPanelShown(false);
      setShuffledOptions([]);
      setCurrentLevel(null);
      setLevelQuestions([]);
      battleQuestionsRef.current = [];
      setBattleQuestions([]);
      setHomePause(false);

      setGameState(p => ({
        ...p,
        playerHp: 0,
        enemyHp: BOSS_MAX_HP,
        currentQuestionIndex: 0,
        timer: TURN_TIME,
        isTurnActive: false,
        status: GameStatus.MENU,
        userInput: [],
        usedIndices: new Set(),
        isPaused: false
      }));
    }, 200);
  }, [clearVisualEffects, resetBattleRefs, settleStamina]);

  const triggerBossSpeechAction = useCallback(async (msg: string, id: number) => {
    if (gameInstanceIdRef.current !== id) return;
    setBossSpeechMsg(msg);
    const scale = timeScale;
    setBgDimDuration(Math.floor(400 * scale));
    setIsSpeechDimmed(true);
    await new Promise(r => setTimeout(r, 2000 * scale * 0.8));
    if (gameInstanceIdRef.current !== id) return;
    setIsSpeechDimmed(false);
    await new Promise(r => setTimeout(r, 2000 * scale * 0.2));
    if (gameInstanceIdRef.current !== id) return;
    setBossSpeechMsg(null);
    await new Promise(r => setTimeout(r, 100));
  }, [timeScale]);

  const handleOptionClickAction = useCallback((char: string, idx: number) => {
    // 記錄點選當刻的精確剩餘秒數（最後一次點選即為完成作答的時刻）；暫停時計時器不走，不更新
    const gs = gameStateRef.current;
    if (gs.isTurnActive && !gs.isPaused) {
      const elapsed = Math.min(Math.max((performance.now() - lastTickAtRef.current) / (1000 * timeScale), 0), 1);
      answerRemainingRef.current = Math.min(Math.max(gs.timer - elapsed, 0), TURN_TIME);
    }
    const targetSlot = gs.userInput.findIndex(s => !s.char);
    if (targetSlot === -1 || gs.usedIndices.has(idx)) return;
    setGameState(p => {
      const n = p.userInput.findIndex(s => !s.char);
      if (n === -1 || p.usedIndices.has(idx)) return p;
      const nInput = [...p.userInput];
      nInput[n] = { char, originIndex: idx };
      return { ...p, userInput: nInput, usedIndices: new Set(p.usedIndices).add(idx) };
    });
    setLastImpactIndex(targetSlot);
    window.setTimeout(() => setLastImpactIndex(prev => (prev === targetSlot ? null : prev)), 400 * timeScale);
  }, [timeScale]);

  const startLevelSequence = useCallback(async (index: number, id: number, isRetry: boolean = false) => {
    if (gameInstanceIdRef.current !== id || battleEndedRef.current) return;
    const target = battleQuestionsRef.current[index];
    if (!target || !target.answers || target.answers.length === 0) return;

    clearVisualEffects();
    if (!isRetry) { setShowInputPadUI(false); setShowSlotsUI(false); }
    await new Promise(r => setTimeout(r, (isRetry ? 50 : 100) * timeScale));
    if (gameInstanceIdRef.current !== id) return;

    // 格數 = 預填格 + 最長的可接受答案字數（較短的答案在輸入完成時即判定正確）
    const maxLen = editableCellCount(target.answers);
    const prefillSlots = (target.prefill ?? []).map(c => ({ char: c, originIndex: null, locked: true }));

    setIsInputPadExiting(false);
    answerRemainingRef.current = null;
    setGameState(prev => ({
      ...prev, timer: TURN_TIME, isTurnActive: false,
      userInput: [...prefillSlots, ...Array(maxLen).fill(null).map(() => ({ char: "", originIndex: null }))],
      usedIndices: new Set()
    }));

    if (target.options && target.options.length > 0) {
      setShuffledOptions(target.options);
    } else {
      const { buildFallbackBoard } = await loadQuestionBankModule();
      if (gameInstanceIdRef.current !== id) return;
      setShuffledOptions(buildFallbackBoard(target));
    }

    setSkillPanelShown(true);
    setShowInputPadUI(true);
    await new Promise(r => setTimeout(r, (isRetry ? 50 : 250) * timeScale));
    if (gameInstanceIdRef.current !== id) return;

    if (battleEndedRef.current) return;
    setSuppressExitAnim(isRetry);
    setShowSlotsUI(true);
    turnLockRef.current = false; // 新回合開始，重新接受結算
    answerRemainingRef.current = null;
    setGameState(p => ({ ...p, isTurnActive: true }));
  }, [timeScale, clearVisualEffects]);

  const fetchQuestionsForLevel = useCallback(async (level: LevelConfig, delayMs = 0) => {
    setIsQuestionsFetching(true);
    try {
      // 入陣小視窗須立刻可按「深入不毛」：預設不再假裝感應延遲（delayMs 可覆寫）
      const [qbMod] = await Promise.all([
        loadQuestionBankModule(),
        delayMs > 0 ? new Promise(r => setTimeout(r, delayMs)) : Promise.resolve(),
      ]);

      const enrichedLevel = qbMod.enrichLevelWithSpeeches(level);
      setCurrentLevel(prev => (prev && prev.id === level.id ? enrichedLevel : prev));
      setLevelQuestions(qbMod.buildQuestionsForLevel(enrichedLevel));
    } catch (e) {
      console.error("題庫讀取失敗:", e);
      alert("題庫讀取失敗，請檢查題庫文件格式");
    } finally {
      setIsQuestionsFetching(false);
    }
  }, []);

  const startGame = useCallback(async (testMode: boolean = false, waitBeforeIntro?: Promise<void>) => {
    if (!currentLevel || levelQuestions.length === 0 || isQuestionsFetching) return;

    const instanceId = ++gameInstanceIdRef.current;
    setVictoryExpGained(0);
    setVictoryJiyuanGained(0);
    setVictoryIsFirstClear(false);
    battleRecorder.begin(currentLevel.id, !testMode);
    audioManagerRef.current?.resetBattleMusic();
    try {
      setIsDemoMode(testMode); setIsAutoPlaying(false); setSpeedMultiplier(1);
      resetBattleRefs();
      // 每場戰鬥（含再戰）重新洗牌；同一場內依次出題，不重複
      const order = newBattleOrder(levelQuestions);
      battleQuestionsRef.current = order;
      setBattleQuestions(order);
      let firstQuestionIdx = 0;
      if (currentLevel.id === 1) {
        const initL1 = createLevel1PhaseState(1);
        level1StateRef.current = initL1;
        setLevel1State(initL1);
        firstQuestionIdx = pickQuestionIndexForPhase(order, 1, new Set(), 0);
        usedL1QuestionsRef.current = new Set([firstQuestionIdx]);
      }
      setGameState(prev => ({
        ...prev, status: GameStatus.PLAYING, isTurnActive: false, enemyHp: BOSS_MAX_HP, maxEnemyHp: BOSS_MAX_HP,
        playerHp: 0, maxPlayerHp: MAX_HP, currentQuestionIndex: firstQuestionIdx
      }));
      if (waitBeforeIntro) {
        // 入陣轉場：主頁滑出、交接完成後，才開始原有開場動畫
        setIntroStage('none');
        await waitBeforeIntro;
        if (gameInstanceIdRef.current !== instanceId) return;
      }
      setIntroStage('starting');
      await new Promise(r => setTimeout(r, 50));
      if (gameInstanceIdRef.current !== instanceId) return;
      const introSequence = [
        { stage: 'gold_line', delay: ANIMATION_CONFIG.INTRO.GOLD_LINE },
        { stage: 'bg', delay: ANIMATION_CONFIG.INTRO.BG_FADE },
        { stage: 'enemy', delay: ANIMATION_CONFIG.INTRO.BOSS_SPRITE },
        { stage: 'boss_name_show', delay: ANIMATION_CONFIG.INTRO.BOSS_NAME },
        { stage: 'enemy_hp', delay: ANIMATION_CONFIG.INTRO.ENEMY_HP },
        { stage: 'player_hp', delay: ANIMATION_CONFIG.INTRO.PLAYER_HP },
        { stage: 'input_pad', delay: ANIMATION_CONFIG.INTRO.INPUT_PAD },
        { stage: 'ready', delay: ANIMATION_CONFIG.INTRO.READY_START }
      ];
      let lastTime = 0;
      for (const step of introSequence) {
        await new Promise(r => setTimeout(r, step.delay - lastTime));
        if (gameInstanceIdRef.current !== instanceId) return;
        setIntroStage(step.stage);
        if (step.stage === 'player_hp') { setGameState(p => ({ ...p, playerHp: MAX_HP })); }
        lastTime = step.delay;
      }
      await new Promise(r => setTimeout(r, 400));
      if (gameInstanceIdRef.current !== instanceId) return;
      await triggerBossSpeechAction(currentLevel.startSpeech || "", instanceId);
      setIntroStage('playing');
      battleRecorder.startClock();
      await startLevelSequence(0, instanceId);
    } catch (e) {
      console.error('startGame failed:', e);
    }
  }, [currentLevel, levelQuestions, isQuestionsFetching, triggerBossSpeechAction, startLevelSequence, battleRecorder, resetBattleRefs]);

  /** 勝利演出：門檻／勝利台詞 → 結算寫入 EXP（guest／Firebase）→ VICTORY 畫面 */
  const runVictorySequence = useCallback(async (id: number, preSpeeches: string[] = []) => {
    if (!currentLevel) return;
    for (const msg of preSpeeches) {
      await triggerBossSpeechAction(msg, id);
      if (gameInstanceIdRef.current !== id) return;
    }
    await triggerBossSpeechAction(currentLevel.victorySpeech || "", id);
    if (gameInstanceIdRef.current !== id) return;
    settleStamina('victory');
    setStaminaRefunded(false);
    // 結算當刻入帳：先 takeVictoryClear，再 recordLevelClear（與 useBattleRecorder 備援互斥，只寫一次）
    const clear = battleRecorder.takeVictoryClear();
    let gained = 0;
    let jiyuanGained = 0;
    let isFirstClear = false;
    let clearScore: number | null = null;
    let isNewBest = false;
    if (clear) {
      try {
        const outcome = await recordLevelClear(clear);
        if (outcome?.recorded) {
          gained = outcome.expGained;
          jiyuanGained = outcome.jiyuanGained;
          isFirstClear = outcome.previous === null;
          clearScore = outcome.clearScore;
          isNewBest = outcome.improved;
        }
      } catch (e) {
        console.error('通關紀錄寫入失敗', e);
      }
    }
    if (gameInstanceIdRef.current !== id) return;
    setBattleSummary({
      timeMs: clear ? clear.timeMs : null,
      clearScore,
      isNewBest,
      correctCount: correctCountRef.current,
      wrongCount: wrongCountRef.current,
      maxStreak: maxStreakRef.current,
      mistakes: sessionMistakesRef.current,
      preBattleReviewed: preBattleReviewedRef.current,
    });
    setVictoryExpGained(gained);
    setVictoryJiyuanGained(jiyuanGained);
    setVictoryIsFirstClear(isFirstClear);
    setGameState(p => ({ ...p, status: GameStatus.VICTORY, isTurnActive: false }));
  }, [currentLevel, triggerBossSpeechAction, settleStamina, battleRecorder]);

  /** 戰敗演出：沿用原有戰敗流程（戰敗台詞 → 墨染 → GAME_OVER 畫面） */
  const runDefeatSequence = useCallback(async (id: number) => {
    if (!currentLevel) return;
    setIsFatalDefeat(true); setBossSpeechMsg(currentLevel.defeatSpeech || ""); setIsSpeechDimmed(true);
    await new Promise(r => setTimeout(r, 800));
    if (gameInstanceIdRef.current !== id) return;
    setIsInkActive(true);
    await new Promise(r => setTimeout(r, 1750));
    if (gameInstanceIdRef.current !== id) return;
    let refunded = false;
    if (settleStamina('defeat')) {
      try {
        const r = await refundUserStamina();
        refunded = r.ok === true;
      } catch (e) {
        console.error('體力返還失敗', e);
      }
    }
    if (gameInstanceIdRef.current !== id) return;
    setBattleSummary({
      timeMs: null,
      clearScore: null,
      isNewBest: false,
      correctCount: correctCountRef.current,
      wrongCount: wrongCountRef.current,
      maxStreak: maxStreakRef.current,
      mistakes: sessionMistakesRef.current,
      preBattleReviewed: preBattleReviewedRef.current,
    });
    setStaminaRefunded(refunded);
    setGameState(x => ({ ...x, status: GameStatus.GAME_OVER, isTurnActive: false }));
  }, [currentLevel, settleStamina]);

  const onCorrectAnswer = useCallback(async () => {
    if (!currentLevel) return;
    if (!acquireTurnLock()) return;
    const id = gameInstanceIdRef.current;
    // 速度傷害：以完成作答當刻的剩餘秒數計算（不受其後動畫延遲影響）
    const remainingSeconds = answerRemainingRef.current ?? gameStateRef.current.timer;
    answerRemainingRef.current = null;
    const { damage: rawDamage, multiplier: speedMult } = computeDamageDetail({ baseDamage: CORRECT_ANSWER_DAMAGE, remainingSeconds, totalSeconds: TURN_TIME });
    const damage = applySkillDamageBoost(rawDamage, skillBuffsRef.current);
    battleRecorder.noteCorrectAnswer(); // 答對計數（經驗改為通關 +100）
    correctCountRef.current += 1;
    streakRef.current += 1;
    setCurrentStreak(streakRef.current);
    if (streakRef.current > maxStreakRef.current) maxStreakRef.current = streakRef.current;
    const activeStreak = streakRef.current;
    const answeredQ = battleQuestionsRef.current[gameStateRef.current.currentQuestionIndex];
    if (answeredQ && !questionWrongThisTurnRef.current) {
      markMasteredInNotebook(currentLevel.id, answeredQ.question);
    }
    questionWrongThisTurnRef.current = false;
    try {
      setGameState(p => ({ ...p, isTurnActive: false }));
      setIsConverging(true); setIsInputPadExiting(true);
      await new Promise(r => setTimeout(r, 400 * timeScale));
      if (gameInstanceIdRef.current !== id) return;
      setGameState(p => ({ ...p, userInput: p.userInput.map(s => ({ ...s, char: "" })) }));
      await new Promise(r => setTimeout(r, 200 * timeScale));
      if (gameInstanceIdRef.current !== id) return;
      setIsConverging(false); setEnemyAnimState('hurt'); setIsScreenShaking(true); setIsPlayerSlashActive(true);
      const popupId = ++damagePopupIdRef.current;
      setDamagePopup({ id: popupId, damage, multiplier: speedMult, streak: activeStreak });
      setTimeout(() => setDamagePopup(p => (p && p.id === popupId ? null : p)), 1400 * timeScale);
      let newHp = Math.max(0, gameStateRef.current.enemyHp - damage);
      let isBossDefeated = newHp <= 0;
      let phaseAnnouncement: string | null = null;
      let nextPhaseForQuestion: 1 | 2 | 3 | null = null;

      if (currentLevel.id === 1 && level1StateRef.current) {
        const l1Res = applyDamageToLevel1State(level1StateRef.current, damage);
        level1StateRef.current = l1Res.nextState;
        setLevel1State(l1Res.nextState);
        newHp = l1Res.hudEnemyHp;
        isBossDefeated = l1Res.allDefeated;
        phaseAnnouncement = l1Res.announcement;
        nextPhaseForQuestion = l1Res.nextState.phase;
      }

      if (isBossDefeated) {
        battleEndedRef.current = true; // 立即封鎖計時器／其他結算
        battleRecorder.markVictoryDecided(); // 勝負已定：停止通關計時
      }
      setGameState(p => ({ ...p, enemyHp: newHp }));
      const thresholdSpeeches = currentLevel.id === 1 ? [] : collectThresholdSpeeches(currentLevel, newHp);
      const questionIndex = gameStateRef.current.currentQuestionIndex;
      const questionsExhausted =
        currentLevel.id === 1
          ? usedL1QuestionsRef.current.size >= battleQuestionsRef.current.length
          : isQuestionsExhausted(battleQuestionsRef.current, questionIndex);
      // 收起題目與格子，並保留原有的命中演出時間
      setTimeout(() => { setShowSlotsUI(false); }, 200 * timeScale);
      await new Promise(r => setTimeout(r, 1000 * timeScale));
      if (gameInstanceIdRef.current !== id) return;
      clearVisualEffects();

      // Boss HP 歸零即勝（即使仍有題目）；0% 等門檻台詞先說，再接勝利台詞
      if (isBossDefeated) {
        await runVictorySequence(id, thresholdSpeeches);
        return;
      }

      if (phaseAnnouncement) {
        await triggerBossSpeechAction(phaseAnnouncement, id);
        if (gameInstanceIdRef.current !== id) return;
      }

      for (const msg of thresholdSpeeches) {
        await triggerBossSpeechAction(msg, id);
        if (gameInstanceIdRef.current !== id) return;
      }

      // 題目用盡而 Boss 仍未倒下：依 QUESTIONS_EXHAUSTED_POLICY（老師決定為戰敗）
      if (questionsExhausted && QUESTIONS_EXHAUSTED_POLICY !== 'loop') {
        battleEndedRef.current = true;
        if (QUESTIONS_EXHAUSTED_POLICY === 'victory') {
          battleRecorder.markVictoryDecided();
          await runVictorySequence(id);
        } else {
          await runDefeatSequence(id);
        }
        return;
      }
      let nextIndex = questionsExhausted ? 0 : questionIndex + 1; // 'loop'：由第一題重新開始
      if (currentLevel.id === 1 && nextPhaseForQuestion) {
        if (questionsExhausted) usedL1QuestionsRef.current = new Set();
        nextIndex = pickQuestionIndexForPhase(
          battleQuestionsRef.current,
          nextPhaseForQuestion,
          usedL1QuestionsRef.current,
          nextIndex,
        );
        usedL1QuestionsRef.current.add(nextIndex);
      }
      const ticked = tickBattleSkillsAfterTurn(skillSlotsRef.current, skillBuffsRef.current);
      skillSlotsRef.current = ticked.slots;
      skillBuffsRef.current = ticked.buffs;
      setSkillSlots(ticked.slots);
      setSkillBuffs(ticked.buffs);
      setGameState(p => ({ ...p, currentQuestionIndex: nextIndex }));
      startLevelSequence(nextIndex, id);
    } catch (e) {
      console.error('onCorrectAnswer failed:', e);
    }
  }, [currentLevel, timeScale, acquireTurnLock, collectThresholdSpeeches, runVictorySequence, runDefeatSequence, startLevelSequence, triggerBossSpeechAction, clearVisualEffects, battleRecorder]);

  /**
   * Boss 反擊（答錯或超時）：玩家損失 WRONG_ANSWER_DAMAGE HP；HP 歸零才戰敗，否則重答同一題。
   * damageOverride 只供測試模式的「直接戰敗」按鈕使用。
   */
  const triggerEnemyAttack = useCallback(async (isTimeout = false, damageOverride?: number) => {
    if (!currentLevel) return;
    if (!acquireTurnLock()) return;
    const id = gameInstanceIdRef.current;
    if (damageOverride == null) {
      streakRef.current = 0;
      setCurrentStreak(0);
      wrongCountRef.current += 1;
      questionWrongThisTurnRef.current = true;
      const missedQ = battleQuestionsRef.current[gameStateRef.current.currentQuestionIndex];
      if (missedQ) {
        sessionMistakesRef.current = upsertBattleMistake(sessionMistakesRef.current, currentLevel.id, missedQ, isTimeout);
        recordMistakeInNotebook(currentLevel.id, missedQ);
      }
    }
    try {
      setGameState(p => ({ ...p, isTurnActive: false }));
      setIsInputErrorDimmed(true); setSuppressExitAnim(false);
      await new Promise(r => setTimeout(r, 500 * timeScale));
      if (gameInstanceIdRef.current !== id) return;
      const attackStyle = getBossAttackStyle(currentLevel);
      const hasEnragedBoss = Boolean(
        currentLevel.id === 1 && level1StateRef.current?.bosses.some((b) => b.hp > 0 && b.enraged),
      );
      const rawAfterHit = playerHpAfterBossHit(gameStateRef.current.playerHp, damageOverride ?? WRONG_ANSWER_DAMAGE);
      const newPlayerHp =
        hasEnragedBoss && damageOverride == null
          ? Math.max(0, rawAfterHit - Math.round(WRONG_ANSWER_DAMAGE * (ENRAGE_DAMAGE_MULTIPLIER - 1)))
          : rawAfterHit;
      if (newPlayerHp <= 0) battleEndedRef.current = true;
      setEnemyAnimState('attack');
      if (isWeaponAttackStyle(attackStyle)) {
        // 分層武器攻擊（飛劍／飛劍穿梭 X 斬）：一段命中；扣血與命中特效同步（時間點與 BattleArea 的動畫共用 types.ts 的時間表）
        const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        if (attackStyle === 'xSlash') {
          // X 斬：第一刀劈完 → 震屏＋紅閃（只有演出，不扣血）；第二刀（impact）照原流程扣血，並再震一次
          await new Promise(r => setTimeout(r, X_SLASH_TIMING.impact1 * timeScale));
          if (gameInstanceIdRef.current !== id) return;
          setIsScreenFlash(true); setTimeout(() => setIsScreenFlash(false), 150 * timeScale);
          if (!reduceMotion) { setIsScreenShaking(true); setTimeout(() => setIsScreenShaking(false), 320 * timeScale); } // 震完收掉，第二刀才能再觸發
          await new Promise(r => setTimeout(r, (X_SLASH_TIMING.impact - X_SLASH_TIMING.impact1) * timeScale));
        } else {
          await new Promise(r => setTimeout(r, weaponAttackTiming(attackStyle).impact * timeScale));
        }
        if (gameInstanceIdRef.current !== id) return;
        setIsBossSlashActive(true); setIsScreenFlash(true); setIsPlayerHurt(true);
        if (!reduceMotion) setIsScreenShaking(true);
        setGameState(p => ({ ...p, playerHp: newPlayerHp }));
        setTimeout(() => setIsScreenFlash(false), 150 * timeScale);
        await new Promise(r => setTimeout(r, 300 * timeScale));
        if (gameInstanceIdRef.current !== id) return;
        setIsSlotsFalling(true);
        await new Promise(r => setTimeout(r, 300 * timeScale));
        if (gameInstanceIdRef.current !== id) return;
        setShowSlotsUI(false);
      } else {
        await new Promise(r => setTimeout(r, 640 * timeScale));
        if (gameInstanceIdRef.current !== id) return;
        setIsBossSlashActive(true); setIsScreenShaking(true); setIsScreenFlash(true); setIsPlayerHurt(true);
        setTimeout(() => setIsScreenFlash(false), 150 * timeScale);
        if (attackStyle !== 'chariotCharge') {
          await new Promise(r => setTimeout(r, 640 * timeScale));
          if (gameInstanceIdRef.current !== id) return;
          setIsScreenShaking(false); setTimeout(() => setIsScreenShaking(true), 10);
          setIsScreenFlash(true); setTimeout(() => setIsScreenFlash(false), 150 * timeScale);
        }
        setIsSlotsFalling(true);
        await new Promise(r => setTimeout(r, 300 * timeScale));
        if (gameInstanceIdRef.current !== id) return;
        setShowSlotsUI(false);
        setGameState(p => ({ ...p, playerHp: newPlayerHp }));
      }
      await new Promise(r => setTimeout(r, 1000 * timeScale));
      if (gameInstanceIdRef.current !== id) return;
      if (newPlayerHp <= 0) {
        await runDefeatSequence(id);
        return;
      }
      setGameState(p => ({ ...p, userInput: p.userInput.map(s => (s.locked ? s : { ...s, char: "" })), usedIndices: new Set() }));
      await new Promise(r => setTimeout(r, 400 * timeScale));
      if (gameInstanceIdRef.current !== id) return;
      clearVisualEffects();
      startLevelSequence(gameStateRef.current.currentQuestionIndex, id, true);
    } catch (e) {
      console.error('triggerEnemyAttack failed:', e);
    }
  }, [currentLevel, timeScale, acquireTurnLock, runDefeatSequence, startLevelSequence, clearVisualEffects]);

  useEffect(() => {
    if (gameState.status === GameStatus.PLAYING && gameState.isTurnActive && isAutoPlaying && !gameState.isPaused && !bossSpeechMsg && currentQuestion) {
      const autoPlayTimeout = window.setTimeout(() => {
        const nextSlotIndex = gameState.userInput.findIndex(s => !s.char);
        if (nextSlotIndex !== -1 && currentQuestion.answers.length > 0) {
          // 預設以第一個答案為自動填入目標（扣除前面的預填格）
          const editableIndex = gameState.userInput.slice(0, nextSlotIndex).filter(s => !s.locked).length;
          const targetChar = Array.from(currentQuestion.answers[0])[editableIndex];
          if (targetChar) {
            // 在選項中尋找尚未被使用的目標字元
            const optionIndex = shuffledOptions.findIndex((char, idx) => char === targetChar && !gameState.usedIndices.has(idx));
            if (optionIndex !== -1) {
              handleOptionClickAction(targetChar, optionIndex);
            }
          }
        }
      }, 500 * timeScale); // 根據速度倍率調整自動填入的間隔
      return () => clearTimeout(autoPlayTimeout);
    }
  }, [gameState.status, gameState.isTurnActive, isAutoPlaying, gameState.isPaused, bossSpeechMsg, currentQuestion, gameState.userInput, gameState.usedIndices, shuffledOptions, handleOptionClickAction, timeScale]);

  useEffect(() => {
    if (gameState.status === GameStatus.PLAYING && gameState.isTurnActive && !gameState.isPaused && !bossSpeechMsg) {
      lastTickAtRef.current = performance.now();
      let pulseTimeout: number | null = null;
      timerRef.current = window.setInterval(() => {
        lastTickAtRef.current = performance.now();
        const nextTime = gameStateRef.current.timer <= 1 ? 0 : gameStateRef.current.timer - 1;
        setGameState(p => ({ ...p, timer: p.timer <= 1 ? 0 : p.timer - 1 }));
        if (nextTime <= 10 && nextTime > 0) {
          setIsTimerPulse(true);
          if (pulseTimeout != null) window.clearTimeout(pulseTimeout);
          pulseTimeout = window.setTimeout(() => setIsTimerPulse(false), 500 * timeScale);
        }
      }, 1000 * timeScale);
      return () => {
        if (timerRef.current != null) clearInterval(timerRef.current);
        if (pulseTimeout != null) window.clearTimeout(pulseTimeout);
      };
    }
    return () => { if (timerRef.current != null) clearInterval(timerRef.current); };
  }, [gameState.status, gameState.isTurnActive, gameState.isPaused, bossSpeechMsg, timeScale]);

  useEffect(() => { if (gameState.timer === 0 && gameState.isTurnActive) triggerEnemyAttack(true); }, [gameState.timer, gameState.isTurnActive, triggerEnemyAttack]);

  useEffect(() => {
    if (!gameState.isTurnActive || gameState.isPaused || bossSpeechMsg || !currentQuestion) return;

    // 判定見 src/utils/answerMatch.ts：預填格不參與；與任一可接受答案完全相同即正確；
    // 可輸入格全部填滿仍不相符才判錯（較短的答案無須填滿所有格子）
    const result = evaluateInput(gameState.userInput, currentQuestion.answers);
    if (result === 'correct') {
      onCorrectAnswer();
    } else if (result === 'wrong') {
      triggerEnemyAttack(false);
    }
  }, [gameState.userInput, gameState.isTurnActive, gameState.isPaused, currentQuestion, onCorrectAnswer, triggerEnemyAttack, bossSpeechMsg]);

  const handleCastSkill = useCallback((slotIndex: number) => {
    const gs = gameStateRef.current;
    if (!gs.isTurnActive || gs.isPaused || battleEndedRef.current) return;
    const q = battleQuestionsRef.current[gs.currentQuestionIndex];
    const toastId = ++skillToastIdRef.current;
    const res = castBattleSkill({
      slots: skillSlotsRef.current,
      slotIndex,
      buffs: skillBuffsRef.current,
      maxPlayerHp: gs.maxPlayerHp,
      options: shuffledOptions,
      answers: q?.answers ?? [],
      usedIndices: gs.usedIndices,
      toastId,
      currentStreak: streakRef.current,
    });
    if (!res.casted) return;
    skillSlotsRef.current = res.slots;
    skillBuffsRef.current = res.buffs;
    setSkillSlots(res.slots);
    setSkillBuffs(res.buffs);
    if (res.healAmount > 0 || res.timerBonusSec > 0) {
      setGameState(p => applySkillStateDelta(p, res.healAmount, res.timerBonusSec, TURN_TIME));
    }
    if (res.toast) {
      const casterSlot = res.slots[slotIndex];
      setSkillToast(res.toast);
      setSkillCastVfx({ ...res.toast, avatar: casterSlot?.avatar });
      if (skillToastTimerRef.current != null) window.clearTimeout(skillToastTimerRef.current);
      skillToastTimerRef.current = window.setTimeout(() => {
        setSkillToast(cur => (cur && cur.id === toastId ? null : cur));
      }, 2100);
      if (skillVfxTimerRef.current != null) window.clearTimeout(skillVfxTimerRef.current);
      skillVfxTimerRef.current = window.setTimeout(() => {
        setSkillCastVfx(cur => (cur && cur.id === toastId ? null : cur));
      }, 1200);
    }
  }, [shuffledOptions]);

  const handleLogin = useCallback(() => {
    if (!isAuthorized) return;
    audioManagerRef.current?.unlockAudio();
    setIsLoginExiting(true);
    setTimeout(() => {
      setIsLoggedIn(true);
    }, 450);
  }, [isAuthorized]);

  // Boss 立繪版面＋落地場景（cover 填滿戰鬥區；背景與立繪同一 transform）
  const activeMultiBossImg = level1State && level1State.bosses.length === 1 ? level1State.bosses[0].img : null;
  const battleImg = currentLevel ? (activeMultiBossImg ?? currentLevel.battleImg ?? currentLevel.bossImg) : '';
  const battleKey = battleAnchorKey(battleImg);
  const battleAnchor = BATTLE_ANCHORS[battleKey];
  const battleScene = BATTLE_SCENES[battleKey] ?? null;
  // 入陣無縫轉場：戰鬥背景／人物／呼吸沿用主頁預覽（同關、同尺寸時）
  const activeHomeBox = homeBox && currentLevel && homeBox.levelId === currentLevel.id && Math.abs(homeBox.W - appSize.w) < 1 && Math.abs(homeBox.H - appSize.h) < 1 ? homeBox : null;
  const grounded = useMemo(
    () => battleScene ? computeGroundedBattle(battleAnchor, battleScene, appSize.w, appSize.h, activeHomeBox) : null,
    [battleAnchor, battleScene, appSize.w, appSize.h, activeHomeBox]
  );
  const battleLayout = useMemo(
    () => grounded?.layout ?? computeBattleLayout(battleAnchor, appSize.w, appSize.h),
    [grounded, battleAnchor, appSize.w, appSize.h]
  );
  const battleSceneBox = grounded?.sceneBox ?? null;

  // ── 入陣無縫轉場 ──
  // 主頁出現時先在背景載入戰鬥程式碼分塊
  const battleChunksWarmRef = useRef(false);
  useEffect(() => {
    if (!(isAuthorized && isLoggedIn && gameState.status === GameStatus.MENU) || battleChunksWarmRef.current) return;
    battleChunksWarmRef.current = true;
    const id = setTimeout(() => { preloadBattleChunks(); }, 1200);
    return () => clearTimeout(id);
  }, [isAuthorized, isLoggedIn, gameState.status]);

  // 入陣：先跳出「深入不毛／驀然回首」小視窗（狀態 LOADING：讀題庫；主頁音樂照常播放），同時背景預載戰鬥資源。
  // 視窗開著時主頁預覽動畫原地暫停、陀螺儀凍結（取消後由同一位置繼續；深入不毛則由此進度接到戰鬥）
  const handleEnterLevel = useCallback((l: LevelConfig) => {
    if (enterPhase !== 'idle') return;
    setHomePause(true);
    setEnterFreeze(true);
    setEnterAssetsReady(false);
    setHomeBox(null);
    setCurrentLevel(l);
    preBattleReviewedRef.current = false;
    setGameState(p => ({ ...p, status: GameStatus.LOADING }));
    void fetchQuestionsForLevel(l, 0);
    Promise.all([preloadBattleImages(l), preloadBattleChunks()]).then(() => setEnterAssetsReady(true));
  }, [enterPhase, fetchQuestionsForLevel]);

  const handleShowCharacterDetail = useCallback((char: CharacterDetailProps['char']) => {
    setViewingCharacter(char);
    setGameState(p => ({ ...p, status: GameStatus.CHARACTER_DETAIL }));
  }, []);

  const handleBackFromDetail = useCallback(() => {
    setViewingCharacter(null);
    setGameState(p => ({ ...p, status: GameStatus.MENU }));
  }, []);

  // 驀然回首：只關閉小視窗、留在主頁（不淡出整頁）；主頁音樂未曾停，預覽動畫與陀螺儀由暫停處繼續
  const handleEnterCancel = useCallback(() => {
    if (enterPhase !== 'idle') return;
    setHomePause(false);
    setEnterFreeze(false);
    setCurrentLevel(null);
    setLevelQuestions([]);
    setGameState(p => ({ ...p, status: GameStatus.MENU }));
  }, [enterPhase]);

  // 深入不毛：先扣體力（防連點），再開始無縫入陣；狀態轉為 PLAYING 時主頁音樂淡出、戰鬥音樂同時淡入
  const handleDeepIn = useCallback(async () => {
    if (enterPhase !== 'idle' || isQuestionsFetching) return;
    const attemptId = staminaGuardRef.current.tryBegin();
    if (attemptId == null) return;
    try {
      const result = await deductUserStamina();
      if (result.ok === false) {
        staminaGuardRef.current.failed(attemptId);
        if (result.reason === 'insufficient') {
          // 關閉入陣小視窗，避免與體力不足視窗兩層 overlay 互擋
          setHomePause(false);
          setEnterFreeze(false);
          setCurrentLevel(null);
          setLevelQuestions([]);
          setGameState(p => ({ ...p, status: GameStatus.MENU }));
          setStaminaModalFullInMs(result.fullInMs ?? 6 * 60 * 1000);
        }
        return;
      }
      staminaGuardRef.current.charged(attemptId);
      setStaminaRefunded(false);
      setEnterFreeze(true);
      setEnterReduced(prefersReducedMotion());
      setEnterPhase('prep');
    } catch (e) {
      staminaGuardRef.current.failed(attemptId);
      console.error('體力扣除失敗', e);
    }
  }, [enterPhase, isQuestionsFetching]);

  // 題目＋圖片＋程式碼就緒 → 量測主頁場景 → 戰鬥頁在主頁底下掛好（背景／人物與主頁同位置），開場等交接完成才播
  useEffect(() => {
    if (enterPhase !== 'prep' || !enterAssetsReady || isQuestionsFetching || levelQuestions.length === 0 || !currentLevel) return;
    const sc = BATTLE_SCENES[battleAnchorKey(currentLevel.battleImg ?? currentLevel.bossImg)];
    setHomeBox(sc ? measureHomeScene(appRootRef.current, currentLevel.id, sc.bgW) : null);
    const exitDone = new Promise<void>(res => { exitDoneRef.current = res; });
    setEnterHold(true);
    setEnterPhase('mount');
    startGame(false, exitDone);
  }, [enterPhase, enterAssetsReady, isQuestionsFetching, levelQuestions, currentLevel, startGame]);

  // 戰鬥頁真正畫好（沒有 Suspense fallback）後，主頁才開始滑出
  useEffect(() => {
    if (enterPhase !== 'mount') return;
    let raf = 0, cancelled = false;
    const t0 = performance.now();
    const tick = () => {
      if (cancelled) return;
      const el = battleClipRef.current;
      const pending = !el || !el.querySelector('[data-boss-sprite], .global-scene-bg') || !!el.querySelector('[data-soft-fallback]');
      if (pending && performance.now() - t0 < 2000) { raf = requestAnimationFrame(tick); return; }
      raf = requestAnimationFrame(() => {
        if (cancelled) return;
        // 主頁動畫進度（呼吸、飛劍路徑／浮動）原樣接到戰鬥頁，之後同一 timeline 同速前進
        syncHeroAnimations(appRootRef.current?.querySelector('.home-hero') ?? null, battleClipRef.current);
        // 戰鬥已掛好並對齊相位；解除暫停，進入 exit：先場景淡出再 HUD 滑走
        setHomePause(false);
        setEnterPhase('exit');
      });
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelled = true; cancelAnimationFrame(raf); };
  }, [enterPhase]);

  useEffect(() => {
    if (enterPhase === 'exit') {
      // 等主頁 UI 的滑出／淡出動畫真正播完才撤下主頁（主執行緒忙時動畫會晚開始，不能只靠計時），最多多等 600ms
      let cancelled = false;
      const names = new Set(['eeUp', 'eeDown', 'eeFadeDown', 'eeFade']);
      const raf = requestAnimationFrame(() => {
        const anims = document.getAnimations().filter(an => names.has((an as Animation & { animationName?: string }).animationName ?? ''));
        const all = Promise.all(anims.map(an => an.finished.catch(() => undefined)));
        const cap = new Promise(r => setTimeout(r, enterExitTotalMs(enterReduced) + 600));
        Promise.race([all, cap]).then(() => { if (!cancelled) setEnterPhase('done'); });
      });
      return () => { cancelled = true; cancelAnimationFrame(raf); };
    }
    if (enterPhase === 'done') {
      exitDoneRef.current?.(); exitDoneRef.current = null;
      const id = setTimeout(() => { setEnterPhase('idle'); setEnterFreeze(false); }, 50);
      return () => clearTimeout(id);
    }
  }, [enterPhase, enterReduced]);

  useEffect(() => {
    if (!enterHold) return;
    if (gameState.status !== GameStatus.PLAYING || !['none', 'starting', 'gold_line', 'bg'].includes(introStage)) setEnterHold(false);
  }, [enterHold, gameState.status, introStage]);

  const enterMenuHeld = enterPhase === 'prep' || enterPhase === 'mount' || enterPhase === 'exit' || gameState.status === GameStatus.LOADING;
  const showMenuScreen = isAuthorized && (isLoggedIn || isLoginExiting) && (gameState.status === GameStatus.MENU || gameState.status === GameStatus.CHARACTER_DETAIL || enterMenuHeld);

  // 底層畫框顏色：顯示不透明深色全屏畫面時，底層改用相同深色，
  // 避免淺色主題的米色底 (--app-bg) 在圓角抗鋸齒邊緣透出
  const frameBg =
    isBooting ? '#0a0a0a' :
    (!isLoggedIn && !isLoginExiting) ? '#0f0f0f' :
    (isLoggedIn && gameState.status === GameStatus.GAME_OVER) ? '#1a0000' :
    // 戰鬥中改深色墊：speech／attack dim 的 filter 若貼 --app-bg 宣紙色，右緣會抗鋸齒出 ≈1px 亮縫
    (isLoggedIn && (gameState.status === GameStatus.PLAYING || enterHold)) ? '#0a0a0a' :
    'var(--app-bg)';

  return (
    <div ref={appRootRef} className={`w-full h-full relative transition-all duration-300 ${isPlayerHurt ? 'bg-red-950/20' : ''} ${isScreenShaking ? 'shake-active' : ''}`} style={{ backgroundColor: frameBg }}>
      <AudioManager
        ref={audioManagerRef}
        status={gameState.status}
        bgmEnabled={bgmEnabled && isAppVisible}
        bgmVolume={bgmVolume}
        isBooting={isBooting}
        isLoggedIn={isLoggedIn}
        isPaused={gameState.isPaused}
      />

      {isBooting && <BootLoadingMask assets={preloadAssets} onComplete={() => setIsBooting(false)} />}

      {!isLoggedIn && (
        <LoginGate onLogin={handleLogin} isExiting={isLoginExiting} authState={authState} />
      )}

      {isAuthorized && !isGuest && isLoggedIn && surnameState?.ready && (surnameEditorOpen || surnameState.source === 'pending') && (
        <Suspense fallback={<SoftFallback />}>
          <SurnamePicker
            key={`${surnameEditorOpen ? 'settings' : 'first'}-${surnameState.options.join('')}-${surnameState.manual}`}
            state={surnameState}
            mode={surnameEditorOpen ? 'settings' : 'first'}
            onClose={() => setSurnameEditorOpen(false)}
          />
        </Suspense>
      )}

      <InkSplash active={isInkActive} />
      <div className={`absolute inset-0 z-[8000] pointer-events-none transition-opacity duration-150 ${isScreenFlash ? 'opacity-50 bg-red-600' : 'opacity-0'}`} />

      {/* 戰鬥頁容器（入陣轉場時用來確認已畫好；不建立堆疊環境） */}
      <div ref={battleClipRef} className="battle-clip absolute inset-0 overflow-hidden" style={{ backgroundColor: (gameState.status === GameStatus.PLAYING || enterHold) ? '#0a0a0a' : undefined }}>
      {/* 無落地場景資料時，沿用舊式獨立背景；有 BATTLE_SCENES 時改由 BattleArea 與立繪共用容器 */}
      {!battleScene && (
        <div className={`global-scene-bg battle-scene-layer absolute top-0 left-0 w-full h-[62%] z-[0] ${((enemyAnimState === 'attack' && currentLevel?.id !== 6) || isInputErrorDimmed || isSpeechDimmed) ? 'bg-attack-dim' : ''}`}
          style={{ backgroundImage: currentLevel ? `url("${currentLevel.bgImg}")` : 'none', backgroundSize: 'cover', backgroundRepeat: 'no-repeat', backgroundPosition: 'center 40%', backgroundColor: '#0a0a0a', opacity: gameState.status === GameStatus.PLAYING && (introStage !== 'none' || enterHold) ? 1 : 0, transition: 'opacity 0.7s, filter var(--bg-dim-duration, 400ms)', '--bg-dim-duration': `${bgDimDuration}ms` } as React.CSSProperties} />
      )}

      <div className={`gold-divider ${gameState.status === GameStatus.PLAYING && introStage !== 'none' ? 'active' : ''}`} style={{ bottom: "40%" }} />

      {isLoggedIn && gameState.status === GameStatus.PLAYING && (
        <Suspense fallback={<SoftFallback />}>
        <>
          <BattleArea levelId={currentLevel?.id || 0} enemyAnim={enemyAnimState} isBossSlashActive={isBossSlashActive} isPlayerSlashActive={isPlayerSlashActive} introStage={introStage} bossName={level1State ? level1State.bosses.map(b => b.name).join('・') : (currentLevel?.bossName || "")} bossImg={level1State?.bosses[0]?.img ?? battleImg} bgImg={currentLevel?.bgImg} speedMultiplier={speedMultiplier} attackStyle={getBossAttackStyle(currentLevel)} weaponLayers={currentLevel?.weaponLayers} layout={battleLayout} scene={battleScene} sceneBox={battleSceneBox} bgDimmed={((enemyAnimState === 'attack' && currentLevel?.id !== 6) || isInputErrorDimmed || isSpeechDimmed)} bgDimDuration={bgDimDuration} holdScene={enterHold} inheritBreathOrigin={activeHomeBox?.breatheOrigin ?? null} multiBoss={level1State} />
          <DamageMultiplierPopup popup={damagePopup} timeScale={timeScale} />
          {/* 主動技發動國風水墨鎏金特效（非阻擋覆蓋層，1.2 秒自動卸載） */}
          {skillCastVfx && (
            <div
              key={skillCastVfx.id}
              data-testid="skill-cast-vfx"
              className="absolute inset-0 z-[9600] pointer-events-none overflow-hidden flex items-start justify-center pt-[19%]"
              aria-hidden="true"
            >
              <div className="gf-skill-vfx-ring" />
              <div
                className="gf-skill-vfx-banner relative w-[92%] max-w-[356px] px-4 py-2.5 rounded-2xl border flex items-center gap-3"
                style={{
                  background: 'linear-gradient(90deg, rgba(8,19,15,0.22) 0%, rgba(12,28,22,0.94) 18%, rgba(18,38,30,0.96) 50%, rgba(12,28,22,0.94) 82%, rgba(8,19,15,0.22) 100%)',
                  borderColor: 'rgba(240, 212, 132, 0.78)',
                  boxShadow: '0 0 32px rgba(212, 175, 55, 0.45), inset 0 0 18px rgba(253, 224, 71, 0.22)',
                }}
              >
                {skillCastVfx.avatar && (
                  <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#f0d484] shrink-0 bg-[#0d1c17] shadow-[0_0_14px_rgba(240,212,132,0.55)]">
                    <img
                      src={skillCastVfx.avatar}
                      alt=""
                      draggable={false}
                      className="w-full h-full object-cover object-top scale-125"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#d4af37] text-[#141008] font-black tracking-widest">
                      {skillCastVfx.caster}
                    </span>
                    <span
                      className="text-[18px] font-black tracking-[0.16em] text-[#fef3c7] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] truncate"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {skillCastVfx.skillName}
                    </span>
                  </div>
                  <div
                    className="text-[11px] font-bold text-[#fde68a] tracking-wider mt-0.5 truncate"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    ✦ {skillCastVfx.summary}
                  </div>
                </div>
              </div>
            </div>
          )}
          <div className="battle-input-zone gf-shanshui-battle-tray absolute bottom-0 left-0 w-full z-[80] h-[40%] overflow-hidden">
            <InputPad options={shuffledOptions} usedIndices={gameState.usedIndices} eliminatedIndices={skillBuffs.eliminatedIndices} disabled={!gameState.isTurnActive || gameState.isPaused} onOptionClick={handleOptionClickAction} isEnemyAttacking={isInputErrorDimmed} showUI={showInputPadUI} isExiting={isInputPadExiting} suppressExitAnim={suppressExitAnim} theme={theme} />
            <BossSpeech message={bossSpeechMsg} bossName={currentLevel?.bossName || ""} duration={isFatalDefeat ? 99999 : 2000 * timeScale} isFatal={isFatalDefeat} theme={theme} />
          </div>
          <div className="absolute left-0 w-full h-[10px] bg-black z-[90] transition-opacity duration-500" style={{ bottom: "calc(40% + 1px)" /* 頂緣 ≡ battlePlayerHpTopY（綠線三角） */, opacity: ['player_hp','input_pad','ready','playing'].includes(introStage) && !isFatalDefeat ? 1 : 0 }}>
            <div className="hp-text">{Math.floor(gameState.playerHp)} / {gameState.maxPlayerHp}</div>
            <div className={`absolute inset-0 bg-[#28a745] z-[33] hp-bar-gpu-layer ${introStage === 'player_hp' ? 'hp-fill-slow' : 'hp-fill-hit'}`} style={{ transform: `scaleX(${gameState.playerHp/gameState.maxPlayerHp})` }} />
          </div>
          <div className={`absolute left-0 w-full h-[66px] z-[130] transition-all duration-700 transform ${skillPanelShown && !isFatalDefeat ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ bottom: "calc(40% + 16px)" }}>
            <SkillPanel
              slots={skillSlots}
              buffs={skillBuffs}
              currentStreak={currentStreak}
              disabled={!gameState.isTurnActive || gameState.isPaused || Boolean(bossSpeechMsg)}
              onCastSkill={handleCastSkill}
              activeToast={skillToast}
              isDark={theme === 'night'}
              breakthroughByCharId={loadPartyState().breakthroughByChar}
            />
            {isAutoPlaying && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-6 py-2 bg-red-600 text-white text-[13px] font-black rounded-lg z-[110] animate-pulse border-2 border-white/40 shadow-[0_0_25px_red] tracking-[4px] uppercase">Auto Playing</div>}
          </div>
          <div className="absolute left-0 w-full z-[110] flex flex-col items-center" style={{ bottom: "calc(40% + 92px)" }}>
             <QuestionBox question={currentQuestion} showUI={showSlotsUI && !isFatalDefeat} noExitAnim={suppressExitAnim} />
          </div>
          <div className="absolute left-0 w-full h-[42px] z-[100] flex flex-col items-center" style={{ bottom: "calc(40% + 144px)" }}>
             <SlotsInterface userInput={gameState.userInput} showUI={showSlotsUI && !isFatalDefeat} isFalling={isSlotsFalling} isConverging={isConverging} onSlotClear={idx => {
                setGameState(p => {
                  const s = p.userInput[idx]; if (!s || !s.char || s.locked || p.isPaused) return p; // 預填格不能清除
                  const nUsed = new Set(p.usedIndices); nUsed.delete(s.originIndex!);
                  const nInput = [...p.userInput]; nInput[idx] = { char: "", originIndex: null };
                  return { ...p, userInput: nInput, usedIndices: nUsed };
                });
             }} lastImpactIndex={lastImpactIndex} noExitAnim={suppressExitAnim} />
          </div>
          <HUD gameState={gameState} introStage={introStage} onPause={() => setGameState(p => ({...p, isPaused: !p.isPaused}))} isTimerPulse={isTimerPulse} showInputPadUI={showInputPadUI && !isFatalDefeat} questionType={currentQuestion?.type} isDemoMode={isDemoMode} isAutoPlaying={isAutoPlaying} speedMultiplier={speedMultiplier} onAutoToggle={() => {
              if (!isAutoPlaying) { setIsAutoPlaying(true); setSpeedMultiplier(1); }
              else setIsAutoPlaying(false);
          }} onSpeedToggle={() => {
              // 倍數：1X → 3X → 5X → 1X（AUTO 開啟時才可見）
              setSpeedMultiplier(m => m === 1 ? 3 : m === 3 ? 5 : 1);
          }} onDebugVictory={() => { setVictoryExpGained(0); setVictoryJiyuanGained(0); setVictoryIsFirstClear(false); setGameState(p => ({ ...p, status: GameStatus.VICTORY })); }} onDebugGameOver={() => triggerEnemyAttack(true, MAX_HP)} isDimmed={introStage === 'none' || introStage === 'starting'} theme={theme} multiBoss={level1State} onSelectBossTarget={(idx) => {
            if (!level1StateRef.current) return;
            const updated = { ...level1StateRef.current, targetIdx: idx };
            level1StateRef.current = updated;
            setLevel1State(updated);
          }} />
        </>
        </Suspense>
      )}
      </div>

      {isAuthorized && (
      <div
        aria-hidden={!showMenuScreen}
        inert={!showMenuScreen || undefined}
        className={`absolute inset-0 transition-opacity ${enterPhase !== 'idle' ? 'duration-0' : 'duration-700'} ${showMenuScreen ? 'z-[500] opacity-100 pointer-events-auto' : 'z-0 opacity-0 pointer-events-none'}${enterPhase !== 'idle' ? ' enter-busy' : ''}${enterPhase === 'exit' ? (enterReduced ? ' enter-exit-reduced' : ' enter-exit') : ''}`}
        style={enterPhase === 'exit' ? { '--ee-dur': `${enterReduced ? ENTER_REDUCED_FADE_MS : ENTER_EXIT_MS}ms`, '--ee-item': `${ENTER_EXIT_ITEM_MS}ms`, '--ee-step': `${ENTER_EXIT_STAGGER_MS}ms`, '--ee-scene': `${enterReduced ? ENTER_REDUCED_SCENE_FADE_MS : ENTER_SCENE_FADE_MS}ms` } as React.CSSProperties : undefined}>
        <Suspense fallback={<SoftFallback />}>
        <MenuScreen
          levels={LEVELS_DATA}
          onSelect={handleEnterLevel}
          hudLive={showMenuScreen}
          viewingCharacter={gameState.status === GameStatus.CHARACTER_DETAIL ? viewingCharacter : null}
          onShowCharacterDetail={handleShowCharacterDetail}
          onBackFromDetail={handleBackFromDetail}
          theme={theme}
          onThemeToggle={handleThemeToggle}
          bgmEnabled={bgmEnabled}
          onBgmToggle={handleBgmToggle}
          bgmVolume={bgmVolume}
          onVolumeChange={handleVolumeChange}
          onOpenRepractice={() => setRepracticeTarget({ open: true, levelId: null })}
        />
        </Suspense>
      </div>
      )}


      {isLoggedIn && gameState.status === GameStatus.GAME_OVER && (
        <Suspense fallback={<SoftFallback />}>
          <GameOverScreen onRestart={resetToStart} staminaRefunded={staminaRefunded} levelId={currentLevel?.id} mistakes={battleSummary?.mistakes} />
        </Suspense>
      )}

      {isLoggedIn && gameState.status === GameStatus.VICTORY && (
        <Suspense fallback={<SoftFallback />}>
          <VictoryScreen onRestart={resetToStart} expGained={victoryExpGained} jiyuanGained={victoryJiyuanGained} isFirstClear={victoryIsFirstClear} levelId={currentLevel?.id} summary={battleSummary} />
        </Suspense>
      )}

      {staminaModalFullInMs != null && (
        <StaminaModal
          fullInMs={staminaModalFullInMs}
          onBack={() => setStaminaModalFullInMs(null)}
          mistakeCount={loadMistakeNotebook().length}
          onOpenRepractice={() => {
            setStaminaModalFullInMs(null);
            setRepracticeTarget({ open: true, levelId: null });
          }}
        />
      )}

      {isLoggedIn && (gameState.status === GameStatus.LOADING || (enterPhase !== 'idle' && enterPhase !== 'done')) && (
        // 深入不毛後小視窗留到主頁 UI 開始滑出才淡出：場景由主頁換成（同位置的）戰鬥畫面就在視窗的模糊遮罩底下完成
        <EnterModeModal level={currentLevel} isLoading={isQuestionsFetching} onConfirm={handleDeepIn} onCancel={handleEnterCancel}
          closing={enterPhase === 'exit'} busy={enterPhase !== 'idle'}
          onPreBattleReveal={() => { preBattleReviewedRef.current = true; }}
          onOpenLevelRepractice={(lid) => {
            handleEnterCancel();
            setRepracticeTarget({ open: true, levelId: lid });
          }} />
      )}

      {repracticeTarget.open && (
        <Suspense fallback={<SoftFallback />}>
          <RepracticeModal
            levelId={repracticeTarget.levelId}
            theme={theme}
            onClose={() => setRepracticeTarget({ open: false })}
          />
        </Suspense>
      )}

      {isLoggedIn && gameState.isPaused && (
        <div className={`pause-overlay ${isPauseExiting ? 'animate-fadeOut' : 'show-pause'}`}>
          <GuofengCard
            variant="elevated"
            className="w-[86%] max-w-[332px] px-6 py-7 flex flex-col items-center relative"
            data-testid="pause-modal-card"
          >
            <div className="relative inline-block px-5 mb-7">
              <span className="absolute top-[-20px] left-[-6px] text-[2.8rem] text-[#d4af37] leading-none opacity-65 select-none pointer-events-none" style={{ fontFamily: 'serif' }}>「</span>
              <p
                className="text-[14px] tracking-[1.5px] mr-[-1.5px] leading-[2.2] font-medium text-center"
                style={{
                  color: 'var(--text-main)',
                  fontFamily: 'var(--font-body)',
                }}
              >
                {UI_STATIC_TEXT.PAUSE.quote.split('\n').map((line, i) => (
                  <span key={i} className="block whitespace-nowrap">{line}</span>
                ))}
              </p>
              <span className="absolute bottom-[-20px] right-[-6px] text-[2.8rem] text-[#d4af37] leading-none opacity-65 select-none pointer-events-none" style={{ fontFamily: 'serif' }}>」</span>
            </div>
            <div className="w-full flex flex-col items-center gap-3">
              <GuofengButton
                variant="confirm"
                size="lg"
                data-testid="pause-resume-btn"
                className="w-full max-w-[230px]"
                onClick={() => {
                  setIsPauseExiting(true);
                  setTimeout(() => {
                    setGameState(p => ({ ...p, isPaused: false }));
                    setIsPauseExiting(false);
                  }, 400);
                }}
              >
                {UI_STATIC_TEXT.PAUSE.resume}
              </GuofengButton>
              <GuofengButton
                variant="cancel"
                size="md"
                data-testid="pause-quit-btn"
                className="w-full max-w-[210px]"
                onClick={resetToStart}
              >
                {UI_STATIC_TEXT.PAUSE.quit}
              </GuofengButton>
            </div>
          </GuofengCard>
        </div>
      )}
      <AlignDebugOverlay />
    </div>
  );
};

export default App;
