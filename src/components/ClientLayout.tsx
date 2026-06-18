"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { checkConnectionAPI, fetchSystemResourcesAPI, fetchSystemHealthAPI, fetchActiveSessionsAPI, setServerUrl, fetchRouterProfilesAPI } from '@/api';
import { loadServerUrl, RouterConfig, saveConfig } from '@/store';
import RouterSelection from './RouterSelection';
import Header from './Header';
import BottomNav from './BottomNav';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const [isAutoConnecting, setIsAutoConnecting] = useState(true);
  const [isRouterConnected, setIsRouterConnected] = useState(false);
  const [activeRouter, setActiveRouter] = useState<RouterConfig | null>(null);
  const [savedRouters, setSavedRouters] = useState<RouterConfig[]>([]);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [resources, setResources] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  
  const checkInterval = useRef<any>(null);

  useEffect(() => {
    (async () => {
      // Force the app to use the secure proxy
      setServerUrl('/api/vps');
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
      setIsAutoConnecting(false);
    })();
  }, []);

  useEffect(() => {
    if (isRouterConnected) {
      checkStatus();
      checkInterval.current = setInterval(checkStatus, 60000);
      return () => clearInterval(checkInterval.current);
    }
  }, [isRouterConnected, activeRouter?.id]);

  const checkStatus = async () => {
    if (!isRouterConnected || !activeRouter) return;
    try {
      const status = await checkConnectionAPI();
      setIsConnected(status);
      if (status) {
        const [res, h, active] = await Promise.all([
          fetchSystemResourcesAPI(),
          fetchSystemHealthAPI(),
          fetchActiveSessionsAPI().catch(() => [])
        ]);
        setResources(res);
        setHealth(h);
        setOnlineCount(Array.isArray(active) ? active.length : 0);
      } else {
        setResources(null);
        setHealth(null);
        setOnlineCount(0);
      }
    } catch (e) {
      setIsConnected(false);
      setResources(null);
      setHealth(null);
      setOnlineCount(0);
    }
  };



  const connectRouter = async (router: RouterConfig, useVpn: boolean): Promise<boolean> => {
    const targetConfig = { ...router, useVpn };
    await saveConfig(targetConfig);
    setActiveRouter(targetConfig);

    let verifySuccess = false;
    const maxRetries = useVpn ? 3 : 1;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const status = await checkConnectionAPI();
      if (status) {
        verifySuccess = true;
        break;
      }
      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    if (verifySuccess) {
      setIsConnected(true);
      setIsRouterConnected(true);
      setIsAutoConnecting(false);
      try {
        const [res, h, active] = await Promise.all([
          fetchSystemResourcesAPI(),
          fetchSystemHealthAPI(),
          fetchActiveSessionsAPI().catch(() => [])
        ]);
        setResources(res);
        setHealth(h);
        setOnlineCount(Array.isArray(active) ? active.length : 0);
      } catch (e) {}

      setSavedRouters(prev => {
        const updatedList = prev.map(r => r.id === router.id ? { ...r, useVpn } : r);
        return updatedList;
      });
      return true;
    } else {
      setIsConnected(false);
      setIsRouterConnected(false);
      return false;
    }
  };

  const disconnectRouter = async () => {
    await saveConfig(null as any);
    setActiveRouter(null);
    setIsConnected(false);
    setIsRouterConnected(false);
    setResources(null);
    setHealth(null);
    setOnlineCount(0);
  };

  if (isAutoConnecting) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--background)', justifyContent: 'center', alignItems: 'center', gap: '15px', height: '100vh' }}>
        <p style={{ color: 'var(--foreground)', fontSize: '13px', fontWeight: '700' }}>Loading your router configurations...</p>
      </div>
    );
  }

  if (!isRouterConnected) {
    return (
      <RouterSelection
        savedRouters={savedRouters}
        onConnectRouter={connectRouter}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', backgroundColor: 'var(--background)' }}>
      <Header 
        activeRouter={activeRouter} 
        isConnected={isConnected} 
        resources={resources} 
        health={health}
        onDisconnect={disconnectRouter} 
      />
      <main style={{ flex: 1, overflowY: 'auto' }}>
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
