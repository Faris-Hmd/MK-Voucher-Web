"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { RouterConfig } from '@/store';
import { deleteRouterProfileAPI, fetchRouterProfilesAPI, formatUptimeAPI, SERVER_URL } from '@/api';
import { useModal } from '@/context/ModalContext';
import { supabase } from '@/lib/supabase';

import {
  Server, ChevronRight, Plus, Trash2,
  MoreVertical, Users, Activity, Cpu, Clock, Loader2, RefreshCw, Settings, ArrowUpDown,
  User as UserIcon, ExternalLink, Thermometer, Globe, SlidersHorizontal, X
} from 'lucide-react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import { useSpeedUnit } from '@/lib/speedUnit';

interface RouterSelectionProps {
  savedRouters: RouterConfig[];
  routerStatuses: Record<string, unknown>[];
  onConnectRouter: (router: RouterConfig) => Promise<boolean>;
  onUpdateSavedRouters: (updated: RouterConfig[]) => void;
  userData?: Record<string, unknown> | null;
}

interface ExpiresAtObj {
  seconds?: number;
}

const getRemainingDays = (expiresAt: ExpiresAtObj | string | number | null | undefined, nowTime: number) => {
  if (!expiresAt) return null;
  try {
    const expiresAtDate = typeof expiresAt === 'object' && expiresAt.seconds
      ? new Date(expiresAt.seconds * 1000)
      : new Date(expiresAt as string | number);
    const diffTime = expiresAtDate.getTime() - nowTime;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  } catch {
    return null;
  }
};

