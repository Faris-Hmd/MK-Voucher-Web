"use client";

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';

import { setServerUrl, fetchRouterProfilesAPI, setFirebaseIdToken, fetchAllRoutersStatusAPI, registerUserAPI } from '@/api';
import { loadServerUrl, RouterConfig, saveConfig } from '@/store';
import RouterSelection from './RouterSelection';
import Header from './Header';
import Sidebar from './Sidebar';
import { ModalProvider } from '@/context/ModalContext';
import { supabase } from '@/lib/supabase';
import { CheckCircle2, LogOut, Ticket, Server, Layers, Users, Laptop, Settings, Home, Router, Sun, Moon, Plus, ChevronDown, ChevronUp, Lock, AlertCircle } from 'lucide-react';
import SignIn from './SignIn';
import { useLanguage } from '@/context/LanguageContext';
import useSWR from 'swr';


export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const nextRouter = useRouter();
  const [user, setUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isAutoConnecting, setIsAutoConnecting] = useState(true);
  const [wsStatuses, setWsStatuses] = useState<any[]>([]);

  // hasCachedSession: set synchronously before first paint via useLayoutEffect.
  // Prevents the loading screen from ever showing for returning users.
  const [hasCachedSession, setHasCachedSession] = useState(false);
  const [isApproved, setIsApproved] = useState<boolean | null>(null);
  const [isApprovalLoading, setIsApprovalLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const [cachedRouters, setCachedRouters] = useState<any[] | undefined>(undefined);
  const [selectedQuota, setSelectedQuota] = useState<string>('free');
  const [selectedDuration, setSelectedDuration] = useState<string>('1m');

  // useLayoutEffect: runs synchronously on the client BEFORE the browser paints.
  // SSR and initial hydration both see the safe defaults above (no mismatch).
  // This single effect reads all cached values and triggers one batched re-render
  // before paint — so returning users never see the loading screen.
  useEffect(() => {
    if (userData?.quota) {
      setSelectedQuota(userData.quota);
    }
  }, [userData?.quota]);

  useLayoutEffect(() => {
    const storedApproved = localStorage.getItem('@user_approved');
    if (storedApproved !== null) {
      setHasCachedSession(true);
      setIsApproved(storedApproved === 'true');
      setIsApprovalLoading(false);
    }
    try {
      const storedUserData = localStorage.getItem('@user_data');
      if (storedUserData) setUserData(JSON.parse(storedUserData));
    } catch {}
    try {
      const stored = localStorage.getItem('@cached_routers_list');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) setCachedRouters(parsed);
      }
    } catch {}
    // Restore last-known router statuses so the router doesn't flash "offline"
    // while the WebSocket reconnects after a page refresh.
    try {
      const storedStatuses = localStorage.getItem('@cached_ws_statuses');
      if (storedStatuses) {
        const parsed = JSON.parse(storedStatuses);
        if (Array.isArray(parsed) && parsed.length > 0) setWsStatuses(parsed);
      }
    } catch {}
    const storedRouterId = localStorage.getItem('selectedRouterId');
    if (storedRouterId) setSelectedRouterId(storedRouterId);
  }, []);

  const { data: routersList, error: routersError, mutate: mutateRouters } = useSWR(
    user && isApproved ? 'router-profiles' : null,
    fetchRouterProfilesAPI,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      fallbackData: cachedRouters,
    }
  );

  const savedRouters = routersList || [];
  const isRoutersLoading = !!user && isApproved === true && !routersList && !routersError;
  const isCurrentlyConnecting = isAutoConnecting || isRoutersLoading;

  // Initialize selectedRouterId from localStorage so app renders with correct router immediately
  const [selectedRouterId, setSelectedRouterId] = useState<string | null>(null);

  const activeRouter = savedRouters.find(r => 
    r.id === selectedRouterId || 
    (r.name && selectedRouterId && r.name.toLowerCase() === selectedRouterId.toLowerCase())
  ) || null;

  const isRouterConnected = !!activeRouter;
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mobileTelemetryExpanded, setMobileTelemetryExpanded] = useState(true);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showPasswordWarning, setShowPasswordWarning] = useState(false);

  useEffect(() => {
    if (user && userData && userData.hasPassword === false) {
      const dismissed = sessionStorage.getItem('dismissedPasswordWarning');
      if (!dismissed) {
        setShowPasswordWarning(true);
      }
    } else {
      setShowPasswordWarning(false);
    }
  }, [user, userData]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('@saved_routers');
      const storedTheme = localStorage.getItem('@theme') as 'dark' | 'light';
      if (storedTheme) {
        setTheme(storedTheme);
        if (storedTheme === 'light') {
          document.documentElement.setAttribute('data-theme', 'light');
        } else {
          document.documentElement.removeAttribute('data-theme');
        }
      }
      const storedMobileTelemetry = localStorage.getItem('@mobile_telemetry_expanded');
      if (storedMobileTelemetry !== null) {
        setMobileTelemetryExpanded(storedMobileTelemetry === 'true');
      }

      // NOTE: isApproved, isApprovalLoading, userData, and cachedRouters are now
      // initialized via lazy useState so localStorage is read synchronously on first
      // render. No need to set them again here.
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('@theme', newTheme);
      if (newTheme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    }
  };

  const toggleMobileTelemetry = () => {
    const nextState = !mobileTelemetryExpanded;
    setMobileTelemetryExpanded(nextState);
    if (typeof window !== 'undefined') {
      localStorage.setItem('@mobile_telemetry_expanded', String(nextState));
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        try {
          const token = session.access_token;
          setFirebaseIdToken(token);
          setUser(session.user);

          // Auto-register on first login (idempotent — safe to call every time)
          if (event === 'SIGNED_IN') {
            registerUserAPI().catch(err => console.warn('[Auth] Auto-register call failed:', err));
          }
        } catch (e) {
          console.error("Error setting Supabase token", e);
          setFirebaseIdToken(null);
          setUser(null);
        }
      } else {
        // Session expired or logged out — clear all cached auth data
        setFirebaseIdToken(null);
        setUser(null);
        setIsAutoConnecting(true);
        setSelectedRouterId(null);
        setIsApproved(null);
        setIsApprovalLoading(false);
        setHasCachedSession(false);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('@user_approved');
          localStorage.removeItem('@user_data');
          localStorage.removeItem('@cached_routers_list');
          localStorage.removeItem('@cached_ws_statuses');
          localStorage.removeItem('selectedRouterId');
        }
      }
      setIsAuthLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setIsApproved(null);
      setIsApprovalLoading(false);
      setUserData(null);
      return;
    }

    // Only set loading if we don't have a cached approval status yet
    if (isApproved === null) {
      setIsApprovalLoading(true);
    }

    // Poll user approval status from the server (which queries Supabase users table)
    // We can't use Supabase Realtime here since the users table is service-role only.
    // The server's /api/me endpoint (or we check via the 403 response on profile fetch)
    // is a simpler approach: try fetching profiles — if 403, user is not approved.
    const checkApproval = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const res = await fetch('/api/routers/profiles', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'x-api-key': process.env.NEXT_PUBLIC_API_SECRET_KEY || 'mk-voucher-secret-2026'
          },
          cache: 'no-store'
        });

        if (res.status === 403) {
          const body = await res.json().catch(() => ({}));
          const defaultDoc = {
            uid: user.id,
            email: (user.email || '').toLowerCase().trim(),
            name: user.user_metadata?.full_name || user.email?.split('@')[0] || '',
            approved: false,
            expiresAt: null,
            maxRouters: 1,
            quota: 'free'
          };
          setUserData((prev: any) => prev || defaultDoc);
          setIsApproved(false);
          setIsApprovalLoading(false);
        } else if (res.ok) {
          // Parse the { profiles, userData } response to get real quota/expiry data
          const body = await res.json().catch(() => ({}));
          const serverUserData = body.userData;
          if (serverUserData) {
            setUserData({
              uid: user.id,
              email: serverUserData.email || user.email,
              name: serverUserData.name || user.user_metadata?.full_name || user.email?.split('@')[0] || '',
              approved: true,
              expiresAt: serverUserData.expiresAt || null,
              maxRouters: serverUserData.maxRouters || 1,
              quota: serverUserData.quota || 'free',
              hasPassword: serverUserData.hasPassword || false,
            });
          } else {
            // Fallback if userData missing from response
            setUserData((prev: any) => prev || {
              uid: user.id,
              email: user.email,
              name: user.user_metadata?.full_name || user.email?.split('@')[0] || '',
              approved: true,
              quota: 'free',
              maxRouters: 1
            });
          }
          setIsApproved(true);
          setIsApprovalLoading(false);
        } else {
          // Any other error (401, 500) — treat as unapproved for safety
          setIsApproved(false);
          setIsApprovalLoading(false);
        }
      } catch (err) {
        console.error('Error checking approval status:', err);
        setIsApproved(false);
        setIsApprovalLoading(false);
      }
    };

    checkApproval();

    // Re-check every 2 minutes while the user is logged in
    const interval = setInterval(checkApproval, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, [user]);

  // Sync state values to localStorage for subsecond refreshes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (isApproved !== null) {
        localStorage.setItem('@user_approved', String(isApproved));
      } else {
        localStorage.removeItem('@user_approved');
      }
    }
  }, [isApproved]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (userData) {
        localStorage.setItem('@user_data', JSON.stringify(userData));
      } else {
        localStorage.removeItem('@user_data');
      }
    }
  }, [userData]);

  useEffect(() => {
    if (typeof window !== 'undefined' && routersList && routersList.length > 0) {
      localStorage.setItem('@cached_routers_list', JSON.stringify(routersList));
    }
  }, [routersList]);

  useEffect(() => {
    if (!user || !isApproved) return;
    let storedUrl = typeof window !== 'undefined' ? (localStorage.getItem('@server_url') || '') : '';
    if (!storedUrl || storedUrl === 'https://2a02-4780-7-43e7--1.sslip.io') {
      storedUrl = '';
    }
    setServerUrl(storedUrl);

    if (typeof window !== 'undefined') {
      setSelectedRouterId(localStorage.getItem('selectedRouterId'));
    }

    setIsAutoConnecting(false);
  }, [user, isApproved]);

  // Client-side routing redirects for dedicated Dashboard page
  useEffect(() => {
    if (isAuthLoading || isCurrentlyConnecting) return;

    const hasSelectedRouter = !!selectedRouterId;
    if (!hasSelectedRouter) {
      if (pathname !== '/' && pathname !== '/register-router' && pathname !== '/account') {
        nextRouter.push('/');
      }
    }
  }, [selectedRouterId, isAuthLoading, isCurrentlyConnecting, pathname, nextRouter]);

  // useEffect(() => {
  //   if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  //     navigator.serviceWorker.register('/sw.js')
  //       .then(reg => console.log('SW registered:', reg.scope))
  //       .catch(err => console.error('SW registration failed:', err));
  //   }
  // }, []);

  // Helper: update wsStatuses and persist to localStorage so next page load
  // restores last-known status before WebSocket reconnects (prevents offline flash).
  const updateWsStatuses = (statuses: any[]) => {
    setWsStatuses(statuses);
    try { localStorage.setItem('@cached_ws_statuses', JSON.stringify(statuses)); } catch {}
  };

  useEffect(() => {
    if (!user || !isApproved) return;

    let ws: WebSocket;
    let reconnectTimeout: any;
    let pollingInterval: any = null;
    let isWsConnected = false;
    let wsAttempts = 0;

    const startPolling = () => {
      if (pollingInterval) return;
      const poll = async () => {
        try {
          const statuses = await fetchAllRoutersStatusAPI();
          if (statuses) {
            updateWsStatuses(statuses);
          }
        } catch (e) {
          console.error("HTTP status polling error:", e);
        }
      };
      poll();
      pollingInterval = setInterval(poll, 15000);
    };

    const stopPolling = () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
        pollingInterval = null;
      }
    };

    const connectWs = () => {
      const storedUrl = typeof window !== 'undefined' ? (localStorage.getItem('@server_url') || '') : '';
      let wsUrl = 'wss://2a02-4780-7-43e7--1.sslip.io/ws';
      if (storedUrl && !storedUrl.startsWith('/') && storedUrl !== 'https://2a02-4780-7-43e7--1.sslip.io') {
        wsUrl = storedUrl.replace(/^http/, 'ws') + '/ws';
      }

      if (wsAttempts > 0 && wsUrl === 'wss://2a02-4780-7-43e7--1.sslip.io/ws') {
        wsUrl = 'wss://187-127-234-201.nip.io/ws';
      }

      ws = new WebSocket(wsUrl);
      
      ws.onopen = async () => {
        isWsConnected = true;
        wsAttempts = 0;
        stopPolling();
        try {
          const { data: { session } } = await supabase.auth.getSession();
          const token = session?.access_token;
          if (token) {
            ws.send(JSON.stringify({ type: 'auth', token }));
          }
        } catch (e) {
          console.error("Failed to send WebSocket auth token:", e);
        }
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'status_update') {
            updateWsStatuses(payload.data);
          }
        } catch (e) { }
      };

      ws.onclose = () => {
        isWsConnected = false;
        wsAttempts++;
        startPolling();
        reconnectTimeout = setTimeout(connectWs, 5000);
      };

      ws.onerror = () => {
        isWsConnected = false;
        wsAttempts++;
        startPolling();
      };
    };

    startPolling();
    connectWs();

    return () => {
      clearTimeout(reconnectTimeout);
      stopPolling();
      if (ws) ws.close();
    };
  }, [user, isApproved]);

  // Dynamic reconciliation effect when wsStatuses or activeRouter changes
  useEffect(() => {
    if (activeRouter && wsStatuses.length > 0) {
      const matchingStatus = wsStatuses.find(status => {
        if (status.id === activeRouter.id) return true;
        const nameMatch = status.name && activeRouter.name && status.name.toLowerCase() === activeRouter.name.toLowerCase();
        return nameMatch;
      });

      if (matchingStatus && matchingStatus.id !== activeRouter.id) {
        console.log(`Reconciling active router ID from WebSocket: ${activeRouter.id} -> ${matchingStatus.id}`);
        if (typeof window !== 'undefined') {
          localStorage.setItem('selectedRouterId', matchingStatus.id);
        }
        setSelectedRouterId(matchingStatus.id);
      }
    }
  }, [activeRouter, wsStatuses]);

  // Sync selectedRouterId with resolved activeRouter.id if it's currently using the name
  useEffect(() => {
    if (activeRouter && activeRouter.id && selectedRouterId !== activeRouter.id) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('selectedRouterId', activeRouter.id);
      }
      setSelectedRouterId(activeRouter.id);
    }
  }, [activeRouter, selectedRouterId]);

  const activeRouterWsData = wsStatuses.find(r => r.id === activeRouter?.id);
  const isConnected = activeRouterWsData?.status === 'online';
  const resources = isConnected ? {
    uptime: activeRouterWsData.uptime,
    'cpu-load': activeRouterWsData.cpuLoad,
    'free-memory': activeRouterWsData.freeMemory,
    'total-memory': activeRouterWsData.totalMemory,
    'router-time': activeRouterWsData.routerTime,
  } : null;
  const health = isConnected ? activeRouterWsData.health : null;

  const updateSavedRouters = (updated: RouterConfig[]) => {
    mutateRouters(updated, false);
  };

  const connectRouter = async (router: RouterConfig, useVpn: boolean): Promise<boolean> => {
    let targetRouterId = router.id || '';
    if (savedRouters.length > 0) {
      const matchingProfile = savedRouters.find(r => 
        r.id === router.id || 
        (r.name && router.name && r.name.toLowerCase() === router.name.toLowerCase())
      );
      if (matchingProfile && matchingProfile.id !== router.id) {
        console.log(`Reconciling connect router ID: ${router.id} -> ${matchingProfile.id}`);
        targetRouterId = matchingProfile.id || '';
      }
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem('selectedRouterId', targetRouterId);
    }
    setSelectedRouterId(targetRouterId);
    setIsAutoConnecting(false);
    mutateRouters();
    return true;
  };

  const disconnectRouter = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('selectedRouterId');
      localStorage.removeItem('@router_config');
    }
    setSelectedRouterId(null);
    nextRouter.push('/');
  };

  // For returning users (hasCachedSession), skip the loading screen entirely.
  // Firebase validates the session silently; if invalid it clears cache & redirects.
  const showLoadingScreen = !hasCachedSession && (
    isAuthLoading || (!!user && isApprovalLoading) || (!!user && isApproved === true && isCurrentlyConnecting && !routersList)
  );

  let loadingTitle = t('common.verifyingSession');
  let loadingSubtitle = t('common.checkingAuthState');

  if (isAuthLoading) {
    loadingTitle = t('common.verifyingSession');
    loadingSubtitle = t('common.checkingAuthState');
  } else if (user && isApprovalLoading) {
    loadingTitle = t('common.verifyingPermissions');
    loadingSubtitle = t('common.checkingApproval');
  } else if (user && isApproved && isCurrentlyConnecting) {
    loadingTitle = t('common.loadingConfigs');
    loadingSubtitle = t('common.establishingVps');
  }

  if (showLoadingScreen) {
    return (
      <ModalProvider>
        <div style={{ 
          flex: 1, 
          display: 'flex', 
          flexDirection: 'column', 
          backgroundColor: 'var(--background)', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '100dvh',
          padding: '20px',
          boxSizing: 'border-box',
        }}>
          <div 
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '24px',
              padding: '40px',
              borderRadius: '24px',
              border: '1px solid var(--glass-border)',
              background: 'var(--glass-bg)',
              backdropFilter: 'blur(16px)',
              boxShadow: 'var(--shadow-lg)',
              maxWidth: '360px',
              width: '100%',
              textAlign: 'center',
              boxSizing: 'border-box'
            }}
          >
            {/* App Logo & Branding */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                backgroundColor: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 20px rgba(var(--primary-rgb), 0.4)'
              }}>
                <Ticket size={28} color="#fff" style={{ transform: 'rotate(-45deg)' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <h1 style={{ fontSize: '20px', fontWeight: '850', color: 'var(--foreground)', margin: 0, letterSpacing: '-0.6px' }}>
                  MIKMAN
                </h1>
                <p style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '1px', margin: 0 }}>
                  Cloud Hotspot Manager
                </p>
              </div>
            </div>

            {/* Premium Progress / Loading Bar */}
            <div style={{ 
              width: '100%', 
              height: '4px', 
              backgroundColor: 'var(--secondary)', 
              borderRadius: '2px', 
              overflow: 'hidden',
              position: 'relative'
            }}>
              <style>{`
                @keyframes loading-bar-animation {
                  0% { left: -50%; }
                  50% { left: 100%; }
                  100% { left: -50%; }
                }
              `}</style>
              <div 
                style={{
                  position: 'absolute',
                  height: '100%',
                  width: '50%',
                  backgroundColor: 'var(--primary)',
                  borderRadius: '2px',
                  animation: 'loading-bar-animation 1.5s infinite ease-in-out'
                }}
              />
            </div>

            {/* Glowing Dot & Text */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <p style={{ 
                color: 'var(--foreground)', 
                fontSize: '13.5px', 
                fontWeight: '700', 
                margin: 0,
                letterSpacing: '0.1px'
              }}>
                {loadingTitle}
              </p>
              <p style={{ 
                color: 'var(--text-muted)', 
                fontSize: '11px', 
                fontWeight: '500', 
                margin: 0,
                letterSpacing: '0.1px'
              }}>
                {loadingSubtitle}
              </p>
            </div>
          </div>
        </div>
      </ModalProvider>
    );
  }

  // For cached sessions: don't show SignIn while Firebase is still resolving.
  // isAuthLoading becomes false once onIdTokenChanged fires.
  if (!user && !hasCachedSession) {
    return (
      <ModalProvider>
        <SignIn />
      </ModalProvider>
    );
  }

  if (!user && hasCachedSession && !isAuthLoading) {
    // Firebase resolved with no user — session was invalid, cache already cleared
    return (
      <ModalProvider>
        <SignIn />
      </ModalProvider>
    );
  }

  if (isApproved === false) {
    const expiresAt = userData?.expiresAt;
    let isExpired = false;
    if (expiresAt) {
      const expiresAtDate = expiresAt.seconds 
        ? new Date(expiresAt.seconds * 1000) 
        : new Date(expiresAt);
      isExpired = expiresAtDate <= new Date();
    }

    const isFree = selectedQuota === 'free';
    const durationText = isFree 
      ? '1 Month' 
      : selectedDuration === '1m' ? '1 Month'
      : selectedDuration === '3m' ? '3 Months'
      : selectedDuration === '6m' ? '6 Months'
      : selectedDuration === '12m' ? '12 Months'
      : '1 Month';

    const activeQuota = selectedQuota;
    const quotaText = 
      activeQuota === 'free' ? 'Free Trial (1 Router Limit)' :
      activeQuota === 'quota1' ? 'Quota 1 (10 Routers Limit)' :
      activeQuota === 'quota2' ? 'Quota 2 (20 Routers Limit)' :
      activeQuota === 'custom' ? `Custom (${userData?.maxRouters || 1} Routers Limit)` :
      `Quota: ${activeQuota}`;

    const waMessage = isExpired 
      ? `Hello, my subscription has expired for my account:\nEmail: ${user?.email}\nPlan: ${quotaText}\nDuration: ${durationText}\n\nPlease renew my subscription to access the MIKMAN management app.`
      : `Hello, I'm requesting access approval for my account:\nEmail: ${user?.email}\nRequested Plan: ${quotaText}\nRequested Duration: ${durationText}\n\nPlease approve my account to access the MIKMAN management app.`;

    return (
      <ModalProvider>
        <div style={{ 
          flex: 1, 
          display: 'flex', 
          flexDirection: 'column', 
          backgroundColor: '#f1f5f9',
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '100dvh',
          padding: '20px'
        }}>
          <div 
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '20px',
              padding: '36px 32px',
              borderRadius: '24px',
              border: '1px solid rgba(0, 0, 0, 0.06)',
              background: '#ffffff',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.05), 0 10px 10px -5px rgba(0, 0, 0, 0.02)',
              maxWidth: '380px',
              width: '100%',
              textAlign: 'center',
              boxSizing: 'border-box'
            }}
          >
            {/* App Logo & Branding */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: '#3b82f6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
              }}>
                <Ticket size={24} color="#fff" style={{ transform: 'rotate(-45deg)' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <h1 style={{ fontSize: '18px', fontWeight: '850', color: '#0f172a', margin: 0, letterSpacing: '-0.5px' }}>
                  MIKMAN
                </h1>
                <p style={{ fontSize: '9.5px', color: '#64748b', fontWeight: '750', textTransform: 'uppercase', letterSpacing: '0.8px', margin: 0 }}>
                  Cloud Hotspot Manager
                </p>
              </div>
            </div>

            {/* Divider */}
            <div style={{ width: '100%', height: '1px', backgroundColor: '#e2e8f0' }} />

            {/* Alert Status Icon */}
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: isExpired ? 'rgba(239, 68, 68, 0.08)' : 'rgba(245, 158, 11, 0.08)',
              border: '2px dashed ' + (isExpired ? '#ef4444' : '#f59e0b'),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isExpired ? '#ef4444' : '#f59e0b'
            }}>
              {isExpired ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
              <h2 style={{ 
                color: '#0f172a', 
                fontSize: '19px', 
                fontWeight: '850', 
                margin: 0,
                letterSpacing: '-0.3px'
              }}>
                {isExpired ? 'Subscription Expired' : 'Access Pending'}
              </h2>

              <p style={{ 
                color: '#64748b', 
                fontSize: '12.5px', 
                lineHeight: '1.5',
                margin: '0 0 4px 0'
              }}>
                {isExpired 
                  ? `Your subscription for ${user?.email} has expired. Select a plan below to request renewal.`
                  : `Select your preferred plan and duration to request access approval for ${user?.email}.`
                }
              </p>

              {/* Plan Selection */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', marginTop: '6px' }}>
                <span style={{ fontSize: '10.5px', color: '#475569', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.6px', textAlign: 'left' }}>
                  1. Select Plan:
                </span>
                <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                  {[
                    { id: 'free', label: 'Free Trial', desc: '1 Router' },
                    { id: 'quota1', label: 'Quota 1', desc: '10 Routers' },
                    { id: 'quota2', label: 'Quota 2', desc: '20 Routers' }
                  ].map(p => {
                    const isSel = selectedQuota === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedQuota(p.id);
                          if (p.id === 'free') {
                            setSelectedDuration('1m');
                          }
                        }}
                        style={{
                          flex: 1,
                          padding: '10px 4px',
                          borderRadius: '12px',
                          border: '1.5px solid ' + (isSel ? '#3b82f6' : '#cbd5e1'),
                          backgroundColor: isSel ? 'rgba(59, 130, 246, 0.06)' : '#f8fafc',
                          color: isSel ? '#2563eb' : '#64748b',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '2px',
                          transition: 'all 0.15s ease',
                          boxSizing: 'border-box'
                        }}
                      >
                        <span style={{ fontSize: '12px', fontWeight: '800' }}>{p.label}</span>
                        <span style={{ fontSize: '9px', opacity: 0.8 }}>{p.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Duration Selection */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', marginTop: '10px', marginBottom: '8px' }}>
                <span style={{ fontSize: '10.5px', color: '#475569', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.6px', textAlign: 'left' }}>
                  2. Select Duration:
                </span>
                <div style={{ display: 'flex', gap: '6px', width: '100%' }}>
                  {[
                    { id: '1m', label: '1 Month' },
                    { id: '3m', label: '3 Months' },
                    { id: '6m', label: '6 Months' },
                    { id: '12m', label: '12 Months' }
                  ].map(d => {
                    const isSel = selectedDuration === d.id;
                    const isDisabled = selectedQuota === 'free' && d.id !== '1m';
                    return (
                      <button
                        key={d.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => setSelectedDuration(d.id)}
                        style={{
                          flex: 1,
                          padding: '8px 2px',
                          borderRadius: '10px',
                          border: '1.5px solid ' + (isSel ? '#3b82f6' : '#cbd5e1'),
                          backgroundColor: isSel 
                            ? 'rgba(59, 130, 246, 0.06)' 
                            : isDisabled ? '#f1f5f9' : '#f8fafc',
                          color: isSel 
                            ? '#2563eb' 
                            : isDisabled ? '#cbd5e1' : '#64748b',
                          cursor: isDisabled ? 'not-allowed' : 'pointer',
                          fontSize: '11px',
                          fontWeight: '700',
                          opacity: isDisabled ? 0.5 : 1,
                          transition: 'all 0.15s ease',
                          boxSizing: 'border-box'
                        }}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
              <a
                href={`https://wa.me/249966626693?text=${encodeURIComponent(waMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  width: '100%',
                  backgroundColor: '#25d366',
                  color: '#ffffff',
                  border: 'none',
                  padding: '12px',
                  borderRadius: '12px',
                  fontSize: '14.5px',
                  fontWeight: '750',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  textDecoration: 'none',
                  boxShadow: '0 4px 12px rgba(37, 211, 102, 0.2)',
                  transition: 'all 0.15s ease',
                  boxSizing: 'border-box'
                }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163A11.867 11.867 0 0 1 1.63 11.97C1.63 5.37 6.963.037 13.567.037c3.197 0 6.202 1.244 8.46 3.504a11.905 11.905 0 0 1 3.503 8.473c-.005 6.6-5.339 11.933-11.94 11.933-2 0-3.963-.5-5.71-1.45L0 24zM6.643 19.16l.363.216A9.92 9.92 0 0 0 12.03 20.8c5.44 0 9.873-4.432 9.876-9.875 0-2.637-1.026-5.11-2.89-6.982a9.905 9.905 0 0 0-6.987-2.906c-5.447 0-9.88 4.437-9.884 9.88 0 1.71.47 3.376 1.353 4.881l.22.378-1.002 3.655 3.738-.98zm9.957-5.01c-.274-.136-1.62-.8-1.873-.892-.253-.092-.437-.138-.62.137-.183.275-.71 0-.893 1.096-.183.184-.366.207-.64.07-.274-.137-1.157-.427-2.204-1.36-.814-.725-1.364-1.622-1.523-1.896-.16-.274-.017-.423.12-.559.124-.122.274-.32.411-.48.138-.16.183-.275.275-.458.092-.183.046-.344-.023-.48-.069-.138-.62-1.492-.85-2.042-.224-.54-.474-.467-.65-.476-.169-.009-.362-.01-.555-.01s-.51.072-.776.366c-.266.293-1.016 1.007-1.016 2.457 0 1.45 1.054 2.85 1.2 3.048.147.198 2.075 3.17 5.027 4.444.703.303 1.25.485 1.678.62.705.224 1.347.193 1.854.118.566-.084 1.62-.663 1.85-1.3.23-.637.23-1.183.16-1.3-.07-.116-.252-.183-.526-.32z"/></svg>
                Send Request via WhatsApp
              </a>

              <button
                onClick={() => {
                  supabase.auth.signOut().then(() => {
                    setIsApproved(null);
                  });
                }}
                style={{
                  width: '100%',
                  backgroundColor: '#f1f5f9',
                  color: '#64748b',
                  border: '1.5px solid #e2e8f0',
                  padding: '11px',
                  borderRadius: '12px',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease',
                  boxSizing: 'border-box'
                }}
              >
                <LogOut size={15} />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </ModalProvider>
    );
  }


  return (
    <ModalProvider>
      <div className="layout-container" style={{ display: 'flex', height: '100dvh', backgroundColor: 'var(--background)', overflow: 'hidden' }}>
        {user && (
          <Sidebar 
            activeRouter={activeRouter}
            savedRouters={savedRouters}
            isConnected={isConnected}
            onConnectRouter={(router) => connectRouter(router, router.useVpn !== false)}
            theme={theme}
            toggleTheme={toggleTheme}
            isRouterConnected={isRouterConnected}
            onDisconnect={disconnectRouter}
            user={user}
            onSignOutRequest={() => setShowLogoutConfirm(true)}
            onProfileClick={() => nextRouter.push('/account')}
          />
        )}
        
        <div className="layout-content-wrapper" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', position: 'relative' }}>
          <Header
            activeRouter={activeRouter}
            isConnected={isRouterConnected ? isConnected : false}
            resources={isRouterConnected ? resources : null}
            health={isRouterConnected ? health : null}
            onDisconnect={disconnectRouter}
            user={user}
            userData={userData}
            onProfileClick={() => nextRouter.push('/account')}
            onMenuToggle={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            isMobileMenuOpen={isMobileMenuOpen}
            theme={theme}
            toggleTheme={toggleTheme}
          />
          
          <main className="layout-main" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="layout-page-inner" style={{ 
              width: '100%', 
              maxWidth: '1200px', 
              flex: 1, 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
            }}>
              <div className="layout-page-content" style={{ 
                width: '100%', 
                maxWidth: '1200px', 
                flex: 1, 
                display: 'flex', 
                flexDirection: 'column', 
              }}>
                {!isRouterConnected && pathname !== '/register-router' && pathname !== '/account' ? (
                  <RouterSelection
                    savedRouters={savedRouters}
                    wsStatuses={wsStatuses}
                    onConnectRouter={connectRouter}
                    onUpdateSavedRouters={updateSavedRouters}
                    userData={userData}
                  />
                ) : (
                  children
                )}
              </div>
            </div>
          </main>
        </div>

        {isMobileMenuOpen && (
          <div 
            className="mobile-nav modal-overlay" 
            style={{ 
              position: 'fixed', 
              top: 0, 
              left: 0, 
              width: '100vw', 
              height: '100vh', 
              backgroundColor: 'rgba(0, 0, 0, 0.4)', 
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              zIndex: 1000,
              display: 'flex',
              justifyContent: 'flex-start',
              alignItems: 'stretch'
            }}
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <div 
              style={{
                width: '280px',
                height: '100%',
                backgroundColor: 'var(--card-bg)',
                borderRight: '1px solid var(--glass-border)',
                padding: '0',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 0 20px rgba(0, 0, 0, 0.3)'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <Sidebar 
                activeRouter={activeRouter}
                savedRouters={savedRouters}
                isConnected={isConnected}
                onConnectRouter={(router) => connectRouter(router, router.useVpn !== false)}
                theme={theme}
                toggleTheme={toggleTheme}
                isRouterConnected={isRouterConnected}
                onDisconnect={disconnectRouter}
                user={user}
                isMobile={true}
                onClose={() => setIsMobileMenuOpen(false)}
                onSignOutRequest={() => {
                  setIsMobileMenuOpen(false);
                  setShowLogoutConfirm(true);
                }}
                onProfileClick={() => nextRouter.push('/account')}
              />
            </div>
          </div>
        )}

        {showProfileModal && user && (
          <div className="modal-overlay" onClick={() => setShowProfileModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ padding: '24px', position: 'relative', maxWidth: '400px', width: '100%', boxSizing: 'border-box' }}>
              <button
                onClick={() => setShowProfileModal(false)}
                style={{
                  position: 'absolute',
                  top: '12px',
                  right: '16px',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  fontSize: '20px',
                  cursor: 'pointer',
                  padding: '4px',
                  lineHeight: 1
                }}
              >
                &times;
              </button>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
                {/* Profile Avatar */}
                <div style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '50%',
                  overflow: 'hidden',
                  border: '3px solid var(--primary)',
                  boxShadow: '0 4px 12px rgba(var(--primary-rgb), 0.2)',
                  backgroundColor: 'var(--card-bg)'
                }}>
                  {user.photoURL ? (
                    <img 
                      src={user.photoURL} 
                      alt="Profile" 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div style={{ width: '100%', height: '100%', backgroundColor: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '28px', fontWeight: 'bold' }}>
                      {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
                    </div>
                  )}
                </div>

                {/* User Info */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: 'var(--foreground)' }}>
                    {user.displayName || 'Network Admin'}
                  </h3>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    {user.email}
                  </span>
                </div>

                {/* Approve Sign / Checkmark Badge */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '20px',
                  backgroundColor: 'rgba(34, 197, 94, 0.12)',
                  border: '1px solid rgba(34, 197, 94, 0.2)'
                }}>
                  <CheckCircle2 size={14} color="#22c55e" />
                  <span style={{ fontSize: '12px', fontWeight: '700', color: '#22c55e' }}>
                    Approved Admin
                  </span>
                </div>

                {/* Account details section */}
                <style>{`
                  @keyframes skeleton-pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.4; }
                  }
                `}</style>
                <div style={{
                  width: '100%',
                  backgroundColor: 'var(--secondary)',
                  border: '1px solid var(--glass-border)',
                  borderRadius: '12px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  textAlign: 'left',
                  boxSizing: 'border-box'
                }}>
                  <h4 style={{ margin: 0, fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                    Account Metadata
                  </h4>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {/* Subscription Plan — from userData cache, shows instantly */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Subscription Plan</span>
                      <span style={{ fontSize: '12px', color: 'var(--foreground)', fontWeight: '600' }}>
                        {(() => {
                          const quota = userData?.quota;
                          const maxRouters = userData?.maxRouters;
                          if (quota === 'free') return 'Free Trial';
                          if (quota === 'quota1') return 'Quota 1 (10R)';
                          if (quota === 'quota2') return 'Quota 2 (20R)';
                          if (maxRouters) return `Custom (${maxRouters}R)`;
                          return 'Free';
                        })()}
                      </span>
                    </div>

                    {/* Expiry / Days Left — from userData cache, shows instantly */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Remaining Days</span>
                      <span style={{ 
                        fontSize: '12px', 
                        color: userData?.expiresAt 
                          ? (() => {
                              const expiresAt = userData.expiresAt;
                              try {
                                const expiresAtDate = expiresAt.seconds 
                                  ? new Date(expiresAt.seconds * 1000) 
                                  : new Date(expiresAt);
                                const diffTime = expiresAtDate.getTime() - Date.now();
                                const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                                return days > 3 ? 'var(--primary)' : 'var(--danger)';
                              } catch (e) {
                                return 'var(--danger)';
                              }
                            })()
                          : '#22c55e', 
                        fontWeight: '750' 
                      }}>
                        {userData?.expiresAt 
                          ? (() => {
                              const expiresAt = userData.expiresAt;
                              try {
                                const expiresAtDate = expiresAt.seconds 
                                  ? new Date(expiresAt.seconds * 1000) 
                                  : new Date(expiresAt);
                                const diffTime = expiresAtDate.getTime() - Date.now();
                                const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                                return days > 0 ? `${days} days left` : 'Expired';
                              } catch (e) {
                                return 'Expired';
                              }
                            })()
                          : 'Lifetime'}
                      </span>
                    </div>

                    {/* User UID — needs Firebase user, show skeleton while loading */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Account ID</span>
                      {user
                        ? <span style={{ fontSize: '11.5px', fontFamily: 'monospace', color: 'var(--foreground)', fontWeight: '600' }} title={user.uid}>
                            {user.uid.substring(0, 6)}...{user.uid.substring(user.uid.length - 6)}
                          </span>
                        : <span style={{ width: '100px', height: '14px', borderRadius: '4px', backgroundColor: 'var(--glass-border)', animation: 'skeleton-pulse 1.4s ease-in-out infinite' }} />
                      }
                    </div>

                    {/* Email Verification status — needs Firebase user */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Email Status</span>
                      {user
                        ? <span style={{
                            fontSize: '11px',
                            fontWeight: '700',
                            color: user.emailVerified ? '#22c55e' : '#ef4444',
                            backgroundColor: user.emailVerified ? 'rgba(34, 197, 94, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            border: '1px solid ' + (user.emailVerified ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)')
                          }}>
                            {user.emailVerified ? 'Verified' : 'Unverified'}
                          </span>
                        : <span style={{ width: '60px', height: '20px', borderRadius: '6px', backgroundColor: 'var(--glass-border)', animation: 'skeleton-pulse 1.4s ease-in-out infinite' }} />
                      }
                    </div>

                    {/* Sign-in Provider — needs Firebase user */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Sign-in Provider</span>
                      {user
                        ? <span style={{ fontSize: '12px', color: 'var(--foreground)', fontWeight: '600', textTransform: 'capitalize' }}>
                            {user.providerData?.[0]?.providerId?.replace('.com', '') ?? '—'}
                          </span>
                        : <span style={{ width: '70px', height: '14px', borderRadius: '4px', backgroundColor: 'var(--glass-border)', animation: 'skeleton-pulse 1.4s ease-in-out infinite' }} />
                      }
                    </div>

                    {/* Created Date — needs Firebase user */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Joined Date</span>
                      {user
                        ? <span style={{ fontSize: '12px', color: 'var(--foreground)', fontWeight: '600' }}>
                            {user.metadata?.creationTime
                              ? new Date(user.metadata.creationTime).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
                              : '—'}
                          </span>
                        : <span style={{ width: '80px', height: '14px', borderRadius: '4px', backgroundColor: 'var(--glass-border)', animation: 'skeleton-pulse 1.4s ease-in-out infinite' }} />
                      }
                    </div>

                    {/* Last Login Date — needs Firebase user */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Last Login</span>
                      {user
                        ? <span style={{ fontSize: '12px', color: 'var(--foreground)', fontWeight: '600' }}>
                            {user.metadata?.lastSignInTime
                              ? new Date(user.metadata.lastSignInTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
                              : '—'}
                          </span>
                        : <span style={{ width: '110px', height: '14px', borderRadius: '4px', backgroundColor: 'var(--glass-border)', animation: 'skeleton-pulse 1.4s ease-in-out infinite' }} />
                      }
                    </div>
                  </div>
                </div>

                <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--glass-border)', margin: '4px 0' }} />

                {/* Sign Out Button */}
                <button
                  onClick={() => {
                    setShowProfileModal(false);
                    setShowLogoutConfirm(true);
                  }}
                  className="btn-primary"
                  style={{
                    width: '100%',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    color: '#ef4444',
                    border: '1px solid rgba(239, 68, 68, 0.2)',
                    padding: '10px',
                    borderRadius: '10px',
                    fontSize: '14px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.15)'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'}
                >
                  <LogOut size={16} />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Custom Logout Confirmation Modal */}
        {showLogoutConfirm && (
          <div className="modal-overlay" onClick={() => setShowLogoutConfirm(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ padding: '24px', maxWidth: '380px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ef4444'
                }}>
                  <LogOut size={28} />
                </div>
                <div>
                  <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--foreground)', margin: '0 0 8px 0' }}>
                    {t('account.signOutConfirmTitle')}
                  </h2>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', margin: 0, lineHeight: '1.5' }}>
                    {t('account.signOutConfirmDesc')}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '10px', width: '100%', marginTop: '8px' }}>
                  <button
                    onClick={() => setShowLogoutConfirm(false)}
                    style={{
                      flex: 1,
                      padding: '10px',
                      borderRadius: '8px',
                      backgroundColor: 'transparent',
                      border: '1px solid var(--glass-border)',
                      color: 'var(--foreground)',
                      fontWeight: '600',
                      cursor: 'pointer',
                      fontSize: '13px',
                      transition: 'background-color 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--secondary)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    onClick={async () => {
                      setShowLogoutConfirm(false);
                      setIsLoggingOut(true);
                      try {
                        await supabase.auth.signOut();
                      } catch (e) {
                        console.error(e);
                      } finally {
                        setIsLoggingOut(false);
                      }
                    }}
                    style={{
                      flex: 1,
                      padding: '10px',
                      borderRadius: '8px',
                      backgroundColor: '#ef4444',
                      border: 'none',
                      color: '#fff',
                      fontWeight: '600',
                      cursor: 'pointer',
                      fontSize: '13px',
                      transition: 'opacity 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                  >
                    {t('account.signOutBtn')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Blocking Loading Overlay */}
        {isLoggingOut && (
          <div className="modal-overlay" style={{ zIndex: 2000, pointerEvents: 'all' }}>
            <div 
              style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                gap: '16px',
                padding: '32px',
                borderRadius: '16px',
                background: 'var(--glass-bg)',
                border: '1px solid var(--glass-border)',
                backdropFilter: 'blur(16px)',
                boxShadow: 'var(--shadow-lg)'
              }}
            >
              <div 
                className="spinner" 
                style={{ 
                  width: '40px', 
                  height: '40px', 
                  border: '3px solid var(--secondary)', 
                  borderTop: '3px solid var(--primary)', 
                  borderRadius: '50%'
                }} 
              />
              <div style={{ color: 'var(--foreground)', fontWeight: '700', fontSize: '15px', letterSpacing: '0.5px' }}>
                {t('common.signingOut')}
              </div>
            </div>
          </div>
        )}

        {/* Unset Password Warning Modal */}
        {showPasswordWarning && (
          <div className="modal-overlay" onClick={() => {
            setShowPasswordWarning(false);
            sessionStorage.setItem('dismissedPasswordWarning', 'true');
          }}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ padding: '24px', maxWidth: '380px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f59e0b'
                }}>
                  <Lock size={28} />
                </div>
                <div>
                  <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--foreground)', margin: '0 0 8px 0' }}>
                    {t('account.unsetPasswordWarningTitle')}
                  </h2>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', margin: 0, lineHeight: '1.5' }}>
                    {t('account.unsetPasswordWarningDesc')}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '10px', width: '100%', marginTop: '8px' }}>
                  <button
                    onClick={() => {
                      setShowPasswordWarning(false);
                      sessionStorage.setItem('dismissedPasswordWarning', 'true');
                    }}
                    style={{
                      flex: 1,
                      padding: '10px',
                      borderRadius: '8px',
                      backgroundColor: 'transparent',
                      border: '1px solid var(--glass-border)',
                      color: 'var(--foreground)',
                      fontWeight: '600',
                      cursor: 'pointer',
                      fontSize: '13px',
                      transition: 'background-color 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--secondary)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    {t('account.unsetPasswordWarningLaterBtn')}
                  </button>
                  <button
                    onClick={() => {
                      setShowPasswordWarning(false);
                      sessionStorage.setItem('dismissedPasswordWarning', 'true');
                      nextRouter.push('/account');
                    }}
                    style={{
                      flex: 1,
                      padding: '10px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--primary)',
                      border: 'none',
                      color: '#fff',
                      fontWeight: '600',
                      cursor: 'pointer',
                      fontSize: '13px',
                      transition: 'opacity 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                  >
                    {t('account.unsetPasswordWarningSetBtn')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ModalProvider>
  );
}
