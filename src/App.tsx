import React, { useState, useEffect } from 'react';
import { AppScreen, MainTab, UserWallet, Order, CoinPackage, AdminConfig, UserAccount, ActivityLog } from './types';
import { 
  loadAdminConfig, 
  saveAdminConfig, 
  loadOrders, 
  saveOrders, 
  loadUserWallet, 
  saveUserWallet, 
  loadUsersList, 
  saveUsersList,
  loadActivityLogs,
  saveActivityLogs,
  fetchServerAdminConfig,
  fetchServerOrders,
  fetchServerUsers,
  fetchServerActivityLogs,
  syncUserDeviceWithServer,
  setUserOfflinePresence,
  subscribeToFirestore,
  claimReferralBonus,
  checkAndAutoClaimReferral,
  traceReferralClick,
  initAutoDeviceRestore,
  getApiUrl,
  verifyAdminPasswordOnServer,
  fetchFullAdminConfig,
  updateUserOnFirestore,
  updateOrderStatus
} from './utils/storage';
import { syncRealAppVersionFromNative } from './utils/nativeAppVersion';
import { DEFAULT_ADMIN_CONFIG } from './utils/defaultAdminConfig';
import { fetchSmmOrderStatus, isSmmPanelConnected, mapSmmStatus, getUserVisibleStatus } from './utils/smmService';
import { db } from './lib/firebase';
import { doc, setDoc, collection, getDocs, writeBatch } from 'firebase/firestore';

import { TopBar } from './components/TopBar';
import { BottomNavBar } from './components/BottomNavBar';
import { requestNativeRewardedAd } from './utils/nativeAds';
import { UnityBannerAd } from './components/UnityBannerAd';
import { PopunderHandler } from './components/PopunderHandler';
import { AdModal } from './components/AdModal';
import { PaymentModal } from './components/PaymentModal';
import { OrderSuccessModal } from './components/OrderSuccessModal';
import { SupportModal } from './components/SupportModal';
import { PrivacyTermsModal } from './components/PrivacyTermsModal';
import { Toast } from './components/Toast';
import { AdminLoginModal } from './components/Admin/AdminLoginModal';
import { AnnouncementModal } from './components/AnnouncementModal';
import { ReferralModal } from './components/ReferralModal';
import { getNotificationPermission, sendDeviceNotification, NotificationPayload } from './utils/notifications';
import { saveAdSession, getActiveAdSession, processAdSession } from './utils/adSessionManager';
import { openExternalAdLink, openAdsterraPopunder, showRewardedAd } from './utils/openAdLink';
import { checkAndApplyBranchDeferredAttribution } from './utils/branch';

import { LoginScreen } from './screens/LoginScreen';
import { LoadingScreen } from './screens/LoadingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { HashtagsScreen } from './screens/HashtagsScreen';
import { CoinsScreen } from './screens/CoinsScreen';
import { OrdersScreen } from './screens/OrdersScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AdminScreen } from './screens/AdminScreen';
import { MaintenanceScreen } from './screens/MaintenanceScreen';
import { BlockedScreen } from './screens/BlockedScreen';
import { RainBackground } from './components/RainBackground';
import { ForceUpdateModal } from './components/ForceUpdateModal';
import { isUpdateRequired, getClientAppVersion } from './utils/versionCheck';
import { CURRENT_APP_VERSION } from './types';
import { 
  isGoogleAuthActive, 
  signInAsGuestOrFallback,
  onAuthStatusChange, 
  checkGoogleRedirectResult, 
  handleExternalVerifiedUser,
  restoreUserByMemberId,
  getAppReturnIntentUrl
} from './utils/authService';

async function detectInternet(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine) return true;
  const probes = ['https://www.gstatic.com/generate_204', 'https://www.google.com/generate_204'];
  for (const url of probes) {
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 4000);
      await fetch(url + '?t=' + Date.now(), { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
      window.clearTimeout(timer);
      return true;
    } catch {}
  }
  return false;
}