export default function RouterSelection({
  savedRouters,
  routerStatuses,
  onConnectRouter,
  onUpdateSavedRouters,
  userData
}: RouterSelectionProps) {
  const nextRouter = useRouter();
  const { showAlert, showConfirm } = useModal();
  const { t, isRtl } = useLanguage();
  const [speedUnit, setSpeedUnit] = useSpeedUnit();
  const [nowTime, setNowTime] = useState<number>(0);
  const [currentUser, setCurrentUser] = useState<import('@supabase/supabase-js').User | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setNowTime(Date.now());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setCurrentUser(session?.user || null);
    };
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUser(session?.user || null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const getTemperature = (routerStatus: Record<string, unknown>): number | null => {
    if (!routerStatus) return null;
    if (routerStatus.temperature !== undefined && routerStatus.temperature !== null) {
      return Number(routerStatus.temperature);
    }
    const health = routerStatus.health;
    if (health == null) return null;

    // Format 1: Array of {name, value} objects (common in RouterOS 7.x)
    if (Array.isArray(health)) {
      const entry = health.find((i: unknown) => {
        const item = i as Record<string, unknown>;
        return item.name === 'temperature' ||
               item.name === 'cpu-temperature' ||
               item.name === 'board-temperature1';
      }) as Record<string, unknown> | undefined;
      return entry?.value !== undefined ? Number(entry.value) : null;
    }

    // Format 2: Plain object — use ?? (not ||) so 0°C is valid
    if (typeof health === 'object') {
      const hObj = health as Record<string, unknown>;
      const val = hObj.temperature ?? hObj['cpu-temperature'] ?? hObj['board-temperature1'] ?? null;
      return val !== null ? Number(val) : null;
    }

    return null;
  };

  const formatSpeed = (bps: number | undefined | null): string => {
    if (bps === undefined || bps === null) return speedUnit === 'bytes' ? '0 B/s' : '0 bps';
    if (speedUnit === 'bytes') {
      const Bps = bps / 8;
      if (Bps >= 1000000000) return `${(Bps / 1000000000).toFixed(1)} GB/s`;
      if (Bps >= 1000000) return `${(Bps / 1000000).toFixed(1)} MB/s`;
      if (Bps >= 1000) return `${(Bps / 1000).toFixed(0)} KB/s`;
      return `${Bps.toFixed(0)} B/s`;
    } else {
      if (bps >= 1000000000) return `${(bps / 1000000000).toFixed(1)} Gbps`;
      if (bps >= 1000000) return `${(bps / 1000000).toFixed(1)} Mbps`;
      if (bps >= 1000) return `${(bps / 1000).toFixed(0)} Kbps`;
      return `${bps} bps`;
    }
  };

  const formatSpeedCompact = (bps: number | undefined | null): string => {
    if (bps === undefined || bps === null) return '—';
    if (speedUnit === 'bytes') {
      const Bps = bps / 8;
      if (Bps >= 1000000000) return `${(Bps / 1000000000).toFixed(1)} GB`;
      if (Bps >= 1000000) return `${(Bps / 1000000).toFixed(1)} MB`;
      if (Bps >= 1000) return `${(Bps / 1000).toFixed(0)} KB`;
      return `${Bps.toFixed(0)} B`;
    } else {
      if (bps >= 1000000000) return `${(bps / 1000000000).toFixed(1)}G`;
      if (bps >= 1000000) return `${(bps / 1000000).toFixed(1)}M`;
      if (bps >= 1000) return `${(bps / 1000).toFixed(0)}K`;
      return `${bps}`;
    }
  };


  // Loading & status states
  const [isLoading, setIsLoading] = useState(false);
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [connectingRouterId, setConnectingRouterId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<'status' | 'name' | 'users'>('status');
  const [isOptionsModalOpen, setIsOptionsModalOpen] = useState(false);

  const sortedRouters = React.useMemo(() => {
    return [...savedRouters].sort((a, b) => {
      const statusA = routerStatuses.find(s => s.id === a.id);
      const statusB = routerStatuses.find(s => s.id === b.id);

      if (sortBy === 'status') {
        const isOnlineA = statusA?.status === 'online' ? 1 : 0;
        const isOnlineB = statusB?.status === 'online' ? 1 : 0;
        if (isOnlineA !== isOnlineB) {
          return isOnlineB - isOnlineA; // Online first
        }
        return (a.name || '').localeCompare(b.name || '');
      }

      if (sortBy === 'users') {
        const usersA = (statusA?.status === 'online' && typeof statusA?.activeUsers === 'number') ? (statusA.activeUsers as number) : 0;
        const usersB = (statusB?.status === 'online' && typeof statusB?.activeUsers === 'number') ? (statusB.activeUsers as number) : 0;
        if (usersA !== usersB) {
          return usersB - usersA; // More users first
        }
        return (a.name || '').localeCompare(b.name || '');
      }

      // Default: name (A-Z)
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [savedRouters, routerStatuses, sortBy]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const fresh = await fetchRouterProfilesAPI();
      onUpdateSavedRouters(fresh || []);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(err);
      showAlert(t('dashboard.refreshFailed'), t('dashboard.refreshFailedMsg').replace('{error}', errMsg), 'error');
    } finally {
      setIsRefreshing(false);
    }
  };


  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveDropdownId(null);
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);



  const getRouterImage = (router: RouterConfig) => {
    const nameLower = (router.name || '').toLowerCase();
    const modelLower = (router.model || '').toLowerCase();

    if (nameLower.includes('hap ax3') || nameLower.includes('hap-ax3') || nameLower.includes('hap_ax3') || modelLower.includes('hap-ax3') || modelLower.includes('hap ax3') || modelLower.includes('hap_ax3')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ax3.png';
    }
    if (nameLower.includes('hap ac3') || nameLower.includes('hap-ac3') || nameLower.includes('hap_ac3') || modelLower.includes('hap-ac3') || modelLower.includes('hap ac3') || modelLower.includes('hap_ac3')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ac3.png';
    }
    if (nameLower.includes('hap ax lite') || nameLower.includes('hap-ax-lite') || nameLower.includes('hap-ax-lite') || modelLower.includes('hap-ax-lite') || modelLower.includes('hap-ax-lite')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ax-lite.png';
    }
    if (nameLower.includes('hap ax2') || nameLower.includes('hap-ax2') || nameLower.includes('hap_ax2') || modelLower.includes('hap-ax2') || modelLower.includes('hap ax2') || modelLower.includes('hap_ax2')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ax2.png';
    }
    if (nameLower.includes('hap ac2') || nameLower.includes('hap-ac2') || nameLower.includes('hap_ac2') || modelLower.includes('hap-ac2') || modelLower.includes('hap ac2') || modelLower.includes('hap_ac2')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ac2.png';
    }
    if (nameLower.includes('hap lite') || nameLower.includes('hap-lite') || nameLower.includes('hap_lite') || modelLower.includes('hap-lite') || modelLower.includes('hap lite') || modelLower.includes('hap_lite') || nameLower.includes('lite')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-lite.png';
    }
    if (nameLower.includes('l009') || modelLower.includes('l009')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/l009.png';
    }
    if (nameLower.includes('chr') || modelLower.includes('chr')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/chr.png';
    }
    return null;
  };

  const getWinboxAddress = (router: RouterConfig) => {
    if (router.isCloudManaged && router.wgServerListenPort) {
      let host = '';
      if (typeof window !== 'undefined') {
        try {
          if (SERVER_URL) {
            const url = new URL(SERVER_URL.startsWith('http') ? SERVER_URL : `http://${SERVER_URL}`);
            host = url.hostname;
          }
        } catch {
          // ignore
        }
        if (!host) {
          host = window.location.hostname;
        }
      }
      if (host) {
        return `${host}:${router.wgServerListenPort}`;
      }
    }
    return router.vpnIp || router.ip || '';
  };

  const handleConnect = async (router: RouterConfig) => {
    setConnectingRouterId(router.id || null);
    setIsLoading(true);
    const success = await onConnectRouter(router);
    setIsLoading(false);
    setConnectingRouterId(null);
    if (!success) {
      showAlert(t('dashboard.connectionFailed'), t('dashboard.connectionFailedMsg'), 'error');
    }
  };

  const handleGoToSettings = async (router: RouterConfig, e: React.MouseEvent) => {
    e.stopPropagation();
    setConnectingRouterId(router.id || null);
    setIsLoading(true);
    const success = await onConnectRouter(router);
    setIsLoading(false);
    setConnectingRouterId(null);
    if (success) {
      nextRouter.push('/settings');
    } else {
      showAlert(t('dashboard.connectionFailed'), t('dashboard.connectionFailedMsg'), 'error');
    }
  };

  const handleDeleteRouter = async (routerId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    showConfirm(
      t('dashboard.deleteRouterTitle'),
      t('dashboard.deleteRouterConfirm'),
      async () => {
        try {
          setIsLoading(true);
          await deleteRouterProfileAPI(routerId);
          const fresh = await fetchRouterProfilesAPI();
          onUpdateSavedRouters(fresh || []);
          showAlert(t('dashboard.deleted'), t('dashboard.deleteSuccess'), 'success');
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          console.error(err);
          showAlert(t('dashboard.deleteFailed'), t('dashboard.deleteFailedMsg').replace('{error}', errMsg), 'error');
        } finally {
          setIsLoading(false);
        }
      }
    );
  };

  return (
    <div className="app-container" style={{ padding: '24px 20px', maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
      {/* List View */}
        <>
          <div className="gateway-header-container">
            <div>
              <h2 className="page-title">{t('dashboard.dashboardTitle')}</h2>
            </div>
            <div className="gateway-actions-container">
              <button
                onClick={() => setIsOptionsModalOpen(true)}
                className="gateway-refresh-btn"
                title={isRtl ? 'إعدادات الترتيب والوحدة' : 'Sort & Unit Settings'}
              >
                <SlidersHorizontal size={16} color="var(--primary)" />
              </button>

              <button
                onClick={handleRefresh}
                disabled={isRefreshing || isLoading}
                className="gateway-refresh-btn"
                title={t('dashboard.refreshGateways')}
              >
                <RefreshCw size={16} className={isRefreshing ? "spinner" : ""} />
              </button>

              <button
                onClick={() => nextRouter.push('/register-router')}
                className="gateway-add-btn"
                onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
              >
                <Plus size={16} />
                <span className="add-router-text-long">{t('dashboard.addRouterLong')}</span>
                <span className="add-router-text-short">{t('dashboard.addRouterShort')}</span>
              </button>
            </div>
          </div>

          {(() => {
            const totalRouters = savedRouters.length;
            const maxRouters = (userData?.maxRouters as number) || (userData?.quota === 'quota1' ? 10 : userData?.quota === 'quota2' ? 20 : 1);
            const onlineRouters = savedRouters.filter(r => routerStatuses.find(s => s.id === r.id)?.status === 'online').length;
            const offlineRouters = totalRouters - onlineRouters;
            const usagePercent = userData ? Math.min(100, Math.round((totalRouters / maxRouters) * 100)) : 0;

            const getQuotaName = (quota?: string, maxRouters?: number) => {
              if (quota === 'free') return t('dashboard.planFree');
              if (quota === 'quota1') return t('dashboard.planQuota1');
              if (quota === 'quota2') return t('dashboard.planQuota2');
              if (maxRouters) return t('dashboard.planCustom').replace('{count}', String(maxRouters));
              return t('dashboard.planFree');
            };

            const days = userData ? getRemainingDays(userData.expiresAt as ExpiresAtObj, nowTime) : null;
            const planName = userData ? getQuotaName(userData.quota as string, userData.maxRouters as number) : null;

            // Shared skeleton style
            const skeletonStyle = (w: string): React.CSSProperties => ({
              display: 'inline-block',
              width: w,
              height: '10px',
              borderRadius: '4px',
              backgroundColor: 'var(--glass-border)',
              animation: 'skeleton-pulse 1.4s ease-in-out infinite',
              verticalAlign: 'middle',
            });

            return (
              <>
                <style>{`
                    @keyframes skeleton-pulse {
                      0%, 100% { opacity: 1; }
                      50% { opacity: 0.4; }
                    }
                  `}</style>
                <div className="gateway-info-panel">
                  {/* Row 1: Account & Plan Info */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        backgroundColor: 'rgba(59, 116, 214, 0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--primary)',
                        overflow: 'hidden',
                        flexShrink: 0,
                      }}>
                        {currentUser?.user_metadata?.avatar_url ? (
                          <img
                            src={currentUser.user_metadata.avatar_url}
                            alt="Profile"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <UserIcon size={14} />
                        )}
                      </div>
                      <div style={{ lineHeight: 1.15 }}>
                        <div style={{ fontSize: '12px', fontWeight: '750', color: 'var(--foreground)', minHeight: '15px' }}>
                          {currentUser?.email
                            ? currentUser.email
                            : <span style={skeletonStyle('120px')} />}
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px', minHeight: '13px' }}>
                          {userData ? (
                            <>
                              <span>{planName}</span>
                              <span style={{ width: '3px', height: '3px', borderRadius: '50%', backgroundColor: 'var(--text-muted)' }} />
                              <span style={{
                                fontWeight: '600',
                                color: userData?.expiresAt
                                  ? (days !== null && days > 3 ? 'var(--primary)' : 'var(--danger)')
                                  : '#22c55e'
                              }}>
                                {userData?.expiresAt
                                  ? (days !== null && days > 0 ? t('dashboard.daysLeft').replace('{days}', String(days)) : t('dashboard.expired'))
                                  : t('dashboard.lifetime')}
                              </span>
                            </>
                          ) : (
                            <span style={skeletonStyle('80px')} />
                          )}
                        </div>
                      </div>
                    </div>

                    <Link
                      href="/account"
                      className="info-action-link"
                      style={{
                        fontSize: '11px',
                        fontWeight: '700',
                        color: 'var(--primary)',
                        textDecoration: 'none',
                        padding: '4px 8px',
                        borderRadius: '5px',
                        backgroundColor: 'rgba(59, 116, 214, 0.08)',
                        transition: 'background-color 0.2s',
                        lineHeight: 1.2,
                        flexShrink: 0,
                      }}
                    >
                      {t('dashboard.manage')}
                    </Link>
                  </div>

                  {/* Divider */}
                  <div style={{ borderTop: '1px solid rgba(59, 130, 246, 0.15)', margin: '4px 0' }} />

                  {/* Row 2: Routers Info */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: 'var(--foreground)' }}>
                        <Server size={13} style={{ color: 'var(--text-muted)' }} />
                        <span style={{ fontWeight: '750' }}>{t('dashboard.routers')}:</span>
                        {userData ? (
                          <span style={{ fontWeight: '500', color: 'var(--text-muted)' }}>
                            {t('dashboard.routersActive').replace('{total}', String(totalRouters)).replace('{max}', String(maxRouters))}
                          </span>
                        ) : (
                          <span style={skeletonStyle('60px')} />
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '6px', fontSize: '10.5px', fontWeight: '600' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#22c55e' }} title="Online Routers">
                          <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#22c55e', display: 'inline-block' }} />
                          {t('dashboard.routersOnlineCount').replace('{count}', String(onlineRouters))}
                        </span>
                        {offlineRouters > 0 && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--text-muted)' }} title="Offline Routers">
                            <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: 'var(--text-muted)', display: 'inline-block' }} />
                            {t('dashboard.routersOfflineCount').replace('{count}', String(offlineRouters))}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{
                      width: '100%',
                      height: '4px',
                      borderRadius: '2px',
                      backgroundColor: 'var(--secondary)',
                      overflow: 'hidden'
                    }}>
                      <div style={{
                        width: `${usagePercent}%`,
                        height: '100%',
                        backgroundColor: 'var(--primary)',
                        borderRadius: '2px',
                        transition: 'width 0.3s ease'
                      }} />
                    </div>
                  </div>
                </div>
              </>
            );
          })()}

          {isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', gap: '15px' }}>
              <div className="spinner" style={{ width: '32px', height: '32px', borderRadius: '50%', border: '3px solid var(--primary)', borderTopColor: 'transparent' }}></div>
              <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>{t('common.loading') || 'Loading...'}</p>
            </div>
          ) : (
            <>
              {savedRouters.length > 0 && (
                <div style={{
                  marginTop: '12px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{
                    width: '3.5px',
                    height: '14px',
                    backgroundColor: 'var(--primary)',
                    borderRadius: '2px',
                    display: 'inline-block'
                  }} />
                  <h3 style={{
                    fontSize: '13.5px',
                    fontWeight: '750',
                    margin: 0,
                    color: 'var(--foreground)',
                    letterSpacing: '-0.2px'
                  }}>
                    {t('dashboard.registeredRouters')}
                  </h3>
                </div>
              )}
              <div className="router-grid">
                {savedRouters.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)', border: '1px dashed var(--glass-border)', borderRadius: '16px', gridColumn: '1 / -1' }}>
                    <Server size={16} style={{ marginBottom: '12px', opacity: 0.5 }} />
                    <p style={{ fontSize: '15px', fontWeight: '600', margin: '0 0 4px' }}>No routers added yet</p>
                    <p style={{ fontSize: '12px', margin: 0 }}>Click the &quot;Add Router&quot; button to get started.</p>
                  </div>
                ) : (
                  sortedRouters.map(router => {
                    const routerStatus = routerStatuses.find(s => s.id === router.id) as any;
                    const isOnline = routerStatus?.status === 'online';
                    const isConnectingThis = connectingRouterId === router.id;
                    const routerImg = getRouterImage(router);

                    return (
                      <div
                        key={router.id}
                        className="router-card"
                        onClick={() => {
                          if (!isLoading) {
                            handleConnect(router);
                          }
                        }}
                        style={{
                          zIndex: activeDropdownId === router.id ? 10 : 1,
                          opacity: isConnectingThis ? 0.85 : (routerStatus ? (isOnline ? 1 : 0.55) : 0.8),
                          transition: 'opacity 0.25s ease'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 2, gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', flex: 1, gap: '10px', minWidth: 0 }}>
                            <div style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
                              {routerImg ? (
                                <img
                                  src={routerImg}
                                  style={{ width: '36px', height: '36px', objectFit: 'contain' }}
                                  alt="Router"
                                />
                              ) : (
                                <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: 'var(--input-bg)', display: 'flex', justifyContent: 'center', alignItems: 'center', border: '1px solid var(--glass-border)' }}>
                                  <Cpu size={18} color="var(--text-muted)" />
                                </div>
                              )}
                              {isOnline && routerStatus && (
                                <div style={{
                                  position: 'absolute',
                                  top: '-2px',
                                  right: '-2px',
                                  width: '8px',
                                  height: '8px',
                                  borderRadius: '50%',
                                  backgroundColor: '#22c55e',
                                  border: '1.5px solid var(--card-bg)',
                                  boxShadow: '0 0 4px #22c55e'
                                }} />
                              )}
                            </div>

                            <div style={{ flex: 1, minWidth: 0 }}>
                              <h3 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--foreground)', margin: 0, letterSpacing: '-0.3px', lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {router.name || 'MikroTik Router'}
                              </h3>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                            {isConnectingThis && (
                              <div style={{
                                padding: '2px 6px',
                                borderRadius: '6px',
                                backgroundColor: 'rgba(59, 116, 214, 0.15)',
                                border: '1px solid rgba(59, 116, 214, 0.35)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                color: '#3b74d6',
                                fontSize: '9px',
                                fontWeight: '700',
                                textTransform: 'uppercase',
                                letterSpacing: '0.3px',
                                whiteSpace: 'nowrap'
                              }}>
                                <Loader2 size={10} style={{ animation: 'spin 1s linear infinite' }} />
                                <span>Connecting...</span>
                              </div>
                            )}

                            <div style={{ position: 'relative' }}>
                              <button
                                onClick={(e) => { e.stopPropagation(); setActiveDropdownId(activeDropdownId === router.id ? null : (router.id || null)); }}
                                style={{ padding: '4px', cursor: 'pointer', background: 'none', border: 'none', display: 'flex', alignItems: 'center' }}
                              >
                                <MoreVertical size={16} color="var(--text-muted)" />
                              </button>

                              {activeDropdownId === router.id && (
                                <div style={{
                                  position: 'absolute',
                                  top: 0,
                                  right: isRtl ? 'auto' : '24px',
                                  left: isRtl ? '24px' : 'auto',
                                  backgroundColor: 'var(--card-bg)',
                                  borderRadius: '8px',
                                  border: '1px solid var(--glass-border)',
                                  width: '125px',
                                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                                  zIndex: 100,
                                  display: 'flex',
                                  flexDirection: 'column'
                                }}>
                                  <a
                                    href={`winbox://${getWinboxAddress(router)}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveDropdownId(null);
                                      const targetIp = getWinboxAddress(router);
                                      if (targetIp && navigator.clipboard) {
                                        navigator.clipboard.writeText(targetIp);
                                        showAlert(
                                          t('dashboard.winboxCopiedTitle'),
                                          t('dashboard.winboxCopiedDesc', { ip: targetIp }),
                                          'success'
                                        );
                                      }
                                    }}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      padding: '10px 12px',
                                      borderBottom: '1px solid var(--glass-border)',
                                      color: 'var(--foreground)',
                                      fontSize: '12px',
                                      fontWeight: 500,
                                      cursor: 'pointer',
                                      background: 'none',
                                      textDecoration: 'none',
                                      textAlign: isRtl ? 'right' : 'left',
                                      width: '100%',
                                      flexDirection: isRtl ? 'row-reverse' : 'row',
                                      justifyContent: 'flex-start',
                                      boxSizing: 'border-box'
                                    }}
                                  >
                                    <ExternalLink size={13} color="var(--foreground)" />
                                    <span>Winbox</span>
                                  </a>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); setActiveDropdownId(null); handleGoToSettings(router, e); }}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      padding: '10px 12px',
                                      borderBottom: '1px solid var(--glass-border)',
                                      color: 'var(--foreground)',
                                      fontSize: '12px',
                                      fontWeight: 500,
                                      cursor: 'pointer',
                                      background: 'none',
                                      borderLeft: 'none',
                                      borderRight: 'none',
                                      borderTop: 'none',
                                      textAlign: isRtl ? 'right' : 'left',
                                      width: '100%',
                                      flexDirection: isRtl ? 'row-reverse' : 'row',
                                      justifyContent: 'flex-start'
                                    }}
                                  >
                                    <Settings size={13} color="var(--foreground)" />
                                    <span>{t('sidebar.settings')}</span>
                                  </button>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); setActiveDropdownId(null); handleDeleteRouter(router.id!, e); }}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      padding: '10px 12px',
                                      color: '#ef4444',
                                      fontSize: '12px',
                                      fontWeight: 500,
                                      cursor: 'pointer',
                                      background: 'none',
                                      border: 'none',
                                      textAlign: isRtl ? 'right' : 'left',
                                      width: '100%',
                                      flexDirection: isRtl ? 'row-reverse' : 'row',
                                      justifyContent: 'flex-start'
                                    }}
                                  >
                                    <Trash2 size={13} color="#ef4444" />
                                    <span>{t('common.delete')}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Telemetry Stats Grid - Always rendered for uniform card sizes */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(6, 1fr)',
                          gap: '4px',
                          paddingTop: '8px',
                          borderTop: '1px solid var(--glass-border)',
                          marginTop: '2px',
                          opacity: isOnline ? 1 : 0.5,
                          transition: 'opacity 0.2s ease'
                        }}>
                          {/* Active Users */}
                          <div className="telemetry-grid-cell">
                            <Users size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap' }}>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>
                                {isOnline && routerStatus ? ((routerStatus.activeUsers as number) || 0) : '—'}
                              </strong>
                            </span>
                          </div>

                          {/* CPU Load */}
                          <div className="telemetry-grid-cell">
                            <Activity size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap' }}>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>
                                {isOnline && routerStatus ? (routerStatus.cpuLoad_display || (routerStatus.cpuLoad !== undefined ? `${routerStatus.cpuLoad}%` : '—')) : '—'}
                              </strong>
                            </span>
                          </div>

                          {/* RAM Usage */}
                          <div className="telemetry-grid-cell" style={{ minWidth: 0 }}>
                            <Cpu size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>
                                {isOnline && routerStatus && typeof routerStatus.totalMemory === 'number' && typeof routerStatus.freeMemory === 'number' ? (
                                  `${Math.round((routerStatus.totalMemory - routerStatus.freeMemory) / (1024 * 1024))}M`
                                ) : (
                                  '—'
                                )}
                              </strong>
                            </span>
                          </div>

                          {/* CPU Temp */}
                          <div className="telemetry-grid-cell" style={{ minWidth: 0 }}>
                            <Thermometer size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>
                                {(() => {
                                  if (!isOnline || !routerStatus) return '—';
                                  if (routerStatus.temperature_display) return routerStatus.temperature_display;
                                  const temp = getTemperature(routerStatus);
                                  return temp !== null ? `${temp}°C` : '—';
                                })()}
                              </strong>
                            </span>
                          </div>

                          {/* WAN Speed */}
                          <div className="telemetry-grid-cell" style={{ minWidth: 0 }}>
                            <Globe size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>
                                {isOnline && routerStatus ? (
                                  `↓${formatSpeedCompact(routerStatus.wanRxSpeed as number)}`
                                ) : (
                                  '—'
                                )}
                              </strong>
                            </span>
                          </div>

                          {/* Uptime */}
                          <div className="telemetry-grid-cell" style={{ minWidth: 0 }}>
                            <Clock size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: '600', color: isOnline ? 'var(--foreground)' : 'var(--text-muted)' }}>
                              {isOnline && routerStatus ? (
                                routerStatus.uptime_display || (routerStatus.uptime ? formatUptimeAPI(routerStatus.uptime as string) : '—')
                              ) : (
                                '—'
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </>

      {isOptionsModalOpen && (
        <div className="modal-overlay" onClick={() => setIsOptionsModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '360px', width: '95%', borderRadius: '16px', overflow: 'hidden' }}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ fontSize: '13.5px', fontWeight: '800' }}>
                {isRtl ? 'إعدادات العرض والترتيب' : 'View Settings & Filters'}
              </h3>
              <button className="modal-close-btn" onClick={() => setIsOptionsModalOpen(false)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={18} />
              </button>
            </div>
            
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '20px', padding: '20px' }}>
              {/* Sort Section */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {isRtl ? 'ترتيب الأجهزة حسب' : 'Sort Routers By'}
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {[
                    { key: 'status', label: t('dashboard.sortByStatus') },
                    { key: 'name', label: t('dashboard.sortByName') },
                    { key: 'users', label: t('dashboard.sortByUsers') }
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => setSortBy(opt.key as any)}
                      style={{
                        padding: '10px 12px',
                        fontSize: '12.5px',
                        fontWeight: '700',
                        borderRadius: '8px',
                        border: sortBy === opt.key ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
                        backgroundColor: sortBy === opt.key ? 'rgba(59, 116, 214, 0.12)' : 'rgba(255,255,255,0.01)',
                        color: sortBy === opt.key ? 'var(--primary)' : 'var(--foreground)',
                        cursor: 'pointer',
                        textAlign: isRtl ? 'right' : 'left',
                        transition: 'all 0.2s ease',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexDirection: isRtl ? 'row-reverse' : 'row'
                      }}
                    >
                      <span>{opt.label}</span>
                      {sortBy === opt.key && (
                        <span style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--primary)'
                        }} />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Unit Section */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--glass-border)', paddingTop: '16px' }}>
                <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {isRtl ? 'وحدة سرعة الشبكة' : 'Network Speed Unit'}
                </label>
                <div style={{
                  display: 'flex',
                  backgroundColor: 'var(--secondary)',
                  borderRadius: '8px',
                  padding: '3px',
                  border: '1px solid var(--glass-border)',
                  height: '40px',
                  alignItems: 'center',
                  width: '100%',
                  boxSizing: 'border-box'
                }}>
                  <button
                    onClick={() => setSpeedUnit('bits')}
                    style={{
                      flex: 1,
                      height: '100%',
                      fontSize: '12px',
                      fontWeight: '800',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      backgroundColor: speedUnit === 'bits' ? 'var(--primary)' : 'transparent',
                      color: speedUnit === 'bits' ? '#ffffff' : 'var(--text-muted)',
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {isRtl ? 'ميغابت (Mb)' : 'Megabits (Mb)'}
                  </button>
                  <button
                    onClick={() => setSpeedUnit('bytes')}
                    style={{
                      flex: 1,
                      height: '100%',
                      fontSize: '12px',
                      fontWeight: '800',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      backgroundColor: speedUnit === 'bytes' ? 'var(--primary)' : 'transparent',
                      color: speedUnit === 'bytes' ? '#ffffff' : 'var(--text-muted)',
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {isRtl ? 'ميغابايت (MB)' : 'Megabytes (MB)'}
                  </button>
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--glass-border)' }}>
              <button 
                onClick={() => setIsOptionsModalOpen(false)}
                className="modal-action-btn primary"
                style={{ 
                  padding: '8px 24px', 
                  fontSize: '12.5px', 
                  fontWeight: '700',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  border: 'none',
                  backgroundColor: 'var(--primary)',
                  color: '#ffffff'
                }}
              >
                {isRtl ? 'حفظ وإغلاق' : 'Save & Close'}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    );
}
