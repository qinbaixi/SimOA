import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState
} from 'react';
import {
  canAccessPage,
  getAllowedPages,
  getDefaultWorkspaceForRole
} from '../core/permissions';
import { IDataRepositories } from '../core/repositories';
import {
  AccentId,
  LayoutMode,
  PageId,
  SessionUser,
  ThemeId,
  UserPreferences
} from '../core/types/domain';
import { createDataRepositories } from '../infrastructure/dataProvider';

export type ToastTone = 'success' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  message: string;
  tone: ToastTone;
}

interface AppContextValue {
  repos: IDataRepositories | null;
  bootLoading: boolean;
  bootError: string | null;
  currentUser: SessionUser | null;
  theme: ThemeId;
  accent: AccentId;
  layoutMode: LayoutMode;
  openCards: PageId[];
  focusedCardId: PageId | null;
  highlightCardId: PageId | null;
  selectedProfileEmpId: string | null;
  leaveModalOpen: boolean;
  onboardModalOpen: boolean;
  dataVersion: number;
  pendingBadgeCount: number;
  toasts: ToastMessage[];
  showToast: (message: string, tone?: ToastTone) => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setTheme: (theme: ThemeId) => void;
  setAccent: (accent: AccentId) => void;
  setLayoutMode: (mode: LayoutMode) => void;
  openOrFocusCard: (pageId: PageId, forceAddSplit?: boolean) => void;
  closeCard: (pageId: PageId) => void;
  moveCard: (pageId: PageId, dir: -1 | 1) => void;
  toggleFocusCard: (pageId: PageId) => void;
  applyPreset: (preset: 'split-core' | 'quad') => void;
  openEmployeeProfile: (empId: string | null) => void;
  setLeaveModalOpen: (open: boolean) => void;
  setOnboardModalOpen: (open: boolean) => void;
  notifyDataChanged: (toastMessage?: string, tone?: ToastTone) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [repos, setRepos] = useState<IDataRepositories | null>(null);
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);

  const [theme, setThemeState] = useState<ThemeId>('light');
  const [accent, setAccentState] = useState<AccentId>('blue');
  const [layoutMode, setLayoutModeState] = useState<LayoutMode>('split');
  const [openCards, setOpenCardsState] = useState<PageId[]>(['approvals', 'organization']);
  const [focusedCardId, setFocusedCardId] = useState<PageId | null>(null);
  const [highlightCardId, setHighlightCardId] = useState<PageId | null>(null);

  const [selectedProfileEmpId, setSelectedProfileEmpId] = useState<string | null>(null);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [onboardModalOpen, setOnboardModalOpen] = useState(false);

  const [dataVersion, setDataVersion] = useState(0);
  const [pendingBadgeCount, setPendingBadgeCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const refreshPendingCount = useCallback(
    async (repoSet: IDataRepositories, user: SessionUser | null) => {
      if (!user || user.role === 'employee') {
        setPendingBadgeCount(0);
        return;
      }
      try {
        const list = await repoSet.approvals.listApprovals(user, 'todo');
        setPendingBadgeCount(list.length);
      } catch {
        setPendingBadgeCount(0);
      }
    },
    []
  );

  // Sync theme and accent to documentElement
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-accent', accent);
  }, [theme, accent]);

  // Bootstrap SQLite WASM & restore active session if present
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const repoSet = await createDataRepositories();
        if (!active) return;
        setRepos(repoSet);
        const existingUser = await repoSet.auth.getCurrentUser();
        if (!active) return;
        if (existingUser) {
          setCurrentUser(existingUser);
          const prefs = await repoSet.auth.getUserPreferences(existingUser.userId);
          if (!active) return;
          setThemeState(prefs.theme);
          setAccentState(prefs.accent);
          setLayoutModeState(prefs.layoutMode);
          setOpenCardsState(prefs.openCards);
          await refreshPendingCount(repoSet, existingUser);
        }
      } catch (err) {
        if (!active) return;
        setBootError(err instanceof Error ? err.message : '初始化本地 SQLite 数据库失败');
      } finally {
        if (active) setBootLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshPendingCount]);

  const persistPrefs = useCallback(
    (partial: Partial<UserPreferences>, userOverride?: SessionUser) => {
      const targetUser = userOverride ?? currentUser;
      if (!repos || !targetUser) return;
      void repos.auth.saveUserPreferences(targetUser.userId, partial);
    },
    [repos, currentUser]
  );

  const login = useCallback(
    async (username: string, password: string) => {
      if (!repos) return;
      const user = await repos.auth.login(username, password);
      const prefs = await repos.auth.getUserPreferences(user.userId);
      setCurrentUser(user);
      // Preserve user's chosen pre-login theme/accent if they just switched it on login screen,
      // or load saved preferences cleanly while persisting current theme
      const nextLayout = prefs.layoutMode;
      const nextCards = prefs.openCards.filter((id) => canAccessPage(user.role, id));
      const fallback = getDefaultWorkspaceForRole(user.role);
      const finalCards = nextCards.length > 0 ? nextCards : fallback.openCards;
      setLayoutModeState(nextLayout);
      setOpenCardsState(finalCards);
      setFocusedCardId(null);
      setHighlightCardId(finalCards[0] ?? null);
      setSelectedProfileEmpId(null);
      setLeaveModalOpen(false);
      setOnboardModalOpen(false);
      await repos.auth.saveUserPreferences(user.userId, {
        theme,
        accent,
        layoutMode: nextLayout,
        openCards: finalCards
      });
      await refreshPendingCount(repos, user);
      showToast(`已登录：${user.displayName}（${user.roleLabel}）`);
    },
    [repos, theme, accent, refreshPendingCount, showToast]
  );

  const logout = useCallback(async () => {
    if (!repos) return;
    await repos.auth.logout();
    setCurrentUser(null);
    setSelectedProfileEmpId(null);
    setLeaveModalOpen(false);
    setOnboardModalOpen(false);
    setFocusedCardId(null);
    setPendingBadgeCount(0);
    showToast('已退出登录，可切换其他权限账号体验');
  }, [repos, showToast]);

  const setTheme = useCallback(
    (nextTheme: ThemeId) => {
      setThemeState(nextTheme);
      persistPrefs({ theme: nextTheme });
    },
    [persistPrefs]
  );

  const setAccent = useCallback(
    (nextAccent: AccentId) => {
      setAccentState(nextAccent);
      persistPrefs({ accent: nextAccent });
    },
    [persistPrefs]
  );

  const setLayoutMode = useCallback(
    (mode: LayoutMode) => {
      if (!currentUser) return;
      setFocusedCardId(null);
      setLayoutModeState(mode);
      let nextCards = [...openCards];
      if ((mode === 'split' || mode === 'grid') && nextCards.length < 2) {
        const nextAllowed = getAllowedPages(currentUser.role).find(
          (p) => !nextCards.includes(p.id)
        );
        if (nextAllowed) {
          nextCards.push(nextAllowed.id);
          setOpenCardsState(nextCards);
        }
      }
      persistPrefs({ layoutMode: mode, openCards: nextCards });
    },
    [currentUser, openCards, persistPrefs]
  );

  const openOrFocusCard = useCallback(
    (pageId: PageId, forceAddSplit = false) => {
      if (!currentUser) return;
      if (!canAccessPage(currentUser.role, pageId)) {
        showToast('当前账号权限不足，无法打开该页面', 'error');
        return;
      }
      setFocusedCardId(null);
      if (openCards.includes(pageId)) {
        setHighlightCardId(pageId);
        return;
      }
      let nextLayout = layoutMode;
      let nextCards: PageId[];
      if (forceAddSplit && layoutMode === 'single') {
        nextLayout = 'split';
        setLayoutModeState('split');
      }
      if (nextLayout === 'single' && !forceAddSplit) {
        nextCards = [pageId];
      } else {
        nextCards = [...openCards];
        if (nextCards.length >= 4) {
          nextCards.pop();
          showToast('最多同时平铺 4 张页面卡片，已自动替换最后一张', 'warning');
        }
        nextCards.push(pageId);
      }
      setOpenCardsState(nextCards);
      setHighlightCardId(pageId);
      persistPrefs({ layoutMode: nextLayout, openCards: nextCards });
    },
    [currentUser, openCards, layoutMode, persistPrefs, showToast]
  );

  const closeCard = useCallback(
    (pageId: PageId) => {
      const nextCards = openCards.filter((id) => id !== pageId);
      setOpenCardsState(nextCards);
      if (focusedCardId === pageId) setFocusedCardId(null);
      persistPrefs({ openCards: nextCards });
    },
    [openCards, focusedCardId, persistPrefs]
  );

  const moveCard = useCallback(
    (pageId: PageId, dir: -1 | 1) => {
      const idx = openCards.indexOf(pageId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= openCards.length) return;
      const nextCards = [...openCards];
      const temp = nextCards[idx];
      nextCards[idx] = nextCards[target];
      nextCards[target] = temp;
      setOpenCardsState(nextCards);
      persistPrefs({ openCards: nextCards });
    },
    [openCards, persistPrefs]
  );

  const toggleFocusCard = useCallback((pageId: PageId) => {
    setFocusedCardId((prev) => (prev === pageId ? null : pageId));
  }, []);

  const applyPreset = useCallback(
    (preset: 'split-core' | 'quad') => {
      if (!currentUser || currentUser.role !== 'super_admin') return;
      setFocusedCardId(null);
      if (preset === 'split-core') {
        const nextCards: PageId[] = ['approvals', 'organization'];
        setLayoutModeState('split');
        setOpenCardsState(nextCards);
        setHighlightCardId('approvals');
        persistPrefs({ layoutMode: 'split', openCards: nextCards });
      } else {
        const nextCards: PageId[] = ['workbench', 'approvals', 'organization', 'attendance'];
        setLayoutModeState('grid');
        setOpenCardsState(nextCards);
        setHighlightCardId('workbench');
        persistPrefs({ layoutMode: 'grid', openCards: nextCards });
      }
    },
    [currentUser, persistPrefs]
  );

  const notifyDataChanged = useCallback(
    (toastMessage?: string, tone: ToastTone = 'success') => {
      setDataVersion((v) => v + 1);
      if (repos && currentUser) {
        void refreshPendingCount(repos, currentUser);
      }
      if (toastMessage) {
        showToast(toastMessage, tone);
      }
    },
    [repos, currentUser, refreshPendingCount, showToast]
  );

  return (
    <AppContext.Provider
      value={{
        repos,
        bootLoading,
        bootError,
        currentUser,
        theme,
        accent,
        layoutMode,
        openCards,
        focusedCardId,
        highlightCardId,
        selectedProfileEmpId,
        leaveModalOpen,
        onboardModalOpen,
        dataVersion,
        pendingBadgeCount,
        toasts,
        showToast,
        login,
        logout,
        setTheme,
        setAccent,
        setLayoutMode,
        openOrFocusCard,
        closeCard,
        moveCard,
        toggleFocusCard,
        applyPreset,
        openEmployeeProfile: setSelectedProfileEmpId,
        setLeaveModalOpen,
        setOnboardModalOpen,
        notifyDataChanged
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
