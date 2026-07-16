"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { RouterConfig } from '@/store';
import { setupWireguardTunnelAPI, updateRouterProfileAPI, deleteRouterProfileAPI, fetchRouterProfilesAPI, formatUptimeAPI, generateCloudScriptAPI, SERVER_URL } from '@/api';
import { useModal } from '@/context/ModalContext';
import { supabase } from '@/lib/supabase';

import {
  Server, Wifi, ChevronRight, Plus, Trash2, Edit3, Ticket,
  ArrowLeft, Copy, Check, Info, AlertTriangle, ShieldCheck,
  MoreVertical, Users, Activity, Cpu, Clock, Cloud, Loader2, RefreshCw, Settings, ArrowUpDown,
  User as UserIcon, ExternalLink, Thermometer
} from 'lucide-react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

interface RouterSelectionProps {
  savedRouters: RouterConfig[];
  wsStatuses: any[];
  onConnectRouter: (router: RouterConfig, useVpn: boolean) => Promise<boolean>;
  onUpdateSavedRouters: (updated: RouterConfig[]) => void;
  userData?: any;
}

type SelectionView = 'list' | 'add' | 'edit';

export default function RouterSelection({
  savedRouters,
  wsStatuses,
  onConnectRouter,
  onUpdateSavedRouters,
  userData
}: RouterSelectionProps) {
  const nextRouter = useRouter();
  const { showAlert, showConfirm } = useModal();
  const { t, isRtl } = useLanguage();
  const [currentUser, setCurrentUser] = useState<any>(null);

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

  const getTemperature = (wsStatus: any): number | null => {
    if (!wsStatus) return null;
    const health = wsStatus.health;
    if (health == null) return null;

    // Format 1: Array of {name, value} objects (common in RouterOS 7.x)
    if (Array.isArray(health)) {
      const entry = health.find((i: any) =>
        i.name === 'temperature' ||
        i.name === 'cpu-temperature' ||
        i.name === 'board-temperature1'
      );
      return entry?.value ?? null;
    }

    // Format 2: Plain object — use ?? (not ||) so 0°C is valid
    if (typeof health === 'object') {
      const val = health.temperature ?? health['cpu-temperature'] ?? health['board-temperature1'] ?? null;
      return val !== null ? Number(val) : null;
    }

    return null;
  };


  const [currentView, setCurrentView] = useState<SelectionView>('list');
  const [editingRouterId, setEditingRouterId] = useState<string | null>(null);

  // Form states
  const [deviceName, setDeviceName] = useState('');
  const [ip, setIp] = useState('192.168.88.1');
  const [wifiName, setWifiName] = useState('');
  const [routerModel, setRouterModel] = useState<'hap-ax2' | 'l009' | 'hap-lite' | 'hap-ac2' | 'hap-ax3' | 'hap-ac3' | 'hap-ax-lite' | 'chr' | 'other'>('hap-ax2');
  const [user, setUser] = useState('admin');
  const [password, setPassword] = useState('');

  // Loading & status states
  const [isLoading, setIsLoading] = useState(false);
  const [zeroTouchStatus, setZeroTouchStatus] = useState('');
  const [showScriptModal, setShowScriptModal] = useState(false);
  const [generatedScript, setGeneratedScript] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [connectingRouterId, setConnectingRouterId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [ownersList, setOwnersList] = useState('');
  const [sortBy, setSortBy] = useState<'status' | 'name' | 'users'>('status');
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const sortDropdownRef = React.useRef<HTMLDivElement>(null);

  const sortedRouters = React.useMemo(() => {
    return [...savedRouters].sort((a, b) => {
      const statusA = wsStatuses.find(s => s.id === a.id);
      const statusB = wsStatuses.find(s => s.id === b.id);

      if (sortBy === 'status') {
        const isOnlineA = statusA?.status === 'online' ? 1 : 0;
        const isOnlineB = statusB?.status === 'online' ? 1 : 0;
        if (isOnlineA !== isOnlineB) {
          return isOnlineB - isOnlineA; // Online first
        }
        return (a.name || '').localeCompare(b.name || '');
      }

      if (sortBy === 'users') {
        const usersA = (statusA?.status === 'online' && statusA?.activeUsers) ? statusA.activeUsers : 0;
        const usersB = (statusB?.status === 'online' && statusB?.activeUsers) ? statusB.activeUsers : 0;
        if (usersA !== usersB) {
          return usersB - usersA; // More users first
        }
        return (a.name || '').localeCompare(b.name || '');
      }

      // Default: name (A-Z)
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [savedRouters, wsStatuses, sortBy]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const fresh = await fetchRouterProfilesAPI();
      onUpdateSavedRouters(fresh || []);
    } catch (err: any) {
      console.error(err);
      showAlert(t('dashboard.refreshFailed'), t('dashboard.refreshFailedMsg').replace('{error}', err.message), 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  const editingRouter = savedRouters.find(r => r.id === editingRouterId);
  const isCloudRouter = editingRouter ? (editingRouter.isCloudManaged || editingRouter.useVpn) : false;
  const showLocalIpField = currentView === 'edit' && !isCloudRouter;

  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveDropdownId(null);
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target as Node)) {
        setIsSortDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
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
        } catch (err) {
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

  const handleConnect = async (router: RouterConfig, useVpn: boolean = true) => {
    setConnectingRouterId(router.id || null);
    setIsLoading(true);
    const success = await onConnectRouter(router, useVpn);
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
    const success = await onConnectRouter(router, router.useVpn !== false);
    setIsLoading(false);
    setConnectingRouterId(null);
    if (success) {
      nextRouter.push('/settings');
    } else {
      showAlert(t('dashboard.connectionFailed'), t('dashboard.connectionFailedMsg'), 'error');
    }
  };

  const handleOpenAdd = () => {
    setEditingRouterId(null);
    setDeviceName('');
    setIp('192.168.88.1');
    setWifiName('');
    setRouterModel('hap-ax2');
    setUser('admin');
    setPassword('');
    setOwnersList(currentUser?.email || '');
    setCurrentView('add');
  };

  const handleOpenEdit = (router: RouterConfig, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent trigger connecting flow
    setEditingRouterId(router.id || null);
    setDeviceName(router.name || '');
    setIp(router.ip || '192.168.88.1');
    setWifiName(router.wifiName || '');
    setRouterModel((router.model as any) || 'other');
    setUser(router.user || 'admin');
    setPassword(router.password || '');
    setOwnersList(router.owners ? router.owners.join(', ') : (router.owner || ''));
    setCurrentView('edit');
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
        } catch (err: any) {
          console.error(err);
          showAlert(t('dashboard.deleteFailed'), t('dashboard.deleteFailedMsg').replace('{error}', err.message), 'error');
        } finally {
          setIsLoading(false);
        }
      }
    );
  };

  // Update Cloud Profile
  const handleUpdateRouter = async () => {
    if (!editingRouterId) return;
    if (!deviceName && !wifiName) {
      showAlert(t('dashboard.inputRequired'), t('dashboard.deviceNameWifiSsidRequired'), 'warning');
      return;
    }

    const parsedOwners = ownersList.split(',').map(e => e.trim()).filter(Boolean);
    if (parsedOwners.length === 0) {
      showAlert(t('dashboard.ownerRequired'), t('dashboard.ownerEmailRequired'), 'warning');
      return;
    }

    setIsLoading(true);
    try {
      await updateRouterProfileAPI(editingRouterId, {
        name: deviceName,
        user: user,
        password: password,
        model: routerModel,
        owners: ownersList.split(',').map(e => e.trim()).filter(Boolean),
      });
      const fresh = await fetchRouterProfilesAPI();
      onUpdateSavedRouters(fresh || []);
      showAlert(t('dashboard.saved'), t('dashboard.saveSuccess'), 'success');
      setCurrentView('list');
    } catch (err: any) {
      console.error(err);
      showAlert(t('dashboard.saveFailed'), t('dashboard.saveFailedMsg').replace('{error}', err.message), 'error');
    } finally {
      setIsLoading(false);
    }
  };


  // Auto-Provision via REST
  const handleAutoProvisionVPN = async () => {
    if (!ip || !user) {
      showAlert(t('dashboard.credentialsRequired'), t('dashboard.credentialsRequiredMsg'), 'warning');
      return;
    }

    const ownersArray = ownersList
      .split(',')
      .map(e => e.trim())
      .filter(Boolean);
    if (ownersArray.length === 0) {
      showAlert(t('dashboard.ownerRequired'), t('dashboard.ownerEmailRequired'), 'warning');
      return;
    }

    setIsLoading(true);
    setZeroTouchStatus(t('dashboard.submittingConfig'));
    try {
      const routerId = editingRouterId || `cloud_${Date.now()}`;
      const ownersArray = ownersList
        .split(',')
        .map(e => e.trim())
        .filter(Boolean);

      const routerData = {
        id: routerId,
        name: deviceName || 'New Router',
        host: ip.trim(),
        user: user,
        password: password,
        model: routerModel,
        wifiName: wifiName,
        owners: ownersArray,
      };

      setZeroTouchStatus(t('dashboard.registeringWireguard'));
      await setupWireguardTunnelAPI(routerId, routerData);

      const fresh = await fetchRouterProfilesAPI();
      onUpdateSavedRouters(fresh || []);

      showAlert(t('dashboard.vpnConfigured'), t('dashboard.vpnConfiguredMsg'), 'success');
      setCurrentView('list');
    } catch (e: any) {
      console.error(e);
      showAlert(t('dashboard.provisioningFailed'), t('dashboard.provisioningFailedMsg').replace('{error}', e.message || 'REST connection timed out'), 'error');
    } finally {
      setIsLoading(false);
      setZeroTouchStatus('');
    }
  };

  // Show Terminal Script Modal
  const handleGenerateScriptModal = async () => {
    const ownersArray = ownersList
      .split(',')
      .map(e => e.trim())
      .filter(Boolean);
    if (ownersArray.length === 0) {
      showAlert(t('dashboard.ownerRequired'), t('dashboard.ownerEmailRequired'), 'warning');
      return;
    }

    setIsLoading(true);
    try {
      const routerId = editingRouterId || `cloud_${Date.now()}`;

      const data = await generateCloudScriptAPI({
        id: routerId,
        name: deviceName || 'New Router',
        model: routerModel,
        wifiName: wifiName,
        user: user,
        password: password,
        owners: ownersArray,
      });
      if (data) {
        setGeneratedScript(data.script);
        setShowScriptModal(true);
        const fresh = await fetchRouterProfilesAPI();
        onUpdateSavedRouters(fresh || []);
      }
    } catch (e: any) {
      showAlert(t('dashboard.scriptError'), t('dashboard.scriptErrorMsg').replace('{error}', e.message), 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const copyScript = () => {
    navigator.clipboard.writeText(generatedScript);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
      setShowScriptModal(false);
      setCurrentView('list');
    }, 1200);
  };

  return (
    <div className="app-container" style={{ padding: '24px 20px', maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
      {/* List View */}
      {currentView === 'list' && (
        <>
          <div className="gateway-header-container">
            <div>
              <h2 className="page-title">{t('dashboard.dashboardTitle')}</h2>
            </div>
            <div className="gateway-actions-container">
              <div ref={sortDropdownRef} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <button
                  className="sort-trigger-btn"
                  onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'var(--secondary)',
                    border: '1px solid var(--glass-border)',
                    color: 'var(--foreground)',
                    borderRadius: '8px',
                    height: '36px',
                    boxSizing: 'border-box',
                    cursor: 'pointer',
                    transition: 'background-color 0.2s',
                    padding: 0,
                  }}
                >
                  <span className="sort-icon-mobile" style={{ display: 'none' }}>
                    <ArrowUpDown size={16} color="var(--primary)" />
                  </span>

                  <span className="sort-text-desktop" style={{ display: 'flex', alignItems: 'center', padding: '0 28px 0 12px', fontSize: '12.5px', fontWeight: '700', gap: '4px', position: 'relative', width: '100%', height: '100%' }}>
                    {t('dashboard.sort')}: {sortBy === 'status' ? t('dashboard.sortByStatus') : sortBy === 'name' ? t('dashboard.sortByName') : t('dashboard.sortByUsers')}
                    <span style={{ position: 'absolute', right: '10px', top: '10px' }}>
                      <ChevronRight size={14} color="var(--text-muted)" style={{ transform: isSortDropdownOpen ? 'rotate(270deg)' : 'rotate(90deg)', transition: 'transform 0.2s' }} />
                    </span>
                  </span>
                </button>

                {isSortDropdownOpen && (
                  <div className="custom-dropdown-menu">
                    <button
                      className={`custom-dropdown-item ${sortBy === 'status' ? 'active' : ''}`}
                      onClick={() => {
                        setSortBy('status');
                        setIsSortDropdownOpen(false);
                      }}
                    >
                      {t('dashboard.sortByStatus')}
                    </button>
                    <button
                      className={`custom-dropdown-item ${sortBy === 'name' ? 'active' : ''}`}
                      onClick={() => {
                        setSortBy('name');
                        setIsSortDropdownOpen(false);
                      }}
                    >
                      {t('dashboard.sortByName')}
                    </button>
                    <button
                      className={`custom-dropdown-item ${sortBy === 'users' ? 'active' : ''}`}
                      onClick={() => {
                        setSortBy('users');
                        setIsSortDropdownOpen(false);
                      }}
                    >
                      {t('dashboard.sortByUsers')}
                    </button>
                  </div>
                )}
              </div>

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
            const maxRouters = userData?.maxRouters || (userData?.quota === 'quota1' ? 10 : userData?.quota === 'quota2' ? 20 : 1);
            const onlineRouters = savedRouters.filter(r => wsStatuses.find(s => s.id === r.id)?.status === 'online').length;
            const offlineRouters = totalRouters - onlineRouters;
            const usagePercent = userData ? Math.min(100, Math.round((totalRouters / maxRouters) * 100)) : 0;

            const getRemainingDays = (expiresAt: any) => {
              if (!expiresAt) return null;
              try {
                const expiresAtDate = expiresAt.seconds
                  ? new Date(expiresAt.seconds * 1000)
                  : new Date(expiresAt);
                const diffTime = expiresAtDate.getTime() - Date.now();
                return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
              } catch (e) {
                return null;
              }
            };

            const getQuotaName = (quota?: string, maxRouters?: number) => {
              if (quota === 'free') return t('dashboard.planFree');
              if (quota === 'quota1') return t('dashboard.planQuota1');
              if (quota === 'quota2') return t('dashboard.planQuota2');
              if (maxRouters) return t('dashboard.planCustom').replace('{count}', String(maxRouters));
              return t('dashboard.planFree');
            };

            const days = userData ? getRemainingDays(userData?.expiresAt) : null;
            const planName = userData ? getQuotaName(userData?.quota, userData?.maxRouters) : null;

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
              <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>{zeroTouchStatus || 'Loading gateways...'}</p>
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
                    <p style={{ fontSize: '12px', margin: 0 }}>Click the "Add Router" button to get started.</p>
                  </div>
                ) : (
                  sortedRouters.map(router => {
                    const wsStatus = wsStatuses.find(s => s.id === router.id);
                    const isOnline = wsStatus?.status === 'online';
                    const isConnectingThis = connectingRouterId === router.id;
                    const routerImg = getRouterImage(router);

                    return (
                      <div
                        key={router.id}
                        className="router-card"
                        onClick={() => {
                          if (!isLoading) {
                            handleConnect(router, router.useVpn !== false);
                          }
                        }}
                        style={{
                          zIndex: activeDropdownId === router.id ? 10 : 1,
                          opacity: isConnectingThis ? 0.85 : (wsStatus ? (isOnline ? 1 : 0.55) : 0.8),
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
                              {isOnline && wsStatus && (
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
                          gridTemplateColumns: 'repeat(5, 1fr)',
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
                                {isOnline && wsStatus ? (wsStatus.activeUsers || 0) : '—'}
                              </strong> {isOnline ? (isRtl ? 'نشط' : 'online') : (isRtl ? 'مستخدم' : 'users')}
                            </span>
                          </div>

                          {/* CPU Load */}
                          <div className="telemetry-grid-cell">
                            <Activity size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap' }}>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>
                                {isOnline && wsStatus && wsStatus.cpuLoad !== undefined ? `${wsStatus.cpuLoad}%` : '—'}
                              </strong> {t('header.cpu')}
                            </span>
                          </div>

                          {/* RAM Usage */}
                          <div className="telemetry-grid-cell" style={{ minWidth: 0 }}>
                            <Cpu size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>
                                {isOnline && wsStatus && wsStatus.totalMemory && wsStatus.freeMemory ? (
                                  `${Math.round((wsStatus.totalMemory - wsStatus.freeMemory) / (1024 * 1024))}M`
                                ) : (
                                  '—'
                                )}
                              </strong> {t('header.ram')}
                            </span>
                          </div>

                          {/* CPU Temp */}
                          <div className="telemetry-grid-cell" style={{ minWidth: 0 }}>
                            <Thermometer size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>
                                {(() => {
                                  const temp = isOnline && wsStatus ? getTemperature(wsStatus) : null;
                                  return temp !== null ? `${temp}°C` : '—';
                                })()}
                              </strong> {t('header.temp')}
                            </span>
                          </div>

                          {/* Uptime */}
                          <div className="telemetry-grid-cell" style={{ minWidth: 0 }}>
                            <Clock size={10} color="var(--primary)" style={{ opacity: isOnline ? 1 : 0.5 }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: '600', color: isOnline ? 'var(--foreground)' : 'var(--text-muted)' }}>
                              {isOnline && wsStatus ? formatUptimeAPI(wsStatus.uptime) : (isRtl ? 'غير نشط' : 'offline')}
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
      )}

      {/* Form View (Add/Edit) */}
      {(currentView === 'add' || currentView === 'edit') && (
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
            <button
              style={{ color: 'var(--text-muted)' }}
              onClick={() => setCurrentView('list')}
            >
              <ArrowLeft size={20} />
            </button>
            <h2 style={{ fontSize: '20px', fontWeight: '700', margin: 0 }}>
              {currentView === 'add' ? t('dashboard.registerNewRouter') : t('dashboard.editRouterConfig')}
            </h2>
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <label className="label">{t('dashboard.deviceLabelProfileName')}</label>
              <input
                type="text"
                className="input-field"
                placeholder={t('dashboard.placeholderDeviceLabel') || ''}
                value={deviceName}
                onChange={e => setDeviceName(e.target.value)}
                disabled={currentView === 'edit'}
                style={{
                  opacity: currentView === 'edit' ? 0.6 : 1,
                  cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                }}
              />
            </div>

            {showLocalIpField ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="label">{t('dashboard.localIpGateway')}</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder={t('dashboard.placeholderLocalIp') || ''}
                    value={ip}
                    onChange={e => setIp(e.target.value)}
                    disabled={currentView === 'edit'}
                    style={{
                      opacity: currentView === 'edit' ? 0.6 : 1,
                      cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                    }}
                  />
                </div>
                <div>
                  <label className="label">{t('dashboard.ssidWifiName')}</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder={t('dashboard.placeholderSsid') || ''}
                    value={wifiName}
                    onChange={e => setWifiName(e.target.value)}
                    disabled={currentView === 'edit'}
                    style={{
                      opacity: currentView === 'edit' ? 0.6 : 1,
                      cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                    }}
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="label">{t('dashboard.ssidWifiName')}</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder={t('dashboard.placeholderSsid') || ''}
                  value={wifiName}
                  onChange={e => setWifiName(e.target.value)}
                  disabled={currentView === 'edit'}
                  style={{
                    opacity: currentView === 'edit' ? 0.6 : 1,
                    cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                  }}
                />
              </div>
            )}

            <div>
              <label className="label">{t('dashboard.hardwareModel')}</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: '8px' }}>
                {(['hap-ax2', 'hap-ax3', 'l009', 'hap-lite', 'hap-ac2', 'hap-ac3', 'hap-ax-lite', 'chr', 'other'] as const).map(model => (
                  <button
                    key={model}
                    type="button"
                    style={{
                      padding: '10px 5px',
                      borderRadius: '8px',
                      border: '1px solid var(--glass-border)',
                      backgroundColor: routerModel === model ? 'var(--primary)' : 'var(--secondary)',
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: '600',
                      textAlign: 'center',
                      cursor: currentView === 'edit' ? 'not-allowed' : 'pointer',
                      opacity: currentView === 'edit' && routerModel !== model ? 0.5 : 1
                    }}
                    onClick={() => {
                      if (currentView !== 'edit') {
                        setRouterModel(model);
                      }
                    }}
                    disabled={currentView === 'edit'}
                  >
                    {model === 'other'
                      ? t('dashboard.otherModel')
                      : model === 'hap-lite'
                        ? 'hAP Lite'
                        : model === 'hap-ac2'
                          ? 'hAP ac²'
                          : model === 'hap-ax2'
                            ? 'hAP ax²'
                            : model === 'hap-ax3'
                              ? 'hAP ax³'
                              : model === 'hap-ac3'
                                ? 'hAP ac³'
                                : model === 'hap-ax-lite'
                                  ? 'hAP ax lite'
                                  : model === 'chr'
                                    ? 'CHR'
                                    : model.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="label">{t('dashboard.adminUsername')}</label>
                <input
                  type="text"
                  className="input-field"
                  value={user}
                  onChange={e => setUser(e.target.value)}
                />
              </div>
              <div>
                <label className="label">{t('dashboard.adminPassword')}</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder={t('dashboard.placeholderPassword') || ''}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>{t('dashboard.authorizedOwners')}</label>
              <input
                type="text"
                className="input-field"
                placeholder={t('dashboard.placeholderOwners') || ''}
                value={ownersList}
                onChange={e => setOwnersList(e.target.value)}
                disabled={currentView === 'edit'}
                style={{
                  width: '100%',
                  opacity: currentView === 'edit' ? 0.6 : 1,
                  cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                }}
              />
            </div>

            {/* Quick Actions Panel */}
            <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '15px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {currentView === 'edit' ? (
                <button
                  className="btn-primary"
                  style={{ width: '100%', gap: '8px' }}
                  disabled={isLoading}
                  onClick={handleUpdateRouter}
                >
                  {isLoading ? t('dashboard.savingChanges') : t('dashboard.saveChanges')}
                </button>
              ) : (
                <button
                  className="btn-primary"
                  style={{ width: '100%' }}
                  onClick={handleGenerateScriptModal}
                >
                  {t('dashboard.generateScriptBtn')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Script Copy Modal */}
      {showScriptModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.85)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '20px',
          zIndex: 9999,
          backdropFilter: 'blur(5px)',
        }}>
          <div className="glass-card" style={{
            width: '100%',
            maxWidth: '650px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            gap: '15px',
            backgroundColor: '#16161a',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={20} /> {t('dashboard.setupScriptTitle')}
              </h3>
              <button
                style={{ color: 'var(--text-muted)', fontSize: '20px', fontWeight: '700' }}
                onClick={() => setShowScriptModal(false)}
              >
                &times;
              </button>
            </div>

            <div style={{ backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', padding: '10px 12px', borderRadius: '8px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '12px', color: '#ef4444', lineHeight: 1.4 }}>
                {t('dashboard.setupScriptNotice')}
              </div>
            </div>

            <div style={{ position: 'relative', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <textarea
                readOnly
                value={generatedScript}
                style={{
                  width: '100%',
                  flex: 1,
                  fontSize: '11px',
                  backgroundColor: '#0c0c0e',
                  border: '1px solid var(--glass-border)',
                  color: '#22c55e',
                  padding: '12px',
                  borderRadius: '8px',
                  resize: 'none',
                  outline: 'none',
                  whiteSpace: 'pre',
                  overflowY: 'auto',
                }}
              />
              <button
                style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  backgroundColor: copied ? 'var(--accent)' : 'var(--primary)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
                }}
                onClick={copyScript}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? t('common.copied') : t('common.copy')}
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                className="btn-primary"
                style={{ padding: '8px 20px', borderRadius: '8px', backgroundColor: 'var(--secondary)', color: 'var(--foreground)' }}
                onClick={() => setShowScriptModal(false)}
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
