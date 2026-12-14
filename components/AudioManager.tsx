
import React, { useEffect, useRef, useImperativeHandle, forwardRef, useCallback } from 'react';
import { GameStatus } from '../types';
import { applyBgmVolume } from './bgmVolume';
import { BGM_FADE_IN_MS, BGM_FADE_OUT_MS, TrackFader, desiredTrack, applyUserVolumeWithSnap, type BgmTrack as Track } from './bgmFade';

// eslint-disable-next-line react-refresh/only-export-components
export { applyBgmVolume };

interface AudioManagerProps {
  status: GameStatus;
  bgmEnabled: boolean;
  bgmVolume: number; // 新增屬性
  isBooting: boolean;
  isLoggedIn: boolean;
  /** 戰鬥暫停：戰鬥音樂淡出並暫停，繼續時由原位置淡入 */
  isPaused?: boolean;
}
export interface AudioManagerHandle {
  resetBattleMusic: () => void;
  unlockAudio: () => Promise<void>;
}

const AUDIO_URLS = {
  MENU: `${import.meta.env.BASE_URL}resources/bgm/menu_bgm.mp3`,
  BATTLE: `${import.meta.env.BASE_URL}resources/bgm/battle_bgm.mp3`
};

// 預先建立實例，確保在組件生命週期外存在；避免登入前預抓近 10MB 音檔（解鎖／入陣時再載入）
const menuAudio = new Audio(AUDIO_URLS.MENU);
const battleAudio = new Audio(AUDIO_URLS.BATTLE);
menuAudio.loop = true;
battleAudio.loop = true;
menuAudio.preload = "none";
battleAudio.preload = "none";

/** 使用者設定的 BGM 音量（0–1）；淡入淡出的 gain 乘上此值，所以永不超過設定 */
let userVolume = 1;
const menuFader = new TrackFader(menuAudio, () => userVolume);
const battleFader = new TrackFader(battleAudio, () => userVolume);

const TRACKS: Record<Track, { el: HTMLAudioElement; fader: TrackFader }> = {
  menu: { el: menuAudio, fader: menuFader },
  battle: { el: battleAudio, fader: battleFader },
};

/** 目前想播放的音軌；淡出完成時用來確認是否仍要暫停（避免與後來的轉場互相干擾） */
let wanted: Track | null = null;

/**
 * 同步套用使用者音量至雙軌（遊戲內音量；只寫 HTMLAudioElement，不碰系統／硬體音量）。
 * 若 wanted 軌正在播且仍在淡變／gain<1，取消 fade 並 snap gain=1，
 * 讓拖動時 el.volume 直接＝user（不被 fade gain 打折）。
 */
// eslint-disable-next-line react-refresh/only-export-components
export function applyVolumeToTracks(volume: number): void {
  userVolume = volume;
  for (const t of Object.keys(TRACKS) as Track[]) {
    const { el, fader } = TRACKS[t];
    applyUserVolumeWithSnap(fader, { shouldHear: wanted === t && !el.paused });
  }
}


function fadeIn(track: Track): void {
  const { el, fader } = TRACKS[track];
  if (el.paused) {
    fader.set(0);
    el.play()
      .then(() => { if (wanted === track) void fader.fadeTo(1, BGM_FADE_IN_MS); })
      .catch(e => console.warn(`${track} audio play blocked`, e));
  } else if (fader.gain < 1 || fader.isFading) {
    void fader.fadeTo(1, BGM_FADE_IN_MS);
  }
}

function fadeOut(track: Track): void {
  const { el, fader } = TRACKS[track];
  if (el.paused) { fader.cancel(); return; }
  void fader.fadeTo(0, BGM_FADE_OUT_MS).then(done => {
    if (!done || wanted === track) return;
    el.pause(); // 停在 gain 0；下次播放時由 0 淡入
  });
}

/** 立即停止（未解鎖、開機載入中）：沒有在播放，不需要淡出 */
function stopAll(): void {
  wanted = null;
  for (const { el, fader } of Object.values(TRACKS)) { fader.cancel(); el.pause(); fader.set(1); }
}

