"use client";

import React, { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';

import { setServerUrl, fetchRouterProfilesAPI, setFirebaseIdToken, fetchAllRoutersStatusAPI } from '@/api';
import { loadServerUrl, RouterConfig, saveConfig } from '@/store';
import RouterSelection from './RouterSelection';
import Header from './Header';
import Sidebar from './Sidebar';
import { ModalProvider } from '@/context/ModalContext';
import { auth, db } from '@/lib/firebase';
import { onIdTokenChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { CheckCircle2, LogOut, Ticket, Server, Layers, Users, Laptop, Settings, Home, Router, Sun, Moon, Plus, ChevronDown, ChevronUp } from 'lucide-react';
import SignIn from './SignIn';


export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const nextRouter = useRouter();
  const [user, setUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isAutoConnecting, setIsAutoConnecting] = useState(true);
  const [isRouterConnected, setIsRouterConnected] = useState(false);
  const [activeRouter, setActiveRouter] = useState<RouterConfig | null>(null);
  const [savedRouters, setSavedRouters] = useState<RouterConfig[]>([]);
  const [wsStatuses, setWsStatuses] = useState<any[]>([]);
  const [isApproved, setIsApproved] = useState<boolean | null>(null);
  const [isApprovalLoading, setIsApprovalLoading] = useState(true);
  const [showProfileModal, setShowProfileModal] = useState(false);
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
    const unsubscribe = onIdTokenChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          const token = await currentUser.getIdToken();
          setFirebaseIdToken(token);
          setUser(currentUser);
        } catch (e) {
          console.error("Error getting ID token", e);
          setFirebaseIdToken(null);
          setUser(null);
        }
      } else {
        setFirebaseIdToken(null);
        setUser(null);
        setIsAutoConnecting(true);
        setIsRouterConnected(false);
        setActiveRouter(null);
      }
      setIsAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setIsApproved(null);
      setIsApprovalLoading(false);
      return;
    }

    setIsApprovalLoading(true);
    
    // Set up snapshot listener on user.email first
    const emailRef = doc(db, 'users', user.email);
    const unsubEmail = onSnapshot(emailRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setIsApproved(data.approved === true);
        setIsApprovalLoading(false);
      } else {
        // Fallback: try UID doc
        const uidRef = doc(db, 'users', user.uid);
        const unsubUid = onSnapshot(uidRef, (uidSnap) => {
          if (uidSnap.exists()) {
            const data = uidSnap.data();
            setIsApproved(data.approved === true);
          } else {
            // Default to false if not found
            setIsApproved(false);
          }
          setIsApprovalLoading(false);
        });
        return () => unsubUid();
      }
    });

    return () => {
      unsubEmail();
    };
  }, [user]);

  useEffect(() => {
    if (!user || !isApproved) return;
    (async () => {
      let storedUrl = typeof window !== 'undefined' ? (localStorage.getItem('@server_url') || '') : '';
      if (!storedUrl || storedUrl === 'https://2a02-4780-7-43e7--1.sslip.io') {
        storedUrl = '';
      }
      setServerUrl(storedUrl);

      let routers: RouterConfig[] = [];
      try {
        const cloudRouters = await fetchRouterProfilesAPI();
        if (cloudRouters && cloudRouters.length > 0) {
          routers = cloudRouters as RouterConfig[];
        }
      } catch (e) {
        console.error("Failed to fetch cloud routers", e);
      }
      setSavedRouters(routers);

      const activeConf = typeof window !== 'undefined' ? localStorage.getItem('@router_config') : null;
      if (activeConf) {
        try {
          const parsed = JSON.parse(activeConf);
          if (parsed) {
            let reconciled = parsed;
            if (routers.length > 0) {
              const matchingProfile = routers.find(r => 
                r.id === parsed.id || 
                (r.name && parsed.name && r.name.toLowerCase() === parsed.name.toLowerCase())
              );
              if (matchingProfile && matchingProfile.id !== parsed.id) {
                console.log(`Reconciling active router ID on startup: ${parsed.id} -> ${matchingProfile.id}`);
                reconciled = { ...parsed, id: matchingProfile.id };
                localStorage.setItem('@router_config', JSON.stringify(reconciled));
               }
            }
            setActiveRouter(reconciled);
            setIsRouterConnected(true);
          }
        } catch (e) { }
      }

      setIsAutoConnecting(false);
    })();
  }, [user, isApproved]);

  // Client-side routing redirects for dedicated Dashboard page
  useEffect(() => {
    if (isAuthLoading || isAutoConnecting) return;

    if (isRouterConnected) {
      if (pathname === '/') {
        nextRouter.push('/vouchers');
      }
    } else {
      if (pathname !== '/' && pathname !== '/register-router') {
        nextRouter.push('/');
      }
    }
  }, [isRouterConnected, isAuthLoading, isAutoConnecting, pathname, nextRouter]);

  // useEffect(() => {
  //   if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  //     navigator.serviceWorker.register('/sw.js')
  //       .then(reg => console.log('SW registered:', reg.scope))
  //       .catch(err => console.error('SW registration failed:', err));
  //   }
  // }, []);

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
            setWsStatuses(statuses);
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
          const token = await auth.currentUser?.getIdToken(true);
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
            setWsStatuses(payload.data);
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
        const reconciledRouter = { ...activeRouter, id: matchingStatus.id };
        setActiveRouter(reconciledRouter);
        if (typeof window !== 'undefined') {
          localStorage.setItem('@router_config', JSON.stringify(reconciledRouter));
        }
        setSavedRouters(prev => prev.map(r => {
          if (r.id === activeRouter.id) {
            return reconciledRouter;
          }
          return r;
        }));
      }
    }
  }, [activeRouter, wsStatuses]);

  // Sync selectedRouterId with activeRouter.id
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (activeRouter?.id) {
        localStorage.setItem('selectedRouterId', activeRouter.id);
      } else if (activeRouter?.name) {
        localStorage.setItem('selectedRouterId', activeRouter.name);
      } else {
        localStorage.removeItem('selectedRouterId');
      }
    }
  }, [activeRouter]);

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
    setSavedRouters(updated);
  };

  const connectRouter = async (router: RouterConfig, useVpn: boolean): Promise<boolean> => {
    let targetRouter = router;
    if (savedRouters.length > 0) {
      const matchingProfile = savedRouters.find(r => 
        r.id === router.id || 
        (r.name && router.name && r.name.toLowerCase() === router.name.toLowerCase())
      );
      if (matchingProfile && matchingProfile.id !== router.id) {
        console.log(`Reconciling connect router ID: ${router.id} -> ${matchingProfile.id}`);
        targetRouter = { ...router, id: matchingProfile.id };
      }
    }

    const targetConfig = { ...targetRouter, useVpn };
    if (typeof window !== 'undefined') {
      localStorage.setItem('@router_config', JSON.stringify(targetConfig));
    }
    setActiveRouter(targetConfig);

    setIsRouterConnected(true);
    setIsAutoConnecting(false);

    setSavedRouters(prev => {
      const updatedList = prev.map(r => r.id === targetRouter.id ? { ...r, useVpn } : r);
      return updatedList;
    });
    return true;
  };

  const disconnectRouter = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('@router_config');
    }
    setActiveRouter(null);
    setIsRouterConnected(false);
    nextRouter.push('/');
  };

  if (isAuthLoading) {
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
          boxSizing: 'border-box'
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
                Verifying session
              </p>
              <p style={{ 
                color: 'var(--text-muted)', 
                fontSize: '11px', 
                fontWeight: '500', 
                margin: 0,
                letterSpacing: '0.1px'
              }}>
                Checking authentication state...
              </p>
            </div>
          </div>
        </div>
      </ModalProvider>
    );
  }

  if (!user) {
    return (
      <ModalProvider>
        <SignIn />
      </ModalProvider>
    );
  }

  if (isApprovalLoading) {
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
          boxSizing: 'border-box'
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
                Verifying permissions
              </p>
              <p style={{ 
                color: 'var(--text-muted)', 
                fontSize: '11px', 
                fontWeight: '500', 
                margin: 0,
                letterSpacing: '0.1px'
              }}>
                Checking admin approval status...
              </p>
            </div>
          </div>
        </div>
      </ModalProvider>
    );
  }

  if (isApproved === false) {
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
          padding: '20px'
        }}>
          <div 
            className="animate-float"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '24px',
              padding: '40px 32px',
              borderRadius: '24px',
              border: '1px solid var(--glass-border)',
              background: 'var(--glass-bg)',
              backdropFilter: 'blur(16px)',
              boxShadow: 'var(--shadow-lg)',
              maxWidth: '400px',
              width: '100%',
              textAlign: 'center'
            }}
          >
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              backgroundColor: 'rgba(245, 158, 11, 0.1)',
              border: '2px dashed var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent)'
            }} className="animate-pulse">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h2 style={{ 
                color: 'var(--foreground)', 
                fontSize: '20px', 
                fontWeight: '800', 
                margin: 0,
                letterSpacing: '-0.3px'
              }}>
                Access Denied
              </h2>
              <p style={{ 
                color: 'var(--text-muted)', 
                fontSize: '13px', 
                lineHeight: '1.5',
                margin: 0 
              }}>
                The account <strong style={{ color: 'var(--foreground)' }}>{user?.email}</strong> is not authorized to access this app.
              </p>
              <p style={{ 
                color: 'var(--text-muted)', 
                fontSize: '12px', 
                lineHeight: '1.5',
                margin: 0,
                marginTop: '4px'
              }}>
                If you believe this is a mistake, please contact the administrator to request access approval.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
              <a
                href={`https://wa.me/249966626693?text=${encodeURIComponent(`Hello, I'm requesting access approval for my account:\nEmail: ${user?.email}\n\nPlease approve my account to access the MIKMAN management app.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(37, 211, 102, 0.12)',
                  color: '#25d366',
                  border: '1px solid rgba(37, 211, 102, 0.3)',
                  padding: '12px',
                  borderRadius: '12px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  textDecoration: 'none',
                  boxSizing: 'border-box'
                }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="#25d366"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                Request Access via WhatsApp
              </a>

              <button
                onClick={() => {
                  signOut(auth).then(() => {
                    setIsApproved(null);
                  });
                }}
                className="btn-primary"
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  color: '#ef4444',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  padding: '12px',
                  borderRadius: '12px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <LogOut size={16} />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </ModalProvider>
    );
  }

  if (isAutoConnecting) {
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
          boxSizing: 'border-box'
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
                Loading configurations
              </p>
              <p style={{ 
                color: 'var(--text-muted)', 
                fontSize: '11px', 
                fontWeight: '500', 
                margin: 0,
                letterSpacing: '0.1px'
              }}>
                Establishing secure connection to VPS...
              </p>
            </div>
          </div>
        </div>
      </ModalProvider>
    );
  }

  return (
    <ModalProvider>
      <div className="layout-container" style={{ display: 'flex', height: '100dvh', backgroundColor: 'var(--background)', overflow: 'hidden' }}>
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
        />
        
        <div className="layout-content-wrapper" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', position: 'relative' }}>
          <Header
            activeRouter={activeRouter}
            isConnected={isRouterConnected ? isConnected : false}
            resources={isRouterConnected ? resources : null}
            health={isRouterConnected ? health : null}
            onDisconnect={disconnectRouter}
            user={user}
            onProfileClick={() => setShowProfileModal(true)}
            onMenuToggle={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            isMobileMenuOpen={isMobileMenuOpen}
            theme={theme}
            toggleTheme={toggleTheme}
          />
          
          <main className="layout-main" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="layout-page-inner" style={{ width: '100%', maxWidth: !isRouterConnected && pathname !== '/register-router' ? '1280px' : '1000px', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', transition: 'max-width 0.2s' }}>
              <div className="layout-page-content" style={{ width: '100%', maxWidth: !isRouterConnected && pathname !== '/register-router' ? '1200px' : '720px', flex: 1, display: 'flex', flexDirection: 'column', transition: 'max-width 0.2s' }}>
                {!isRouterConnected && pathname !== '/register-router' ? (
                  <RouterSelection
                    savedRouters={savedRouters}
                    wsStatuses={wsStatuses}
                    onConnectRouter={connectRouter}
                    onUpdateSavedRouters={updateSavedRouters}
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
              />
            </div>
          </div>
        )}

        {showProfileModal && user && (
          <div className="modal-overlay" onClick={() => setShowProfileModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ padding: '24px', position: 'relative' }}>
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

                <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--glass-border)', margin: '8px 0' }} />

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
                    Sign Out
                  </h2>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', margin: 0, lineHeight: '1.5' }}>
                    Are you sure you want to sign out of your MIKMAN account?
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
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      setShowLogoutConfirm(false);
                      setIsLoggingOut(true);
                      try {
                        await signOut(auth);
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
                    Sign Out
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
                Signing out...
              </div>
            </div>
          </div>
        )}
      </div>
    </ModalProvider>
  );
}