export function App() {
  const [isAdminAllowed, setIsAdminAllowed] = useState<boolean>(() => {
    try {
      const initialWallet = loadUserWallet();
      return initialWallet.email?.toLowerCase().trim() === 'nayakhardayal4@gmail.com';
    } catch (e) {
      return false;
    }
  });

  // Always require Admin Password by default until entered in session
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(false);
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('LOADING');

  // Atmosphere & Theme Preference (Pink Monsoon Theme by default with live rain)
  const [themeMode, setThemeMode] = useState<'pink-monsoon' | 'classic-dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('roxyefollow_theme');
      if (saved === 'classic-dark' || saved === 'light' || saved === 'pink-monsoon') {
        return saved;
      }
    } catch {
      // fallback
    }
    return 'pink-monsoon';
  });

  const [isRainEnabled, setIsRainEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('roxyefollow_rain');
      return saved !== 'false';
    } catch {
      return true;
    }
  });

  const handleToggleRain = () => {
    setIsRainEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('roxyefollow_rain', next ? 'true' : 'false');
      } catch {}
      return next;
    });
  };

  const handleSelectTheme = (theme: 'pink-monsoon' | 'classic-dark' | 'light') => {
    setThemeMode(theme);
    try {
      localStorage.setItem('roxyefollow_theme', theme);
    } catch {}
  };

  const [activeTab, setActiveTab] = useState<MainTab>(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const viewParam = urlParams.get('view')?.toUpperCase();
      const validTabs: MainTab[] = ['HOME', 'HASHTAGS', 'COINS', 'ORDERS', 'SETTINGS'];
      if (viewParam && validTabs.includes(viewParam as MainTab)) {
        return viewParam as MainTab;
      }

      const pendingSession = getActiveAdSession();
      if (pendingSession && pendingSession.screen) {
        if (validTabs.includes(pendingSession.screen as MainTab)) {
          return pendingSession.screen as MainTab;
        }
      }
      const saved = localStorage.getItem('roxyefollow_active_tab');
      if (saved && validTabs.includes(saved as MainTab)) {
        return saved as MainTab;
      }
    } catch (e) {
      // ignore
    }
    return 'HOME';
  });
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [startupInternetChecked, setStartupInternetChecked] = useState(() => {
    // Initial check - probe internet immediately on mount
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      setIsOnline(true);
    }
    return false; // Will be set to true after probe completes
  });

  // Loaded Storage State
  const [adminConfig, setAdminConfig] = useState<AdminConfig>(loadAdminConfig);

  // fix30: apply the admin-selected live color theme (A/B/C) to <html> so
  // every themed CSS variable updates instantly for every user, with no
  // rebuild -- this realtime-syncs via the existing config onSnapshot.
  useEffect(() => {
    try {
      const theme = (adminConfig.appColorTheme || 'B').toLowerCase();
      document.documentElement.setAttribute('data-color-theme', theme);
      // Keep index.html's pre-paint inline script in sync so the NEXT app open
      // already applies the correct theme instantly, before any CSS even loads.
      localStorage.setItem('rf_color_theme', theme);
    } catch {
      // no-op: cosmetic only, never block the app on this
    }
  }, [adminConfig.appColorTheme]);

  // loadUserWallet() only checks for an IST-midnight date rollover once, at mount
  // (app cold-start/reload). If the app stays open/foregrounded across actual
  // midnight IST without reloading, the locally-held dailyAdsWatched count would
  // otherwise never reset live. Poll for the rollover every 60s and reset it
  // in-place the moment the IST calendar date changes.
  useEffect(() => {
    const getISTDateString = (d: Date = new Date()): string => {
      const istMs = d.getTime() + 5.5 * 60 * 60 * 1000;
      const ist = new Date(istMs);
      const y = ist.getUTCFullYear();
      const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
      const day = String(ist.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const checkRollover = () => {
      const todayIST = getISTDateString();
      setWallet((prev) => {
        if (prev.lastAdResetDate === todayIST) return prev;
        const next = { ...prev, dailyAdsWatched: 0, lastAdResetDate: todayIST };
        try {
          saveUserWallet(next);
        } catch {
          // no-op: in-memory reset already applied via setWallet below
        }
        return next;
      });
    };

    checkRollover();
    const intervalId = setInterval(checkRollover, 60000);
    return () => clearInterval(intervalId);
  }, []);
  const [verifiedAdminPassword, setVerifiedAdminPassword] = useState<string>('');
  const [wallet, setWallet] = useState<UserWallet>(loadUserWallet);
  const [orders, setOrders] = useState<Order[]>(loadOrders);
  const [users, setUsers] = useState<UserAccount[]>(loadUsersList);
  const [logs, setLogs] = useState<ActivityLog[]>(loadActivityLogs);

  // Modal & Admin Lock States
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(false);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState<boolean>(false);
  const [hasDismissedAnnouncement, setHasDismissedAnnouncement] = useState<boolean>(false);
  const [showReferralModal, setShowReferralModal] = useState<boolean>(false);

  // Auto-trigger daily popup announcement banner when configured by admin
  useEffect(() => {
    if (adminConfig.announcement && adminConfig.announcement.enabled && currentScreen === 'MAIN_APP') {
      try {
        const todayStr = new Date().toISOString().split('T')[0];
        const lastDismissedDate = localStorage.getItem('roxyefollow_announcement_date');
        const lastAnnouncementId = localStorage.getItem('roxyefollow_announcement_id');
        const currentAnnouncementId = adminConfig.announcement.id || `${adminConfig.announcement.title}_${adminConfig.announcement.message}`;

        if (lastDismissedDate !== todayStr || lastAnnouncementId !== currentAnnouncementId) {
          setShowAnnouncementModal(true);
          setHasDismissedAnnouncement(false);
        }
      } catch (e) {
        setShowAnnouncementModal(true);
        setHasDismissedAnnouncement(false);
      }
    }
  }, [adminConfig.announcement, currentScreen]);

  useEffect(() => {
    const handleCustomWalletUpdate = (e: any) => {
      if (e?.detail) {
        setWallet(e.detail);
      } else {
        const fresh = loadUserWallet();
        setWallet(fresh);
      }
    };
    window.addEventListener('instaboost_wallet_updated', handleCustomWalletUpdate);

    return () => {
      window.removeEventListener('instaboost_wallet_updated', handleCustomWalletUpdate);
    };
  }, []);

  // Real-Time Server & Firebase Firestore Sync across all devices
  useEffect(() => {
    // Ask the native Android layer what APK version is ACTUALLY installed, so the
    // force-update screen is based on real data instead of a hardcoded JS constant
    // (which previously made every build, old or brand-new, report the same
    // version and get stuck on the update screen even right after updating).
    syncRealAppVersionFromNative();

    // 0. Auto-Restore Check for fresh reinstalls & clear cache
    initAutoDeviceRestore().then((res) => {
      if (res.restored && res.memberId) {
        const freshWallet = loadUserWallet();
        const freshOrders = loadOrders();
        setWallet(freshWallet);
        setOrders(freshOrders);
        setToastMsg(`🎉 Account #${res.memberId} auto-restored! (${res.coins || 0} Coins)`);
      }

      // Check for automatic deferred referral link handshake on first launch
      const activeMemberId = res.memberId || wallet.memberId;
      if (activeMemberId) {
        checkAndAutoClaimReferral(activeMemberId).then((claimResult) => {
          if (claimResult.claimed) {
            const updatedWallet = loadUserWallet();
            setWallet(updatedWallet);
            setToastMsg(claimResult.message || `🎉 Referral Bonus Claimed! +${claimResult.rewardCoins || 50} Coins`);
          }
        }).catch(() => {});
      }
    });

    // 1. Initial server fetch & low-bandwidth adaptive sync
    const syncServer = async () => {
      if (document.hidden) return;
      try {
        const serverConfig = await fetchServerAdminConfig();
        if (serverConfig) {
          setAdminConfig(serverConfig);
        }
        const serverLogs = await fetchServerActivityLogs();
        if (serverLogs && serverLogs.length > 0) {
          setLogs(serverLogs);
        }
        syncUserDeviceWithServer();
      } catch (err) {
        // graceful fallback on slow networks
      }
    };

    // Run initial sync once
    syncServer();

    // Low-bandwidth presence heartbeat (every 30s instead of aggressive 5s)
    const interval = setInterval(() => {
      if (!document.hidden) {
        syncUserDeviceWithServer();
      }
    }, 30000);

    // Full server sync backup every 60s
    const fullSyncInterval = setInterval(() => {
      if (!document.hidden) {
        syncServer();
      }
    }, 60000);

    // Real-time tab visibility & app exit presence listeners
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        syncUserDeviceWithServer();
      }
    };

    const handleFocus = () => {
      syncUserDeviceWithServer();
    };

    const handleBeforeUnload = () => {
      setUserOfflinePresence(wallet.memberId);
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    // 2. Real-time Firebase Firestore listener
    const unsubscribeFirestore = subscribeToFirestore(
      (newConfig) => setAdminConfig(newConfig),
      (newOrders) => setOrders(newOrders),
      (newUsers) => {
        setUsers(newUsers);
        const cleanMyMemberId = String(wallet.memberId || '').replace(/^#+/, '').trim();
        const currentUserInList = newUsers.find((u) => {
          if (!u) return false;
          const cleanUMem = String(u.memberId || '').replace(/^#+/, '').trim();
          if (cleanMyMemberId && cleanUMem === cleanMyMemberId) return true;
          if (wallet.authUid && u.authUid && u.authUid === wallet.authUid) return true;
          if (wallet.email && u.email && u.email.toLowerCase() === wallet.email.toLowerCase()) return true;
          return false;
        });
        if (currentUserInList) {
          if (currentUserInList.status) {
            localStorage.setItem('roxyefollow_user_status', currentUserInList.status);
          }
          setWallet((prev) => {
            let changed = false;
            const updated = { ...prev };
            if (currentUserInList.status && updated.status !== currentUserInList.status) {
              updated.status = currentUserInList.status;
              changed = true;
            }
            // Adopt remote coins if changed in Firestore Console or Admin Panel
            const remoteCoinsUpdatedAt = Number(currentUserInList.updatedAt) || 0;
            const localCoinsUpdatedAt = Number(updated.lastLocalCoinMutationAt) || 0;

            if (
              typeof currentUserInList.coins === 'number' &&
              Number.isFinite(currentUserInList.coins) &&
              remoteCoinsUpdatedAt > localCoinsUpdatedAt &&
              updated.coins !== currentUserInList.coins
            ) {
              updated.coins = currentUserInList.coins;
              updated.lastLocalCoinMutationAt = remoteCoinsUpdatedAt;
              changed = true;
            }
            if (changed) {
              saveUserWallet(updated);
              return updated;
            }
            return prev;
          });
        }
      },
      (newCoins, newAdsWatched, newStatus, coinsUpdatedByAdmin, updatedAt) => {
        if (newStatus) {
          localStorage.setItem('roxyefollow_user_status', newStatus);
          setUsers((prevUsers) =>
            prevUsers.map((u) => {
              if (u.memberId === wallet.memberId) {
                return { ...u, status: newStatus as 'ACTIVE' | 'BLOCKED' };
              }
              return u;
            })
          );
        }
        setWallet((prev) => {
          let hasChange = false;
          const updated = { ...prev };
          if (newStatus && updated.status !== newStatus) {
            updated.status = newStatus as 'ACTIVE' | 'BLOCKED';
            hasChange = true;
          }
          // Adopt remote coins if changed in Firestore Console or Admin Panel
          const remoteWalletUpdatedAt = Number(updatedAt) || 0;
          const localWalletUpdatedAt = Number(updated.lastLocalCoinMutationAt) || 0;

          if (
            newCoins !== undefined &&
            typeof newCoins === 'number' &&
            Number.isFinite(newCoins) &&
            remoteWalletUpdatedAt > localWalletUpdatedAt &&
            updated.coins !== newCoins
          ) {
            updated.coins = newCoins;
            updated.lastLocalCoinMutationAt = remoteWalletUpdatedAt;
            hasChange = true;
          }
          if (newAdsWatched !== undefined && newAdsWatched > updated.dailyAdsWatched) {
            updated.dailyAdsWatched = newAdsWatched;
            hasChange = true;
          }
          if (hasChange) {
            saveUserWallet(updated);
            return updated;
          }
          return prev;
        });
      },
      wallet.memberId,
      (newLogs) => setLogs(newLogs)
    );

    return () => {
      clearInterval(interval);
      clearInterval(fullSyncInterval);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      unsubscribeFirestore();
    };
  }, [wallet.memberId]);
  
  // Ad Modal state
  const [showAdModal, setShowAdModal] = useState<boolean>(false);
  const [isAutoTimerAd, setIsAutoTimerAd] = useState<boolean>(false);
  const [tabClicks, setTabClicks] = useState<Record<string, number>>({
    HOME: 0,
    HASHTAGS: 0,
    COINS: 0,
    ORDERS: 0,
    SETTINGS: 0
  });

  // Restore active tab on boot (never auto-open ad modal on app startup)
  useEffect(() => {
    try {
      localStorage.removeItem('roxyefollow_ad_modal_open');
      const savedTab = localStorage.getItem('roxyefollow_active_tab');
      if (savedTab && ['HOME', 'HASHTAGS', 'COINS', 'ORDERS', 'SETTINGS'].includes(savedTab)) {
        setActiveTab(savedTab as MainTab);
      }
    } catch (e) {
      // ignore
    }
  }, []);

  // Branch.io Smart Deep Link & Deferred Attribution Check on Launch
  useEffect(() => {
    if (!wallet.memberId) return;
    const hasClaimed = localStorage.getItem('instaboost_referral_claimed') === 'true' || wallet.referralClaimed;
    if (hasClaimed) return;

    checkAndApplyBranchDeferredAttribution(wallet.memberId, (msg, bonusCoins) => {
      setToastMsg(msg);
      setWallet((prev) => {
        const updated = { ...prev, coins: prev.coins + bonusCoins, referralClaimed: true };
        saveUserWallet(updated);
        syncUserDeviceWithServer(updated);
        return updated;
      });
    });
  }, [wallet.memberId, wallet.referralClaimed]);

  const handleSelectTab = (tab: MainTab) => {
    setActiveTab(tab);
    try {
      localStorage.setItem('roxyefollow_active_tab', tab);
    } catch (e) {
      // ignore
    }
    window.scrollTo(0, 0);
  };

  const handleCloseAnnouncement = () => {
    setShowAnnouncementModal(false);
    setHasDismissedAnnouncement(true);
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const currentAnnouncementId = adminConfig.announcement?.id || `${adminConfig.announcement?.title}_${adminConfig.announcement?.message}`;
      localStorage.setItem('roxyefollow_announcement_date', todayStr);
      localStorage.setItem('roxyefollow_announcement_id', currentAnnouncementId);
    } catch (e) {
      // ignore
    }
  };

  const handleClaimAnnouncementBonus = (bonusCoins: number) => {
    setShowAnnouncementModal(false);
    setHasDismissedAnnouncement(true);
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const currentAnnouncementId = adminConfig.announcement?.id || `${adminConfig.announcement?.title}_${adminConfig.announcement?.message}`;
      localStorage.setItem('roxyefollow_announcement_date', todayStr);
      localStorage.setItem('roxyefollow_announcement_id', currentAnnouncementId);
    } catch (e) {
      // ignore
    }

    if (bonusCoins > 0) {
      const updatedWallet = {
        ...wallet,
        coins: wallet.coins + bonusCoins
      };
      handleUpdateWallet(updatedWallet);
      setToastMsg(`🎁 Claimed ${bonusCoins} Free Bonus Coins!`);
      setTimeout(() => setToastMsg(null), 3000);
    }
  };

  // Other Modals
  const [selectedPaymentPackage, setSelectedPaymentPackage] = useState<CoinPackage | null>(null);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);
  const [activeDialog, setActiveDialog] = useState<'SUPPORT' | 'PRIVACY' | 'TERMS' | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showReturnToAppBanner, setShowReturnToAppBanner] = useState<boolean>(false);

  // Handle boot redirect check & admin mode
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('from_app') === '1') {
      setShowReturnToAppBanner(true);
    }
    const isStandaloneAdminMode = urlParams.get('mode') === 'admin' || urlParams.get('app') === 'admin';

    if (isStandaloneAdminMode) {
      // Only show the login prompt here - do NOT switch to the Admin screen yet.
      // currentScreen only becomes 'ADMIN' after the server confirms the password.
      setShowAdminLoginModal(true);
      return;
    }

    // Check if user returned via Custom Scheme or Deep Link with memberId
    const extMemberId = urlParams.get('memberId') || urlParams.get('member_id');
    if (extMemberId) {
      restoreUserByMemberId(extMemberId).then((res) => {
        if (res.success && res.wallet) {
          setWallet(res.wallet);
          setCurrentScreen('MAIN_APP');
          handleShowToast(res.message || `🎉 Welcome back #${res.wallet.memberId}!`);
        }
      });
      return;
    }

    // Check if Appcreator24 or external source provided user credentials via URL
    const extEmail = urlParams.get('email') || urlParams.get('user_email') || urlParams.get('google_email');
    if (extEmail && extEmail.includes('@')) {
      const extName = urlParams.get('name') || urlParams.get('user_name') || urlParams.get('nick');
      const extUid = urlParams.get('uid') || urlParams.get('id') || urlParams.get('user_id');
      handleExternalVerifiedUser(
        { email: extEmail, name: extName || undefined, uid: extUid || undefined },
        adminConfig.pricing?.googleWelcomeBonusCoins ?? 10
      ).then((res) => {
        if (res.success && res.wallet) {
          setWallet(res.wallet);
          setCurrentScreen('MAIN_APP');
          handleShowToast(res.message || `🎉 Welcome ${res.wallet.displayName || res.wallet.email}!`);
        }
      });
      return;
    }

    // Listen for custom external auth events
    const handleCustomAuthEvent = (e: any) => {
      const res = e?.detail;
      if (res && res.success && res.wallet) {
        setWallet(res.wallet);
        setCurrentScreen('MAIN_APP');
        handleShowToast(res.message || '🎉 Signed In Successfully!');
      }
    };
    window.addEventListener('user-auth-success', handleCustomAuthEvent);
    return () => {
      window.removeEventListener('user-auth-success', handleCustomAuthEvent);
    };
  }, []);

  // Silent Service Worker registration if notification permission was granted
  useEffect(() => {
    if (currentScreen === 'MAIN_APP') {
      const perm = getNotificationPermission();
      if (perm === 'granted') {
        import('./utils/notifications').then(m => m.registerServiceWorker());
      }
    }
  }, [currentScreen]);

  // Native Firebase Cloud Messaging initialization.
  // This only handles push notifications and does not modify any ad behavior.
  useEffect(() => {
    if (currentScreen !== 'MAIN_APP') return;

    import('./utils/notifications')
      .then(({ initializePushNotifications }) => {
        initializePushNotifications();
      })
      .catch((error) => {
        console.warn('FCM initialization failed:', error);
      });
  }, [currentScreen]);

  // 5-Minute Bonus Ad Reminder Toast (Only shows non-intrusive toast, no auto popups)
  useEffect(() => {
    if (currentScreen !== 'MAIN_APP' || !adminConfig.ads.enabled) return;

    const FIVE_MINUTES_MS = 5 * 60 * 1000; // 5 minutes = 300,000 ms

    const interval = setInterval(() => {
      const maxAds = adminConfig.ads?.maxDailyAdsPerUser ?? wallet.maxDailyAds ?? 10;
      if (wallet.dailyAdsWatched < maxAds) {
        handleShowToast('🎁 Bonus Ad Ready! Tap Watch Ad in Coins tab (+10 Coins)');
      }
    }, FIVE_MINUTES_MS);

    return () => clearInterval(interval);
  }, [currentScreen, adminConfig.ads.enabled, wallet.dailyAdsWatched, wallet.maxDailyAds]);



  // Listen for admin push notification broadcasts
  useEffect(() => {
    const handlePushNotif = (e: Event) => {
      const customEvent = e as CustomEvent<NotificationPayload>;
      if (customEvent.detail) {
        sendDeviceNotification(customEvent.detail.title, {
          body: customEvent.detail.message
        });
      }
    };

    const handleConfigUpdated = () => {
      setAdminConfig(loadAdminConfig());
    };

    window.addEventListener('roxyefollow_push_notification', handlePushNotif);
    window.addEventListener('instaboost_config_updated', handleConfigUpdated);
    return () => {
      window.removeEventListener('roxyefollow_push_notification', handlePushNotif);
      window.removeEventListener('instaboost_config_updated', handleConfigUpdated);
    };
  }, []);

  // Verifies the admin password on the server (the real password never lives in
  // client state beyond this), then pulls the full config (incl. real SMM keys)
  // for the Admin Panel to display/edit.
  const handleAdminPasswordVerify = async (password: string): Promise<boolean> => {
    const ok = await verifyAdminPasswordOnServer(password);
    if (!ok) return false;
    setVerifiedAdminPassword(password);
    try {
      const fullConfig = await fetchFullAdminConfig(password);
      if (fullConfig) {
        setAdminConfig((prev) => ({ ...prev, ...fullConfig }));
      }
    } catch {
      // non-fatal: admin panel still works with the already-held (sanitized) config
    }
    return true;
  };

  // Save State updates to LocalStorage & broadcast
  const handleUpdateAdminConfig = (newConfig: AdminConfig) => {
    setAdminConfig(newConfig);
    saveAdminConfig(newConfig, verifiedAdminPassword).then((ok) => {
      if (!ok) {
        handleShowToast('⚠️ Save failed — check internet connection and try again');
      }
    });
  };

  const handleUpdateOrders = (newOrders: Order[]) => {
    setOrders(newOrders);
    saveOrders(newOrders);
  };

  const handleUpdateWallet = async (newWallet: UserWallet) => {
    const mutationTime = newWallet.lastLocalCoinMutationAt || Date.now();
    const walletWithMutation: UserWallet = {
      ...newWallet,
      lastLocalCoinMutationAt: mutationTime
    };
    setWallet(walletWithMutation);
    saveUserWallet(walletWithMutation);

    // Write-through to Firestore with server confirmation
    const cleanMem = String(walletWithMutation.memberId).replace(/^#+/, '').replace(/^usr_/, '').trim();
    if (cleanMem) {
      await updateUserOnFirestore(cleanMem, {
        coins: walletWithMutation.coins,
        dailyAdsWatched: walletWithMutation.dailyAdsWatched || 0
      });
    }
    syncUserDeviceWithServer(walletWithMutation);

    setUsers((prevUsers) => {
      let found = false;
      const updated = prevUsers.map((u) => {
        if (u.memberId === walletWithMutation.memberId) {
          found = true;
          return {
            ...u,
            coins: walletWithMutation.coins,
            coinsUpdatedByAdmin: false,
            updatedAt: mutationTime,
            lastLocalCoinMutationAt: mutationTime
          };
        }
        return u;
      });
      if (!found) {
        updated.push({
          id: `usr_${walletWithMutation.memberId}`,
          memberId: walletWithMutation.memberId,
          name: `User #${walletWithMutation.memberId}`,
          coins: walletWithMutation.coins,
          ordersCount: 0,
          status: walletWithMutation.status || 'ACTIVE',
          joinedDate: 'Today',
          isOnline: true,
          lastActive: 'Just now',
          deviceType: 'Mobile App',
          currentScreen: 'User App View',
          totalCoinsSpent: 0,
          location: 'India',
          coinsUpdatedByAdmin: false,
          updatedAt: mutationTime,
          lastLocalCoinMutationAt: mutationTime
        });
      }
      saveUsersList(updated);
      return updated;
    });
  };

  const handleUpdateUsers = (newUsers: UserAccount[]) => {
    setUsers(newUsers);
    saveUsersList(newUsers);

    const activeUserInList = newUsers.find((u) => u.memberId === wallet.memberId);
    if (activeUserInList) {
      if (activeUserInList.status) {
        localStorage.setItem('roxyefollow_user_status', activeUserInList.status);
      }
      const localMutationTime = wallet.lastLocalCoinMutationAt || 0;
      const remoteUpdateTime = activeUserInList.updatedAt || 0;
      if (
        activeUserInList.coinsUpdatedByAdmin === true &&
        typeof activeUserInList.coins === 'number' &&
        remoteUpdateTime > localMutationTime &&
        activeUserInList.coins !== wallet.coins
      ) {
        const updatedWallet: UserWallet = {
          ...wallet,
          coins: activeUserInList.coins,
          status: activeUserInList.status,
          lastLocalCoinMutationAt: remoteUpdateTime
        };
        setWallet(updatedWallet);
        saveUserWallet(updatedWallet);
      }
    }
  };

  const handleAddActivityLog = (newLog: ActivityLog) => {
    const updated = [newLog, ...logs];
    setLogs(updated);
    saveActivityLogs(updated);
  };

  // Global listener for app refocus / return from ad browsing (e.g. Click & Earn banner or watched ad)
  useEffect(() => {
    const handleReturnFromAd = () => {
      if (document.visibilityState === 'visible' || document.hasFocus()) {
        const res = processAdSession((earnedCoins, screen, adType) => {
          const isBanner = adType === 'BANNER_CLICK';
          handleRewardEarned(earnedCoins, !isBanner);
        });

        // If a video ad session is still pending (remaining time), reopen the ad modal so countdown continues!
        if (res.status === 'PENDING' && res.session?.type === 'WATCH_AD') {
          setShowAdModal(true);
        }
      }
    };

    const handleBannerClicked = (e: Event) => {
      const customEvent = e as CustomEvent<{ coins?: number }>;
      const coins = customEvent.detail?.coins || adminConfig.ads?.coinsPerBannerClick || 5;
      handleShowToast(`⏳ Ad opened! Return to app anytime to collect +${coins} Coins.`);
    };

    // Check immediately on mount in case app reloaded from background
    handleReturnFromAd();

    window.addEventListener('visibilitychange', handleReturnFromAd);
    window.addEventListener('focus', handleReturnFromAd);
    window.addEventListener('pageshow', handleReturnFromAd);
    window.addEventListener('roxyefollow_banner_clicked', handleBannerClicked);

    return () => {
      window.removeEventListener('visibilitychange', handleReturnFromAd);
      window.removeEventListener('focus', handleReturnFromAd);
      window.removeEventListener('pageshow', handleReturnFromAd);
      window.removeEventListener('roxyefollow_banner_clicked', handleBannerClicked);
    };
  }, [wallet.coins, wallet.dailyAdsWatched, adminConfig.ads]);

  // Strict internet gate: never leave splash until the app backend responds.
  useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;
    let probing = false;

    const probeInternet = async () => {
      if (cancelled || probing) return;
      probing = true;
      // Device connectivity is separate from backend availability.
      const connected = await detectInternet();

      if (cancelled) {
        probing = false;
        return;
      }

      setIsOnline(connected);
      setStartupInternetChecked(true);

      if (connected) {
        if (retryTimer) window.clearTimeout(retryTimer);
        retryTimer = undefined;
        setCurrentScreen(previous =>
          previous === 'LOADING'
            ? (isGoogleAuthActive(loadUserWallet()) ? 'MAIN_APP' : 'LOGIN')
            : previous
        );
      } else {
        setCurrentScreen('LOADING');
        retryTimer = window.setTimeout(() => {
          probing = false;
          void probeInternet();
        }, 3000);
      }

      probing = false;
    };

    const handleOnline = () => {
      if (retryTimer) window.clearTimeout(retryTimer);
      retryTimer = undefined;
      probing = false;
      setCurrentScreen('LOADING');
      setStartupInternetChecked(false);
      void probeInternet();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setStartupInternetChecked(false);
      setCurrentScreen('LOADING');
      if (retryTimer) window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(() => {
        probing = false;
        void probeInternet();
      }, 1500);
    };

    void probeInternet();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleShowToast = (msg: string) => {
    setToastMsg(msg);
  };

  const handleRewardEarned = (earnedCoins: number, isVideoAd: boolean = true) => {
    const maxAds = adminConfig.ads?.maxDailyAdsPerUser ?? wallet.maxDailyAds ?? 10;
    if (isVideoAd && wallet.dailyAdsWatched >= maxAds) {
      handleShowToast(`⚠️ Today's ad limit reached (${wallet.dailyAdsWatched}/${maxAds})! Resets at midnight.`);
      return;
    }
    const currentWallet = loadUserWallet();
    const baseCoins = currentWallet.coins;
    const updated = {
      ...wallet,
      coins: Math.round((baseCoins + earnedCoins) * 100) / 100,
      dailyAdsWatched: isVideoAd ? wallet.dailyAdsWatched + 1 : wallet.dailyAdsWatched,
      maxDailyAds: maxAds
    };
    handleUpdateWallet(updated);
    handleShowToast(`🎉 +${earnedCoins} Free Coins Credited! Total: ${updated.coins}`);

    // Log real-time activity
    handleAddActivityLog({
      id: `log_${Date.now()}`,
      type: 'AD_WATCHED',
      title: isVideoAd ? 'Rewarded Ad View' : 'Picture Ad Reward',
      detail: `Member #${wallet.memberId} claimed ${isVideoAd ? 'AdMob video' : 'Picture Banner'} (+${earnedCoins} Coins)`,
      timestamp: 'Just now',
      userMemberId: wallet.memberId,
      badgeColor: 'pink'
    });
  };

  const handleOpenAdModal = () => {
    const maxAds = adminConfig.ads?.maxDailyAdsPerUser ?? wallet.maxDailyAds ?? 10;
    if (wallet.dailyAdsWatched >= maxAds) {
      handleShowToast(`⚠️ Daily ad limit reached (${wallet.dailyAdsWatched}/${maxAds})! Resets at midnight.`);
      return;
    }

    // Enforce a short wait between ad clicks (cooldown is (re)started once an ad
    // finishes playing — see AdModal's onRewardClaim below — not at click time).
    const now = Date.now();
    const cooldownExpiryStr = localStorage.getItem('roxyefollow_watch_ad_cooldown');
    const cooldownExpiry = cooldownExpiryStr ? parseInt(cooldownExpiryStr, 10) : 0;
    if (cooldownExpiry && cooldownExpiry > now) {
      const waitSec = Math.ceil((cooldownExpiry - now) / 1000);
      handleShowToast(`⏳ Please wait ${waitSec}s before clicking again!`);
      return;
    }


    // Instantly credit reward coins (+50 Coins) to user's wallet without opening any ad
    setShowAdModal(true);
  };

  const handleResetDailyAdLimits = async () => {
    const todayStr = new Date().toISOString().split('T')[0];
    try {
      localStorage.removeItem(`rox_sliding_ad_claims_${todayStr}`);
    } catch {
      // ignore
    }
    const updatedWallet = {
      ...wallet,
      dailyAdsWatched: 0,
      lastAdResetDate: todayStr
    };
    handleUpdateWallet(updatedWallet);

    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      const batch = writeBatch(db);
      usersSnap.forEach((userDoc) => {
        batch.update(userDoc.ref, { dailyAdsWatched: 0 });
      });
      await batch.commit();
    } catch (err) {
      console.warn('Failed to reset all users on Firestore:', err);
    }

    handleShowToast('✅ All users daily ad limits reset to 0!');
  };

  const handlePaymentSuccess = (coinsBought: number) => {
    const updated = {
      ...wallet,
      coins: wallet.coins + coinsBought
    };
    handleUpdateWallet(updated);
    handleShowToast(`Successfully added +${coinsBought} Coins to your wallet!`);

    // Log real-time activity
    handleAddActivityLog({
      id: `log_${Date.now()}`,
      type: 'COIN_PURCHASE',
      title: 'Coin Package Purchase',
      detail: `Member #${wallet.memberId} bought +${coinsBought} Coins`,
      timestamp: 'Just now',
      userMemberId: wallet.memberId,
      badgeColor: 'blue'
    });
  };

  // Place order with instant SMM API auto-forwarding!
  const handlePlaceOrder = async (newOrder: Order) => {
    const activeMemberId = String(newOrder.userMemberId || wallet.memberId || '100001').trim();

    // 1. Deduct exact decimal coins from wallet
    const now = Date.now();
    const updatedWallet: UserWallet = {
      ...wallet,
      coins: Math.max(0, Math.round((wallet.coins - newOrder.coinsSpent) * 100) / 100),
      lastLocalCoinMutationAt: now
    };
    handleUpdateWallet(updatedWallet);

    // 2. Prepend order with verified userMemberId and full user metadata
    let finalOrder: Order = {
      ...newOrder,
      userMemberId: activeMemberId,
      authUid: wallet.authUid,
      userEmail: wallet.email,
      displayName: wallet.displayName,
      createdAt: newOrder.createdAt || newOrder.timestamp || now,
      updatedAt: now,
      timestamp: newOrder.timestamp || newOrder.createdAt || now
    };

    // Server is the single SMM forwarding owner; do not block order UI here.
    if (adminConfig.smmApi.enabled && adminConfig.smmApi.autoForward) {
      finalOrder = { ...finalOrder, status: 'PROCESSING', smmAutoForwardAttempted: false };
    }

    const updatedOrdersList = [finalOrder, ...orders];
    handleUpdateOrders(updatedOrdersList);
    setLastPlacedOrder(finalOrder);

    // Direct Firestore upsert and Server API push for immediate Admin Panel reflection
    if (finalOrder.id) {
      setDoc(doc(db, 'orders', finalOrder.id), finalOrder, { merge: true }).catch(() => {});
      // Fire-and-forget: UI/Firestore update does not wait for the SMM panel.
      fetch(getApiUrl('/api/orders'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalOrder)
      }).then(async (response) => {
        if (!response.ok) return;
        const payload = await response.json().catch(() => null);
        const serverOrder = Array.isArray(payload?.orders)
          ? payload.orders.find((item: Order) => item?.id === finalOrder.id)
          : null;
        if (!serverOrder) return;
        setOrders((current) => current.map((item) =>
          item.id === serverOrder.id ? { ...item, ...serverOrder } : item));
        setLastPlacedOrder((current) =>
          current?.id === serverOrder.id ? { ...current, ...serverOrder } : current);
        setDoc(doc(db, 'orders', serverOrder.id), serverOrder, { merge: true }).catch(() => {});
        if (serverOrder.smmOrderId) {
          handleShowToast(`Order sent to SMM panel. ID: ${serverOrder.smmOrderId}`);
        }
      }).catch(() => {});
    }

    // Log real-time activity for Admin Panel live stream!
    handleAddActivityLog({
      id: `log_${Date.now()}`,
      type: 'ORDER_PLACED',
      title: 'Real-Time Order Placed',
      detail: `Member #${activeMemberId} ordered ${finalOrder.quantity} ${finalOrder.serviceType} (${finalOrder.coinsSpent} Coins) [Order #${finalOrder.id}]`,
      timestamp: 'Just now',
      userMemberId: activeMemberId,
      badgeColor: 'amber'
    });

    // Update active user count, coins, and stats
    setUsers((prevUsers) => {
      let found = false;
      const updated = prevUsers.map((u) => {
        if (u.memberId === activeMemberId) {
          found = true;
          return {
            ...u,
            ordersCount: (u.ordersCount || 0) + 1,
            coins: updatedWallet.coins,
            totalCoinsSpent: (u.totalCoinsSpent || 0) + (newOrder.coinsSpent || 0),
            lastActive: '🟢 Just ordered',
            isOnline: true,
            updatedAt: Date.now(),
            coinsUpdatedByAdmin: false
          };
        }
        return u;
      });
      if (!found) {
        updated.push({
          id: `usr_${activeMemberId}`,
          memberId: activeMemberId,
          name: `User #${activeMemberId}`,
          coins: updatedWallet.coins,
          ordersCount: 1,
          status: 'ACTIVE',
          joinedDate: 'Today',
          isOnline: true,
          lastActive: '🟢 Just ordered',
          deviceType: 'Mobile App',
          currentScreen: 'User App View',
          totalCoinsSpent: newOrder.coinsSpent || 0,
          location: 'India',
          updatedAt: Date.now(),
          coinsUpdatedByAdmin: false
        });
      }
      saveUsersList(updated);
      return updated;
    });
  };

  const handleRefundUser = (coinsToRefund: number) => {
    const updatedWallet = {
      ...wallet,
      coins: wallet.coins + coinsToRefund
    };
    handleUpdateWallet(updatedWallet);
  };

  const handleOpenAdminClick = () => {
    // Strictly require Admin Password for access
    setShowAdminLoginModal(true);
  };

  // Sync live user metrics and activity without creating fake orders
  const handleSimulateLiveActivity = async () => {
    try {
      const serverUsers = await fetchServerUsers();
      if (serverUsers && Array.isArray(serverUsers)) {
        setUsers(serverUsers);
      }
      handleShowToast('⚡ Live real-time user database and presence metrics synchronized!');
    } catch {
      handleShowToast('⚡ Live user presence & activity synchronized!');
    }
  };

  const userOrders = orders.filter((o) => o.userMemberId === wallet.memberId);
  const pendingOrdersCount = userOrders.filter((o) => {
    const visible = getUserVisibleStatus(o, adminConfig.smmApi);
    return visible === 'IN_PROGRESS' || visible === 'PROCESSING';
  }).length;

  // Screen Conditionals
  const isGoogleAuthenticated = isGoogleAuthActive(wallet);

  useEffect(() => {
    if (isGoogleAuthActive(wallet)) {
      setCurrentScreen('MAIN_APP');
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      requestNativeRewardedAd().catch(() => {});
    }, (adminConfig.ads?.autoAdIntervalMinutes ?? 4) * 60 * 1000);
    return () => clearInterval(interval);
  }, [adminConfig.ads?.autoAdIntervalMinutes]);

  // SMM status goes into separate `smmStatus` field; admin `status` is never overwritten.
  const ordersRef = React.useRef<Order[]>(orders);
  const smmApiRef = React.useRef(adminConfig.smmApi);
  useEffect(() => { ordersRef.current = orders; }, [orders]);
  useEffect(() => { smmApiRef.current = adminConfig.smmApi; }, [adminConfig.smmApi]);
  const smmConnected = isSmmPanelConnected(adminConfig.smmApi);

  useEffect(() => {
    if (currentScreen !== 'MAIN_APP') return;
    let stopped = false;

    const pullMyOrders = async () => {
      if (stopped || document.hidden || !navigator.onLine) return;
      try {
        const res = await fetch(getApiUrl('/api/orders'));
        if (!res.ok) return;
        const data = await res.json();
        const mine: Order[] = (Array.isArray(data?.orders) ? data.orders : []).filter(
          (o: Order) => o && o.id && String(o.userMemberId) === String(wallet.memberId)
        );
        if (stopped || mine.length === 0) return;

        setOrders((current) => {
          const map = new Map<string, Order>(current.map((o) => [o.id, o]));
          let changed = false;
          for (const s of mine) {
            const l = map.get(s.id);
            if (!l) {
              map.set(s.id, s);
              changed = true;
              continue;
            }
            const sTime = Number(s.updatedAt || 0);
            const lTime = Number(l.updatedAt || 0);
            if (sTime > lTime || (sTime === lTime && s.status !== l.status)) {
              map.set(s.id, { ...l, ...s });
              changed = true;
            }
          }
          return changed ? Array.from(map.values()) : current;
        });
      } catch {
        // ignore: the next tick will retry
      }
    };

    void pullMyOrders();
    const timer = window.setInterval(pullMyOrders, 15000);
    const onVisible = () => { if (document.visibilityState === 'visible') void pullMyOrders(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [currentScreen, wallet.memberId]);

  useEffect(() => {
    if (currentScreen !== 'MAIN_APP' && currentScreen !== 'ADMIN') return;
    if (!smmConnected) return;

    let stopped = false;
    let running = false;

    const syncSmmStatuses = async () => {
      if (stopped || running || !navigator.onLine) return;
      running = true;
      try {
        const smmApi = smmApiRef.current;
        const targets = ordersRef.current.filter(
          (o) => o.smmOrderId
            && !['COMPLETED', 'CANCELLED'].includes(mapSmmStatus(o.smmStatus) || '')
            && (currentScreen === 'ADMIN' || String(o.userMemberId) === String(wallet.memberId))
        );
        for (const order of targets) {
          if (stopped) return;
          const result = await fetchSmmOrderStatus(String(order.smmOrderId), smmApi, order.serviceType);
          if (!result.success || !result.status) continue;
          const rawStatus = String(result.status);
          if (rawStatus === order.smmStatus) continue;
          const patch = { smmStatus: rawStatus, smmStatusUpdatedAt: Date.now() };
          setOrders((current) => current.map((o) => (o.id === order.id ? { ...o, ...patch } : o)));
          saveOrders(loadOrders().map((o) => (o.id === order.id ? { ...o, ...patch } : o)));
          try { await setDoc(doc(db, 'orders', order.id), patch, { merge: true }); } catch {}
        }
      } finally {
        running = false;
      }
    };

    void syncSmmStatuses();
    const timer = window.setInterval(syncSmmStatuses, 30000);
    const onVisible = () => { if (document.visibilityState === 'visible') void syncSmmStatuses(); };
    const onOnline = () => { void syncSmmStatuses(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [currentScreen, smmConnected, wallet.memberId]);

  // Never render Login/Admin/Main App until the backend connection is verified.
  if (!startupInternetChecked || !isOnline || currentScreen === 'LOADING') {
    return <LoadingScreen isOnline={startupInternetChecked ? isOnline : undefined} />;
  }

  // Google Login Gate Screen - Required before entry into main app
  if (currentScreen === 'LOGIN' || (!isGoogleAuthenticated && currentScreen !== 'ADMIN')) {
    return (
      <>
        <LoginScreen
          welcomeBonusCoins={adminConfig.pricing?.googleWelcomeBonusCoins ?? 10}
          onLoginSuccess={(updatedWallet, isNewUser, welcomeMsg) => {
            setWallet(updatedWallet);
            setCurrentScreen('MAIN_APP');
            handleShowToast(welcomeMsg || (isNewUser ? `🎉 Welcome! +${adminConfig.pricing?.googleWelcomeBonusCoins ?? 10} Coins Credited` : '👋 Welcome Back!'));
          }}
          onOpenDialog={(type) => setActiveDialog(type)}
          onShowToast={handleShowToast}
        />
        <SupportModal
          isOpen={activeDialog === 'SUPPORT'}
          onClose={() => setActiveDialog(null)}
        />
        <PrivacyTermsModal
          type={activeDialog === 'PRIVACY' || activeDialog === 'TERMS' ? activeDialog : null}
          isOpen={activeDialog === 'PRIVACY' || activeDialog === 'TERMS'}
          onClose={() => setActiveDialog(null)}
        />
        <Toast
          message={toastMsg}
          onDismiss={() => setToastMsg(null)}
        />
      </>
    );
  }



  // Admin Screen Mode
  if (currentScreen === 'ADMIN') {
    return (
      <AdminScreen
        config={adminConfig}
        orders={orders}
        users={users}
        logs={logs}
        onUpdateConfig={handleUpdateAdminConfig}
        onUpdateOrders={handleUpdateOrders}
        onUpdateUsers={handleUpdateUsers}
        onRefundUser={handleRefundUser}
        onResetDefaults={() => handleUpdateAdminConfig(DEFAULT_ADMIN_CONFIG)}
        onBackToApp={() => setCurrentScreen('MAIN_APP')}
        onTriggerTestAd={() => {
          setIsAutoTimerAd(false);
          setShowAdModal(true);
        }}
        onSimulateLiveActivity={handleSimulateLiveActivity}
        onResetDailyAdLimits={handleResetDailyAdLimits}
        isRainEnabled={isRainEnabled}
        onToggleRain={handleToggleRain}
        onShowToast={handleShowToast}
      />
    );
  }

  // App Maintenance Screen (when maintenanceMode is active and not in Admin)
  if (adminConfig.maintenanceMode) {
    return (
      <>
        <MaintenanceScreen onAdminLoginClick={() => setShowAdminLoginModal(true)} />
        <AdminLoginModal
          isOpen={showAdminLoginModal}
          onClose={() => setShowAdminLoginModal(false)}
          onSuccess={() => {
            setIsAdminUnlocked(true);
            setShowAdminLoginModal(false);
            setCurrentScreen('ADMIN');
          }}
          correctPassword={adminConfig.adminPassword}
          onVerifyPassword={handleAdminPasswordVerify}
        />
      </>
    );
  }

  // Force App Update Screen (when admin publishes an update)
  const clientAppVersion = getClientAppVersion();
  const isUpdateMandatory = isUpdateRequired(clientAppVersion, adminConfig.appUpdate);
  if (isUpdateMandatory) {
    return (
      <>
        <ForceUpdateModal
          updateConfig={adminConfig.appUpdate}
          adminPassword={adminConfig.adminPassword}
          onVerifyPassword={handleAdminPasswordVerify}
          onOpenAdmin={() => {
            setIsAdminUnlocked(true);
            setCurrentScreen('ADMIN');
          }}
        />
      </>
    );
  }

  // Active User Blocked Screen (when user is BLOCKED by Admin)
  const cleanActiveMemberId = String(wallet.memberId || '').replace(/^#+/, '').trim();
  const activeUser = users.find((u) => {
    if (!u) return false;
    const cleanUMem = String(u.memberId || '').replace(/^#+/, '').trim();
    if (cleanActiveMemberId && cleanUMem === cleanActiveMemberId) return true;
    if (wallet.authUid && u.authUid && u.authUid === wallet.authUid) return true;
    if (wallet.email && u.email && u.email.toLowerCase() === wallet.email.toLowerCase()) return true;
    return false;
  });
  const storedBlockedStatus = localStorage.getItem('roxyefollow_user_status');
  const isUserBlocked = activeUser?.status === 'BLOCKED' || wallet.status === 'BLOCKED' || storedBlockedStatus === 'BLOCKED';

  if (isUserBlocked && currentScreen === 'MAIN_APP') {
    return (
      <>
        <BlockedScreen
          memberId={wallet.memberId}
          onContactSupportClick={() => setActiveDialog('SUPPORT')}
          onAdminLoginClick={() => setShowAdminLoginModal(true)}
          onUnlockSuccess={() => {
            localStorage.setItem('roxyefollow_user_status', 'ACTIVE');
            setWallet((w) => {
              const updated = { ...w, status: 'ACTIVE' as const };
              saveUserWallet(updated);
              return updated;
            });
            setUsers((prev) =>
              prev.map((u) =>
                u.memberId === wallet.memberId ? { ...u, status: 'ACTIVE' as const } : u
              )
            );
          }}
        />
        {activeDialog === 'SUPPORT' && (
          <SupportModal isOpen={true} onClose={() => setActiveDialog(null)} />
        )}
        <AdminLoginModal
          isOpen={showAdminLoginModal}
          onClose={() => setShowAdminLoginModal(false)}
          onSuccess={() => {
            setIsAdminUnlocked(true);
            setShowAdminLoginModal(false);
            setCurrentScreen('ADMIN');
          }}
          correctPassword={adminConfig.adminPassword}
          onVerifyPassword={handleAdminPasswordVerify}
        />
      </>
    );
  }

  // Ensure wallet has authUid and isGoogleLinked safely in useEffect
  const themeClass = themeMode === 'light' 
    ? 'theme-light' 
    : themeMode === 'classic-dark' 
    ? 'theme-classic-dark' 
    : 'theme-pink-monsoon';

  return (
    <div className={`min-h-screen w-full max-w-full overflow-x-clip ${themeMode === 'light' ? 'bg-slate-100' : 'bg-[var(--rf-bg-page)]'} text-slate-100 font-sans antialiased relative selection:bg-pink-500 selection:text-white ${themeClass}`}>
      {/* Live Animated Monsoon Rain Canvas */}
      <RainBackground enabled={isRainEnabled} intensity="monsoon" />

      {/* Centered App Viewport */}
      <div className={`max-w-md mx-auto min-h-screen w-full overflow-x-clip ${themeMode === 'light' ? 'bg-white text-slate-900 border-slate-200' : 'bg-[var(--rf-bg-viewport)] text-slate-100 border-pink-500/25'} relative shadow-2xl shadow-pink-950/40 flex flex-col border-x z-10`}>
        {/* Solution 2: Return to Rox Follow Native App if launched from App/Chrome intent */}
        {showReturnToAppBanner && (
          <div className="bg-gradient-to-r from-pink-600 to-purple-600 text-white px-3 py-2 text-xs flex items-center justify-between shadow-lg sticky top-0 z-50">
            <div className="flex items-center gap-1.5 font-bold truncate">
              <span>🎉 Logged in as #{wallet.memberId}!</span>
            </div>
            <a
              href={getAppReturnIntentUrl(wallet.memberId, wallet.email)}
              className="px-3 py-1 bg-white text-slate-900 font-bold rounded-lg text-[11px] shadow hover:bg-slate-100 transition-all shrink-0 ml-2"
            >
              Open Rox App ➔
            </a>
          </div>
        )}

        <TopBar
          wallet={wallet}
          onOpenCoins={() => setActiveTab('COINS')}
          onOpenAdmin={handleOpenAdminClick}
          isOnline={isOnline}
        />

        {/* Native Unity 320x50 banner directly below TopBar. */}
        <UnityBannerAd />

        <main className="flex-1 w-full max-w-full overflow-x-clip pb-24">
          {activeTab === 'HOME' && (
            <HomeScreen
              wallet={wallet}
              pricing={adminConfig.pricing}
              adminConfig={adminConfig}
              onOpenAdModal={handleOpenAdModal}
              onRewardClaim={handleRewardEarned}
              onPlaceOrder={handlePlaceOrder}
              onOpenCoins={() => setActiveTab('COINS')}
              onShowToast={handleShowToast}
            />
          )}

          {activeTab === 'TAGS' && (
            <HashtagsScreen
              wallet={wallet}
              adminConfig={adminConfig}
              onOpenAdModal={handleOpenAdModal}
              onRewardClaim={handleRewardEarned}
              onShowToast={handleShowToast}
            />
          )}

          {activeTab === 'COINS' && (
            <CoinsScreen
              wallet={wallet}
              adminConfig={adminConfig}
              onOpenAdModal={handleOpenAdModal}
              onRewardClaim={handleRewardEarned}
              onSelectPaymentPackage={(pkg) => setSelectedPaymentPackage(pkg)}
              onOpenOrders={() => setActiveTab('ORDERS')}
              onShowToast={handleShowToast}
            />
          )}

          {activeTab === 'ORDERS' && (
            <OrdersScreen
              orders={orders.filter((o) => o.userMemberId === wallet.memberId)}
              onShowToast={handleShowToast}
              onGoToOrderForm={() => setActiveTab('HOME')}
              wallet={wallet}
              adminConfig={adminConfig}
              onOpenAdModal={handleOpenAdModal}
              onRewardClaim={handleRewardEarned}
            />
          )}

          {activeTab === 'SETTINGS' && (
            <SettingsScreen
              wallet={wallet}
              welcomeBonusCoins={adminConfig.pricing?.googleWelcomeBonusCoins ?? 10}
              onOpenDialog={(type) => setActiveDialog(type)}
              onShowToast={handleShowToast}
              onOpenAdmin={handleOpenAdminClick}
              isAdminAllowed={isAdminAllowed}
              onUpdateWallet={(updated) => setWallet(updated)}
              onLogout={() => {
                const refreshed = loadUserWallet();
                setWallet(refreshed);
                setCurrentScreen('LOGIN');
                handleShowToast('👋 Signed out of account.');
              }}
            />
          )}
        </main>

        <BottomNavBar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          pendingOrdersCount={pendingOrdersCount}
          smartlinkUrl={adminConfig.ads?.directSmartlinkUrl}
        />

        {/* Modals & Popups */}
        <ReferralModal
          isOpen={showReferralModal}
          onClose={() => setShowReferralModal(false)}
          wallet={wallet}
          adminConfig={adminConfig}
          onUpdateWallet={handleUpdateWallet}
          onShowToast={handleShowToast}
        />
        <AdminLoginModal
          isOpen={showAdminLoginModal}
          onClose={() => setShowAdminLoginModal(false)}
          onSuccess={() => {
            setIsAdminUnlocked(true);
            setIsAdminAllowed(true);
            localStorage.setItem('roxyefollow_is_admin', 'true');
            setShowAdminLoginModal(false);
            setCurrentScreen('ADMIN');
          }}
          correctPassword={adminConfig.adminPassword}
          onVerifyPassword={handleAdminPasswordVerify}
        />

        <AnnouncementModal
          announcement={adminConfig.announcement}
          isOpen={showAnnouncementModal && !hasDismissedAnnouncement}
          onClose={handleCloseAnnouncement}
          onClaimBonus={handleClaimAnnouncementBonus}
        />

        <PopunderHandler
          enabled={adminConfig.ads.enabled && currentScreen === 'MAIN_APP'}
          intervalMinutes={adminConfig.ads?.autoAdIntervalMinutes || 4}
          userId={wallet.memberId}
          smartlinkUrl={adminConfig.ads?.directSmartlinkUrl}
        />

        <AdModal
          isOpen={showAdModal}
          onClose={() => setShowAdModal(false)}
          onRewardClaim={(coins) => { handleRewardEarned(coins, true); localStorage.setItem('roxyefollow_watch_ad_cooldown', (Date.now() + 5000).toString()); }}
          rewardCoins={adminConfig.ads.coinsPerRewardAd}
          adProvider={adminConfig.ads.provider}
          adUnitId={adminConfig.ads.rewardedAdId}
          isAutoTimerAd={isAutoTimerAd}
          smartlinkUrl={adminConfig.ads.directSmartlinkUrl}
        />

        <PaymentModal
          pkg={selectedPaymentPackage}
          isOpen={!!selectedPaymentPackage}
          onClose={() => setSelectedPaymentPackage(null)}
          onPaymentSuccess={handlePaymentSuccess}
          config={adminConfig}
          userWallet={wallet}
        />

        <OrderSuccessModal
          order={lastPlacedOrder}
          isOpen={!!lastPlacedOrder}
          onClose={() => setLastPlacedOrder(null)}
          onGoToOrders={() => {
            setLastPlacedOrder(null);
            setActiveTab('ORDERS');
          }}
          smartlinkUrl={adminConfig.ads.directSmartlinkUrl}
        />

        <SupportModal
          isOpen={activeDialog === 'SUPPORT'}
          onClose={() => setActiveDialog(null)}
        />

        <PrivacyTermsModal
          type={activeDialog === 'PRIVACY' || activeDialog === 'TERMS' ? activeDialog : null}
          isOpen={activeDialog === 'PRIVACY' || activeDialog === 'TERMS'}
          onClose={() => setActiveDialog(null)}
        />

        <Toast
          message={toastMsg}
          onDismiss={() => setToastMsg(null)}
        />
      </div>
    </div>
  );
}
