"use client";

import React, { useState, useEffect, useLayoutEffect } from 'react';
import { usePathname, useRouter, useParams } from 'next/navigation';
import useSWR from 'swr';

import { setServerUrl, fetchRouterProfilesAPI, setSupabaseIdToken, fetchAllRoutersStatusAPI, registerUserAPI } from '@/api';
import { RouterConfig } from '@/store';
import Header from './Header';
import Sidebar from './Sidebar';
import { ModalProvider } from '@/context/ModalContext';
import { supabase } from '@/lib/supabase';
import LogoutConfirmModal from './LogoutConfirmModal';
import LoadingScreen from './LoadingScreen';
import { useLanguage } from '@/context/LanguageContext';

export default function DashboardClientLayout({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const nextRouter = useRouter();
  const params = useParams();
  const routerId = params?.routerId as string | undefined;

  const [user, setUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [routerStatuses, setRouterStatuses] = useState<any[]>([]);
  const [cachedRouters, setCachedRouters] = useState<any[] | undefined>(undefined);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Sync state values from localStorage before first paint
  useLayoutEffect(() => {
    try {
      const storedUserData = localStorage.getItem('@user_data');
    } catch {}
    try {
      const stored = localStorage.getItem('@cached_routers_list');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) setCachedRouters(parsed);
      }
    } catch {}
    try {
      const storedStatuses = localStorage.getItem('@cached_router_statuses');
      if (storedStatuses) {
        const parsed = JSON.parse(storedStatuses);
        if (Array.isArray(parsed) && parsed.length > 0) setRouterStatuses(parsed);
      }
    } catch {}
  }, []);

  // Fetch router profiles list
  const { data: routersList, error: routersError, mutate: mutateRouters } = useSWR(
    user ? 'router-profiles' : null,
    fetchRouterProfilesAPI,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      fallbackData: cachedRouters,
    }
  );

  const savedRouters = routersList || [];

  // Active router selection is determined by URL param `routerId`
  const activeRouter = savedRouters.find(r => 
    r.id === routerId || 
    (r.name && routerId && r.name.toLowerCase() === routerId.toLowerCase())
  ) || null;

  const isRouterConnected = !!activeRouter;

  // Sync routerId parameter with localStorage 'selectedRouterId' for retro-compatibility
  useEffect(() => {
    if (routerId) {
      localStorage.setItem('selectedRouterId', routerId);
    }
  }, [routerId]);

  // Restore state: Redirect to /[routerId] if on root / page but there is a saved router ID in localStorage
  useEffect(() => {
    if (pathname === '/') {
      const storedRouterId = localStorage.getItem('selectedRouterId');
      if (storedRouterId && storedRouterId !== 'null' && storedRouterId !== 'undefined') {
        nextRouter.push(`/${storedRouterId}`);
      }
    }
  }, [pathname, nextRouter]);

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

  // Auth session tracking
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        try {
          const token = session.access_token;
          setSupabaseIdToken(token);
          setUser(session.user);

          if (event === 'SIGNED_IN') {
            registerUserAPI().catch(err => console.warn('[Auth] Auto-register call failed:', err));
          }
        } catch (e) {
          console.error("Error setting Supabase token", e);
          setSupabaseIdToken(null);
          setUser(null);
        }
      } else {
        setSupabaseIdToken(null);
        setUser(null);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('@user_approved');
          localStorage.removeItem('@user_data');
          localStorage.removeItem('@cached_routers_list');
          localStorage.removeItem('@cached_router_statuses');
          localStorage.removeItem('selectedRouterId');
        }
      }
      setIsAuthLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Set local server URL setting
  useEffect(() => {
    if (!user) return;
    let storedUrl = typeof window !== 'undefined' ? (localStorage.getItem('@server_url') || '') : '';
    if (!storedUrl || storedUrl === 'https://2a02-4780-7-43e7--1.sslip.io') {
      storedUrl = '';
    }
    setServerUrl(storedUrl);
  }, [user]);

  const updateRouterStatuses = (statuses: any[]) => {
    setRouterStatuses(statuses);
    try { localStorage.setItem('@cached_router_statuses', JSON.stringify(statuses)); } catch {}
  };

  // Poll all router statuses for connection lists/sidebar indicators
  useEffect(() => {
    if (!user) return;

    let pollingInterval: any = null;

    const startPolling = () => {
      if (pollingInterval) return;
      const poll = async () => {
        try {
          const statuses = await fetchAllRoutersStatusAPI();
          if (statuses) {
            updateRouterStatuses(statuses);
          }
        } catch (e) {
          console.error("HTTP status polling error:", e);
        }
      };
      poll();
      pollingInterval = setInterval(poll, 30000);
    };

    startPolling();

    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [user]);

  // Sync profiles list to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && routersList && routersList.length > 0) {
      localStorage.setItem('@cached_routers_list', JSON.stringify(routersList));
    }
  }, [routersList]);

  // Reconciliation for selected router
  const activeRouterStatusData = routerStatuses.find(r => r.id === activeRouter?.id);
  const isConnected = activeRouterStatusData?.status === 'online';
  const resources = isConnected ? {
    uptime: activeRouterStatusData.uptime,
    'cpu-load': activeRouterStatusData.cpuLoad,
    'free-memory': activeRouterStatusData.freeMemory,
    'total-memory': activeRouterStatusData.totalMemory,
    'router-time': activeRouterStatusData.routerTime,
  } : null;
  const health = isConnected ? activeRouterStatusData.health : null;

  const updateSavedRouters = (updated: RouterConfig[]) => {
    mutateRouters(updated, false);
  };

  const connectRouter = async (router: RouterConfig): Promise<boolean> => {
    let targetRouterId = router.id || '';
    if (savedRouters.length > 0) {
      const matchingProfile = savedRouters.find(r => 
        r.id === router.id || 
        (r.name && router.name && r.name.toLowerCase() === router.name.toLowerCase())
      );
      if (matchingProfile && matchingProfile.id !== router.id) {
        targetRouterId = matchingProfile.id || '';
      }
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem('selectedRouterId', targetRouterId);
    }
    nextRouter.push(`/${targetRouterId}`);
    return true;
  };

  const disconnectRouter = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('selectedRouterId');
      localStorage.removeItem('@router_config');
    }
    nextRouter.push('/');
  };

  if (isAuthLoading) {
    return <LoadingScreen loadingTitle={t('common.verifyingSession')} loadingSubtitle={t('common.checkingAuthState')} />;
  }

  return (
    <ModalProvider>
      <div className="layout-container" style={{ display: 'flex', height: '100vh', backgroundColor: 'var(--background)', overflow: 'hidden' }}>
        {user && (
          <Sidebar 
            activeRouter={activeRouter}
            savedRouters={savedRouters}
            isConnected={isConnected}
            onConnectRouter={connectRouter}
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
                {children}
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
                onConnectRouter={connectRouter}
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
