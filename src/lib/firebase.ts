import type {
  AuthState,
  AuthStatus,
  FirestoreErrorInfo,
  StaminaWriteResult,
  SurnameState,
  UserData,
} from './firebaseCore';
import { clearGuestSessionStorage, persistGuestSession, resetGuestUserData } from './guestSession';

/**
 * Lightweight compatibility facade.
 * The full Firebase Auth + Firestore implementation is loaded after the first
 * paint opportunity, or immediately when a user starts an auth/cloud action.
 */
type FirebaseCore = typeof import('./firebaseCore');

export type { AuthState, AuthStatus, FirestoreErrorInfo, StaminaWriteResult, SurnameState, UserData };
export type { LevelBest, LevelBests, SurnameSource } from './firebaseCore';

export const CURRENT_USER = '__current_user__';
/** @deprecated Use CURRENT_USER. */
export const TEST_USER_ID = CURRENT_USER;
export const RANKING_LIMIT = 50;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

const INITIAL_AUTH: AuthState = { status: 'loading', user: null, message: null, isGuest: false };
const EMPTY_SURNAME: SurnameState = { ready: false, surname: '', source: null, options: [], manual: true, school: null };
let authState = INITIAL_AUTH;
let surnameState = EMPTY_SURNAME;
let surnameEditorOpen = false;
const authListeners = new Set<(state: AuthState) => void>();
const surnameListeners = new Set<(state: SurnameState) => void>();
const surnameEditorListeners = new Set<(open: boolean) => void>();
let corePromise: Promise<FirebaseCore> | null = null;
let loadedCore: FirebaseCore | null = null;
let connected = false;

function publishAuth(next: AuthState) {
  authState = next;
  authListeners.forEach((listener) => listener(next));
}

function connectCore(core: FirebaseCore) {
  if (connected) return;
  connected = true;
  core.watchAuthState((next) => {
    // Preserve a synchronously selected guest while Firebase restores its own session.
    if (authState.status === 'guest' && next.status === 'loading') return;
    publishAuth(next);
  });
  core.watchSurnameState((next) => {
    surnameState = next;
    surnameListeners.forEach((listener) => listener(next));
  });
  core.watchSurnameEditor((next) => {
    surnameEditorOpen = next;
    surnameEditorListeners.forEach((listener) => listener(next));
  });
  if (surnameEditorOpen) core.setSurnameEditorOpen(true);
}

function loadCore(): Promise<FirebaseCore> {
  if (!corePromise) {
    corePromise = import('./firebaseCore')
      .then((core) => {
        loadedCore = core;
        connectCore(core);
        return core;
      })
      .catch((error) => {
        corePromise = null;
        loadedCore = null;
        console.error('Firebase core 載入失敗', error);
        if (authState.status === 'loading') {
          publishAuth({
            status: 'signedOut',
            user: null,
            message: '連線服務載入失敗，請重新整理後再試。',
            isGuest: false,
          });
        }
        throw error;
      });
  }
  return corePromise;
}

function scheduleCoreLoad() {
  if (corePromise || typeof window === 'undefined') return;
  // Let the shell paint first, then start promptly so auth controls do not wait
  // behind an unbounded idle callback on busy or backgrounded tabs.
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => { void loadCore().catch(() => undefined); });
  });
}

export function watchAuthState(listener: (state: AuthState) => void): () => void {
  authListeners.add(listener);
  listener(authState);
  scheduleCoreLoad();
  return () => { authListeners.delete(listener); };
}

export function isGuestAuth(state: AuthState = authState): boolean {
  return state.status === 'guest' || state.isGuest === true;
}

export function canEnterGame(state: AuthState = authState): boolean {
  return state.status === 'authorized' || isGuestAuth(state);
}

export function enterGuestMode(): void {
  persistGuestSession();
  resetGuestUserData();
  publishAuth({ status: 'guest', user: null, message: null, isGuest: true });
  if (loadedCore) loadedCore.enterGuestMode();
  else scheduleCoreLoad();
}

export function exitGuestMode(): void {
  clearGuestSessionStorage();
  resetGuestUserData();
  publishAuth({ status: 'signedOut', user: null, message: null, isGuest: false });
  void loadCore().then((core) => core.exitGuestMode()).catch(() => undefined);
}

export async function applyAuthPersistence(rememberMe: boolean): Promise<void> {
  return (await loadCore()).applyAuthPersistence(rememberMe);
}

export async function signInWithGoogle(): Promise<void> {
  return (await loadCore()).signInWithGoogle();
}

export async function signOutUser(): Promise<void> {
  return (await loadCore()).signOutUser();
}

export function setSurnameEditorOpen(open: boolean): void {
  surnameEditorOpen = open;
  surnameEditorListeners.forEach((listener) => listener(open));
  void loadCore().then((core) => core.setSurnameEditorOpen(open)).catch(() => undefined);
}

export function watchSurnameEditor(listener: (open: boolean) => void): () => void {
  surnameEditorListeners.add(listener);
  listener(surnameEditorOpen);
  scheduleCoreLoad();
  return () => { surnameEditorListeners.delete(listener); };
}

export function watchSurnameState(listener: (state: SurnameState) => void): () => void {
  surnameListeners.add(listener);
  listener(surnameState);
  scheduleCoreLoad();
  return () => { surnameListeners.delete(listener); };
}

export async function saveSurnameChoice(input: string, source: 'chosen' | 'manual' | 'none'): Promise<void> {
  return (await loadCore()).saveSurnameChoice(input, source);
}

export function subscribeToUser(
  userId: string,
  onUpdate: (data: UserData | null) => void,
  onError?: (error: unknown) => void,
): () => void {
  let cancelled = false;
  let unsubscribe: (() => void) | undefined;
  scheduleCoreLoad();
  void loadCore().then((core) => {
    if (!cancelled) unsubscribe = core.subscribeToUser(userId, onUpdate, onError);
  }).catch((error) => onError?.(error));
  return () => {
    cancelled = true;
    unsubscribe?.();
  };
}

export function subscribeToRanking(
  onUpdate: (data: (UserData & { id: string })[]) => void,
  limitCount = RANKING_LIMIT,
  onError?: (error: unknown) => void,
): () => void {
  let cancelled = false;
  let unsubscribe: (() => void) | undefined;
  scheduleCoreLoad();
  void loadCore().then((core) => {
    if (!cancelled) unsubscribe = core.subscribeToRanking(onUpdate, limitCount, onError);
  }).catch((error) => onError?.(error));
  return () => {
    cancelled = true;
    unsubscribe?.();
  };
}

export async function updateUserJiyuan(userId: string, newJiyuan: number): Promise<void> {
  return (await loadCore()).updateUserJiyuan(userId, newJiyuan);
}

export async function spendUserJiyuan(cost: number): Promise<boolean> {
  return (await loadCore()).spendUserJiyuan(cost);
}

export async function recordLevelClear(input: Parameters<FirebaseCore['recordLevelClear']>[0]) {
  return (await loadCore()).recordLevelClear(input);
}

export async function deductUserStamina(): Promise<StaminaWriteResult> {
  return (await loadCore()).deductUserStamina();
}

export async function refundUserStamina(): Promise<StaminaWriteResult> {
  return (await loadCore()).refundUserStamina();
}

export function clearStaminaRefundable(): void {
  void loadCore().then((core) => core.clearStaminaRefundable()).catch(() => undefined);
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const info: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {},
  };
  throw new Error(JSON.stringify(info));
}

// Begin immediately after the first paint opportunity; auth restoration remains prompt.
scheduleCoreLoad();
