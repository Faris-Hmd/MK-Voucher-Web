"use client";

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';

import { setServerUrl, fetchRouterProfilesAPI, setSupabaseIdToken, fetchAllRoutersStatusAPI, registerUserAPI } from '@/api';
import { loadServerUrl, RouterConfig, saveConfig } from '@/store';
import RouterSelection from './RouterSelection';
import Header from './Header';
import Sidebar from './Sidebar';
import { ModalProvider } from '@/context/ModalContext';
import { supabase } from '@/lib/supabase';
import { CheckCircle2, LogOut, Ticket, Server, Layers, Users, Laptop, Settings, Home, Router, Sun, Moon, Plus, ChevronDown, ChevronUp, Lock, AlertCircle } from 'lucide-react';
import LoadingScreen from './LoadingScreen';
import LogoutConfirmModal from './LogoutConfirmModal';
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mobileTelemetryExpanded, setMobileTelemetryExpanded] = useState(true);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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
          setSupabaseIdToken(token);
          setUser(session.user);

          // Auto-register on first login (idempotent — safe to call every time)
          if (event === 'SIGNED_IN') {
            registerUserAPI().catch(err => console.warn('[Auth] Auto-register call failed:', err));
          }
        } catch (e) {
          console.error("Error setting Supabase token", e);
          setSupabaseIdToken(null);
          setUser(null);
        }
      } else {
        // Session expired or logged out — clear all cached auth data
        setSupabaseIdToken(null);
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

  // Global auth routing redirects
  useEffect(() => {
    if (isAuthLoading || isApprovalLoading) return;

    if (!user) {
      if (pathname !== '/login') {
        nextRouter.push('/login');
      }
    } else {
      if (isApproved === false) {
        if (pathname !== '/unapproved') {
          nextRouter.push('/unapproved');
        }
      } else if (isApproved === true) {
        if (pathname === '/login' || pathname === '/unapproved') {
          nextRouter.push('/');
        } else {
          // Normal router routing:
          const hasSelectedRouter = !!selectedRouterId;
          if (!hasSelectedRouter) {
            if (pathname !== '/' && pathname !== '/register-router' && pathname !== '/account') {
              nextRouter.push('/');
            }
          }
        }
      }
    }
  }, [user, isApproved, isAuthLoading, isApprovalLoading, selectedRouterId, pathname, nextRouter]);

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
  // Supabase validates the session silently; if invalid it clears cache & redirects.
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

  const isAuthPage = pathname === '/login' || pathname === '/unapproved';

  if (showLoadingScreen && !isAuthPage) {
    return <LoadingScreen loadingTitle={loadingTitle} loadingSubtitle={loadingSubtitle} />;
  }

  if (isAuthPage) {
    return (
      <ModalProvider>
        {children}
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

        {showLogoutConfirm && (
          <LogoutConfirmModal
            onClose={() => setShowLogoutConfirm(false)}
            t={t}
            onConfirm={async () => {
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
          />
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
      </div>
    </ModalProvider>
  );
}
