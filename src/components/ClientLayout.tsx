"use client";

import React, { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

import { setServerUrl, fetchRouterProfilesAPI } from '@/api';
import { loadServerUrl, RouterConfig, saveConfig } from '@/store';
import RouterSelection from './RouterSelection';
import Header from './Header';
import BottomNav from './BottomNav';
import { ModalProvider } from '@/context/ModalContext';


export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isAutoConnecting, setIsAutoConnecting] = useState(true);
  const [isRouterConnected, setIsRouterConnected] = useState(false);
  const [activeRouter, setActiveRouter] = useState<RouterConfig | null>(null);
  const [savedRouters, setSavedRouters] = useState<RouterConfig[]>([]);
  const [wsStatuses, setWsStatuses] = useState<any[]>([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('@saved_routers');
      const storedTheme = localStorage.getItem('@theme');
      if (storedTheme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    }
  }, []);

  useEffect(() => {
    (async () => {
      const storedUrl = typeof window !== 'undefined' ? (localStorage.getItem('@server_url') || 'https://2a02-4780-7-43e7--1.sslip.io') : 'https://2a02-4780-7-43e7--1.sslip.io';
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
  }, []);

  // useEffect(() => {
  //   if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  //     navigator.serviceWorker.register('/sw.js')
  //       .then(reg => console.log('SW registered:', reg.scope))
  //       .catch(err => console.error('SW registration failed:', err));
  //   }
  // }, []);

  useEffect(() => {
    let ws: WebSocket;
    let reconnectTimeout: any;

    const connectWs = () => {
      const storedUrl = typeof window !== 'undefined' ? (localStorage.getItem('@server_url') || 'https://2a02-4780-7-43e7--1.sslip.io') : 'https://2a02-4780-7-43e7--1.sslip.io';
      let wsUrl = 'wss://2a02-4780-7-43e7--1.sslip.io/ws';
      if (!storedUrl.startsWith('/')) {
        wsUrl = storedUrl.replace(/^http/, 'ws') + '/ws';
      }

      ws = new WebSocket(wsUrl);
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'status_update') {
            setWsStatuses(payload.data);
          }
        } catch (e) { }
      };
      ws.onclose = () => {
        reconnectTimeout = setTimeout(connectWs, 5000);
      };
    };

    connectWs();
    return () => {
      clearTimeout(reconnectTimeout);
      if (ws) ws.close();
    };
  }, []);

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
  };

  if (isAutoConnecting) {
    return (
      <ModalProvider>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--background)', justifyContent: 'center', alignItems: 'center', gap: '15px', height: '100dvh' }}>
          <p style={{ color: 'var(--foreground)', fontSize: '13px', fontWeight: '700' }}>Loading your router configurations...</p>
        </div>
      </ModalProvider>
    );
  }

  if (!isRouterConnected) {
    if (pathname === '/register-router') {
      return (
        <ModalProvider>
          <main style={{ minHeight: '100dvh', backgroundColor: 'var(--background)', overflowY: 'auto' }}>
            {children}
          </main>
        </ModalProvider>
      );
    }

    return (
      <ModalProvider>
        <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', backgroundColor: 'var(--background)' }}>
          <main style={{ flex: 1, overflowY: 'auto' }}>
            <RouterSelection
              savedRouters={savedRouters}
              wsStatuses={wsStatuses}
              onConnectRouter={connectRouter}
              onUpdateSavedRouters={updateSavedRouters}
            />
          </main>
        </div>
      </ModalProvider>
    );
  }

  return (
    <ModalProvider>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', backgroundColor: 'var(--background)' }}>
        <Header
          activeRouter={activeRouter}
          isConnected={isConnected}
          resources={resources}
          health={health}
          onDisconnect={disconnectRouter}
        />
        <main style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ width: '100%', maxWidth: '1280px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            {children}
          </div>
        </main>
        <BottomNav />
      </div>
    </ModalProvider>
  );
}