/** 轉場：想要的音軌淡入（必要時由 0 開始播放），其餘音軌淡出後暫停；新轉場會取消進行中的淡變 */
function transitionTo(track: Track | null): void {
  wanted = track;
  for (const t of Object.keys(TRACKS) as Track[]) {
    if (t === track) fadeIn(t); else fadeOut(t);
  }
}

/** Test hook: Playwright asserts HTMLMediaElement.volume / muted on both tracks. */
if (typeof window !== "undefined") {
  const w = window as unknown as {
    __bgmAudio?: { menu: HTMLAudioElement; battle: HTMLAudioElement };
    __applyBgmVolumeForTest?: (v: number) => void;
  };
  w.__bgmAudio = {
    menu: menuAudio,
    battle: battleAudio,
  };
  (w as unknown as { __bgmFade?: unknown }).__bgmFade = { menu: menuFader, battle: battleFader };
  w.__applyBgmVolumeForTest = (v: number) => applyVolumeToTracks(v);
}

const AudioManager = forwardRef<AudioManagerHandle, AudioManagerProps>(({ 
  status, 
  bgmEnabled, 
  bgmVolume, // 接收音量
  isBooting, 
  isLoggedIn,
  isPaused = false
}, ref) => {
  const isUnlocked = useRef(false);
  const bgmVolumeRef = useRef(bgmVolume);

  // 當音量狀態變更時，立即更新 Audio 實例（含 muted）
  useEffect(() => {
    bgmVolumeRef.current = bgmVolume;
    applyVolumeToTracks(bgmVolume);
  }, [bgmVolume]);

  // load()/readyState 變更後部分瀏覽器會還原預設 volume；只重套現有 gain，不能吸附／取消進行中的淡變
  useEffect(() => {
    const reapply = () => {
      menuFader.apply();
      battleFader.apply();
    };
    menuAudio.addEventListener('loadeddata', reapply);
    battleAudio.addEventListener('loadeddata', reapply);
    menuAudio.addEventListener('canplay', reapply);
    battleAudio.addEventListener('canplay', reapply);
    return () => {
      menuAudio.removeEventListener('loadeddata', reapply);
      battleAudio.removeEventListener('loadeddata', reapply);
      menuAudio.removeEventListener('canplay', reapply);
      battleAudio.removeEventListener('canplay', reapply);
    };
  }, []);

  // 封裝播放邏輯：所有頁面／音樂轉場都經 transitionTo() 淡入淡出
  const syncPlayback = useCallback(() => {
    if (!isUnlocked.current || isBooting) { stopAll(); return; }
    transitionTo(bgmEnabled ? desiredTrack(status, isPaused) : null);
  }, [status, bgmEnabled, isBooting, isPaused]);

  useImperativeHandle(ref, () => ({
    resetBattleMusic: () => {
      // 新一場戰鬥由頭播放（此時戰鬥音樂應已淡出；若仍在淡出就直接停止）
      battleFader.cancel();
      battleAudio.pause();
      if (battleAudio.preload === 'none') {
        battleAudio.preload = 'auto';
        battleAudio.load();
      }
      battleAudio.currentTime = 0;
      battleFader.set(1);
    },
    unlockAudio: async () => {
      if (isUnlocked.current) return;
      
      try {
        // 先載入主頁 BGM；戰鬥 BGM 改於入陣時才載入，節省登入頻寬
        menuAudio.preload = 'auto';
        menuAudio.load();
        applyVolumeToTracks(bgmVolumeRef.current);

        // 解鎖用的第一次播放由 gain 0 開始，之後由 syncPlayback 淡入（不會突然全音量響起）
        menuFader.set(0);
        await menuAudio.play();
        applyVolumeToTracks(bgmVolumeRef.current);
        isUnlocked.current = true;
        syncPlayback();
      } catch (e) {
        console.error("Audio unlock failed:", e);
        if (e instanceof Error && e.name === 'NotSupportedError') {
          console.error("The browser does not support the audio format or the file is corrupted.");
        }
      }
    }
  }), [syncPlayback]);

  useEffect(() => {
    if (isLoggedIn && isUnlocked.current) {
      syncPlayback();
    }
  }, [isLoggedIn, syncPlayback]);

  return null; 
});

export default React.memo(AudioManager);
