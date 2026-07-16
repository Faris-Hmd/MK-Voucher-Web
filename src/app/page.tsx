"use client";

import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { 
  Server, Cpu, Activity, Clock, Users, TrendingUp, Ticket, 
  Settings, ArrowRight, ShieldCheck, Wifi, WifiOff, RefreshCcw, 
  Layers, Laptop, ClipboardList, Thermometer, ChevronRight, Lock
} from 'lucide-react';
import { 
  fetchRouterProfilesAPI, 
  fetchSingleRouterStatusAPI, 
  fetchRevenueStatsAPI, 
  formatUptimeAPI 
} from '@/api';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useLanguage } from '@/context/LanguageContext';

export default function Home() {
  const [routerId, setRouterId] = useState<string>('');
  const { t, isRtl } = useLanguage();

  const [showPasswordWarning, setShowPasswordWarning] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || '');
      const storedUserData = localStorage.getItem('@user_data');
      if (storedUserData) {
        try {
          const parsed = JSON.parse(storedUserData);
          if (parsed && parsed.hasPassword === false) {
            const dismissed = sessionStorage.getItem('dismissedPasswordWarning');
            if (!dismissed) {
              setShowPasswordWarning(true);
            }
          }
        } catch (e) {}
      }
    }
  }, []);

  // 1. Fetch all router profiles to find our selected one
  const { data: profiles, error: profilesError, mutate: mutateProfiles } = useSWR(
    routerId ? 'router-profiles' : null,
    fetchRouterProfilesAPI,
    { revalidateOnFocus: true }
  );

  // 2. Fetch the telemetry / live status of this specific router
  const { data: status, error: statusError, mutate: mutateStatus, isValidating: isStatusValidating } = useSWR(
    routerId ? `router-status-${routerId}` : null,
    () => fetchSingleRouterStatusAPI(routerId),
    { 
      revalidateOnFocus: true, 
      refreshInterval: 10000 // refresh telemetry every 10 seconds
    }
  );

  // 3. Fetch revenue stats
  const { data: revenue, error: revenueError, mutate: mutateRevenue } = useSWR(
    routerId ? `router-revenue-${routerId}` : null,
    () => {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 30);
      const startDateStr = start.toISOString().split('T')[0];
      const endDateStr = end.toISOString().split('T')[0];
      return fetchRevenueStatsAPI(startDateStr, endDateStr);
    },
    { revalidateOnFocus: true }
  );

  if (!routerId) {
    return null; // Let ClientLayout handle router selection overlay
  }

  const activeRouter = profiles?.find(r => r.id === routerId);

  const handleRefresh = async () => {
    await Promise.all([mutateProfiles(), mutateStatus(), mutateRevenue()]);
  };

  const getTemperature = (): number | null => {
    const health = (status as any)?.health;
    if (health == null) return null;

    // Format 1: Array of {name, value} objects (RouterOS 7.x)
    if (Array.isArray(health)) {
      const entry = health.find((i: any) =>
        i.name === 'temperature' ||
        i.name === 'cpu-temperature' ||
        i.name === 'board-temperature1'
      );
      return entry?.value ?? null;
    }

    // Format 2: Plain object — use ?? so 0°C is treated as valid
    if (typeof health === 'object') {
      const val = health.temperature ?? health['cpu-temperature'] ?? health['board-temperature1'] ?? null;
      return val !== null ? Number(val) : null;
    }

    return null;
  };

  // RAM calculations
  let ramPercent = 0;
  let ramUsedMB = 0;
  let ramTotalMB = 0;
  if (status?.totalMemory && status?.freeMemory) {
    const total = Number(status.totalMemory);
    const free = Number(status.freeMemory);
    const used = total - free;
    ramPercent = Math.min(100, Math.round((used / total) * 100));
    ramUsedMB = Math.round(used / (1024 * 1024));
    ramTotalMB = Math.round(total / (1024 * 1024));
  }

  const isOnline = status?.online ?? false;
  const isStatusLoading = !status && !statusError;
  const temp = getTemperature();

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {showPasswordWarning && (
        <div className="glass-card" style={{
          borderColor: 'rgba(245, 158, 11, 0.3)',
          backgroundColor: 'rgba(245, 158, 11, 0.06)',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          padding: '16px 20px',
          borderRadius: '12px',
          position: 'relative'
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#f59e0b',
            flexShrink: 0
          }}>
            <Lock size={20} />
          </div>
          <div style={{ flex: 1, paddingRight: '24px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: '750', color: '#f59e0b', margin: 0 }}>
              {t('account.unsetPasswordWarningTitle')}
            </h4>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 0', lineHeight: 1.4 }}>
              {t('account.unsetPasswordWarningDesc')}{' '}
              <Link href="/account" style={{ color: 'var(--primary)', fontWeight: '700', textDecoration: 'none' }}>
                {t('account.unsetPasswordWarningSetBtn')}
              </Link>
            </p>
          </div>
          <button 
            onClick={() => {
              setShowPasswordWarning(false);
              sessionStorage.setItem('dismissedPasswordWarning', 'true');
            }}
            style={{
              position: 'absolute',
              top: '12px',
              right: '16px',
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '18px',
              cursor: 'pointer',
              padding: '4px',
              lineHeight: 1
            }}
          >
            &times;
          </button>
        </div>
      )}

      {/* Header section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--foreground)', margin: 0, letterSpacing: '-0.5px' }}>
            {activeRouter?.name || t('sidebar.dashboard')}
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 0' }}>
            {activeRouter?.model || 'MikroTik Gateway'} · {activeRouter?.ip || 'Remote VPN'}
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isStatusValidating}
          style={{
            padding: '8px',
            borderRadius: '10px',
            backgroundColor: 'var(--secondary)',
            border: '1px solid var(--glass-border)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--primary)',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--glass-border)'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--secondary)'}
          title={t('common.loading')}
        >
          <RefreshCcw size={16} className={isStatusValidating ? 'spinner' : ''} />
        </button>
      </div>

      {/* Router Connection Status Banner */}
      {!isOnline && !isStatusLoading && (
        <div className="glass-card" style={{
          borderColor: 'rgba(239, 68, 68, 0.3)',
          backgroundColor: 'rgba(239, 68, 68, 0.06)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '14px 18px',
          borderRadius: '12px'
        }}>
          <WifiOff size={20} color="#ef4444" />
          <div style={{ flex: 1 }}>
            <h4 style={{ fontSize: '13.5px', fontWeight: '700', color: '#ef4444', margin: 0 }}>{t('dashboard.routerOffline')}</h4>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
              {t('dashboard.routerOfflineDesc')}
            </p>
          </div>
        </div>
      )}

      {/* Grid of Telemetry Cards */}
      <div className="telemetry-grid" style={{ marginBottom: '16px' }}>
        {/* Active Hotspot Users Card */}
        <div className="glass-card telemetry-card" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          padding: '20px',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <div style={{
            width: '46px',
            height: '46px',
            borderRadius: '12px',
            backgroundColor: isStatusLoading 
              ? 'rgba(59, 116, 214, 0.08)' 
              : isOnline 
                ? 'rgba(34, 197, 94, 0.12)' 
                : 'rgba(255, 255, 255, 0.05)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isStatusLoading 
              ? 'var(--primary)' 
              : isOnline 
                ? '#22c55e' 
                : 'var(--text-muted)'
          }} className={`telemetry-icon-container ${isStatusLoading ? "animate-pulse" : ""}`}>
            <Users size={22} className="telemetry-icon" />
          </div>
          <div style={{ flex: 1 }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {t('dashboard.activeSessions')}
            </span>
            <h3 className="telemetry-value" style={{ fontSize: '26px', fontWeight: '800', margin: '4px 0 0', color: 'var(--foreground)' }}>
              {isStatusLoading ? (
                <span className="animate-pulse" style={{ fontSize: '16px', color: 'var(--text-muted)' }}>{t('common.loading')}</span>
              ) : isOnline ? (
                status?.activeUsers ?? 0
              ) : (
                '—'
              )}
            </h3>
          </div>
          {isStatusLoading ? (
            <div style={{
              position: 'absolute',
              top: '16px',
              right: isRtl ? 'auto' : '16px',
              left: isRtl ? '16px' : 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: 'rgba(59, 116, 214, 0.12)',
              padding: '2px 6px',
              borderRadius: '6px'
            }} className="status-badge animate-pulse">
              <span className="status-dot" style={{ width: '6px', height: '6px', backgroundColor: 'var(--primary)', borderRadius: '50%', display: 'inline-block' }} />
              <span style={{ fontSize: '9px', fontWeight: '700', color: 'var(--primary)', textTransform: 'uppercase' }}>{t('dashboard.connectingBadge')}</span>
            </div>
          ) : isOnline ? (
            <div style={{
              position: 'absolute',
              top: '16px',
              right: isRtl ? 'auto' : '16px',
              left: isRtl ? '16px' : 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: 'rgba(34, 197, 94, 0.12)',
              padding: '2px 6px',
              borderRadius: '6px'
            }} className="status-badge">
              <span className="status-dot" style={{ width: '6px', height: '6px', backgroundColor: '#22c55e', borderRadius: '50%', display: 'inline-block' }} />
              <span style={{ fontSize: '9px', fontWeight: '700', color: '#22c55e', textTransform: 'uppercase' }}>{t('common.online')}</span>
            </div>
          ) : (
            <div style={{
              position: 'absolute',
              top: '16px',
              right: isRtl ? 'auto' : '16px',
              left: isRtl ? '16px' : 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              padding: '2px 6px',
              borderRadius: '6px'
            }} className="status-badge">
              <span className="status-dot" style={{ width: '6px', height: '6px', backgroundColor: '#ef4444', borderRadius: '50%', display: 'inline-block' }} />
              <span style={{ fontSize: '9px', fontWeight: '700', color: '#ef4444', textTransform: 'uppercase' }}>{t('common.offline')}</span>
            </div>
          )}
        </div>

        {/* Uptime Card */}
        <div className="glass-card telemetry-card" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          padding: '20px'
        }}>
          <div style={{
            width: '46px',
            height: '46px',
            borderRadius: '12px',
            backgroundColor: isStatusLoading 
              ? 'rgba(59, 116, 214, 0.08)' 
              : 'rgba(59, 116, 214, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--primary)'
          }} className={`telemetry-icon-container ${isStatusLoading ? "animate-pulse" : ""}`}>
            <Clock size={22} className="telemetry-icon" />
          </div>
          <div style={{ flex: 1 }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {t('dashboard.systemUptime')}
            </span>
            <h3 className="telemetry-value" style={{ fontSize: '20px', fontWeight: '800', margin: '6px 0 0', color: 'var(--foreground)' }}>
              {isStatusLoading ? (
                <span className="animate-pulse" style={{ fontSize: '14px', color: 'var(--text-muted)' }}>{t('common.loading')}</span>
              ) : isOnline && status?.uptime ? (
                formatUptimeAPI(status.uptime)
              ) : (
                '—'
              )}
            </h3>
          </div>
        </div>
      </div>

      {/* Quick shortcuts menu */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
          {t('dashboard.quickActions')}
        </h3>
        
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
          gap: '12px'
        }}>
          {/* Voucher Shortcut */}
          <Link href="/vouchers" className="glass-card" style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            padding: '14px',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'background-color 0.2s ease',
            color: 'inherit'
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--secondary)'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--card-bg)'}
          >
            <Ticket size={20} color="var(--primary)" />
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>{t('dashboard.addVoucher')}</span>
          </Link>

          {/* Batch Shortcut */}
          <Link href="/batch" className="glass-card" style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            padding: '14px',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'background-color 0.2s ease',
            color: 'inherit'
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--secondary)'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--card-bg)'}
          >
            <Layers size={20} color="var(--accent)" />
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>{t('sidebar.batchPrint')}</span>
          </Link>

          {/* Devices Shortcut */}
          <Link href="/aps" className="glass-card" style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            padding: '14px',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'background-color 0.2s ease',
            color: 'inherit'
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--secondary)'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--card-bg)'}
          >
            <Laptop size={20} color="#a855f7" />
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>{t('dashboard.bypassedDevices')}</span>
          </Link>

          {/* Revenue Shortcut */}
          <Link href="/revenue" className="glass-card" style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            padding: '14px',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'background-color 0.2s ease',
            color: 'inherit'
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--secondary)'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--card-bg)'}
          >
            <TrendingUp size={20} color="#22c55e" />
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>{t('sidebar.revenue')}</span>
          </Link>

          {/* Router Settings Shortcut */}
          <Link href="/settings" className="glass-card" style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            padding: '14px',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'background-color 0.2s ease',
            color: 'inherit'
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--secondary)'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--card-bg)'}
          >
            <Settings size={20} color="var(--text-muted)" />
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>{t('settings.title')}</span>
          </Link>
        </div>
      </div>

      {/* Hardware Telemetry Progress bars */}
      {(isOnline || isStatusLoading) && (
        <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
            {t('dashboard.systemHealth')}
          </h3>
          
          <div className="grid-2col" style={{ gap: '20px' }}>
            {/* CPU usage progress bar */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontWeight: '600' }}>
                  <Cpu size={14} color="var(--primary)" /> {t('dashboard.cpuLoad')}
                </span>
                <strong style={{ color: 'var(--foreground)' }}>
                  {isStatusLoading ? (
                    <span className="animate-pulse" style={{ fontWeight: '500', color: 'var(--text-muted)' }}>{t('common.loading')}</span>
                  ) : (
                    `${status?.cpuLoad ?? 0}%`
                  )}
                </strong>
              </div>
              <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--secondary)', borderRadius: '4px', overflow: 'hidden' }} className={isStatusLoading ? "animate-pulse" : ""}>
                <div style={{ 
                  width: isStatusLoading ? '30%' : `${status?.cpuLoad ?? 0}%`, 
                  height: '100%', 
                  backgroundColor: !isStatusLoading && (status?.cpuLoad ?? 0) > 80 ? '#ef4444' : 'var(--primary)',
                  borderRadius: '4px',
                  transition: 'width 0.4s ease'
                }} />
              </div>
            </div>

            {/* RAM usage progress bar */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontWeight: '600' }}>
                  <Activity size={14} color="var(--accent)" /> {t('dashboard.memoryRam')}
                </span>
                <strong style={{ color: 'var(--foreground)' }}>
                  {isStatusLoading ? (
                    <span className="animate-pulse" style={{ fontWeight: '500', color: 'var(--text-muted)' }}>{t('common.loading')}</span>
                  ) : ramTotalMB > 0 ? (
                    `${ramUsedMB} / ${ramTotalMB} MB (${ramPercent}%)`
                  ) : (
                    '—'
                  )}
                </strong>
              </div>
              <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--secondary)', borderRadius: '4px', overflow: 'hidden' }} className={isStatusLoading ? "animate-pulse" : ""}>
                <div style={{ 
                  width: isStatusLoading ? '45%' : `${ramPercent}%`, 
                  height: '100%', 
                  backgroundColor: !isStatusLoading && ramPercent > 85 ? '#ef4444' : 'var(--accent)',
                  borderRadius: '4px',
                  transition: 'width 0.4s ease'
                }} />
              </div>
            </div>
          </div>

          {/* Temperature & system metadata */}
          <div style={{ 
            display: 'flex', 
            gap: '16px', 
            flexWrap: 'wrap', 
            paddingTop: '12px', 
            borderTop: '1px solid var(--glass-border)',
            fontSize: '11px',
            color: 'var(--text-muted)'
          }}>
            {isStatusLoading ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }} className="animate-pulse">
                <Thermometer size={12} color="var(--primary)" />
                {t('dashboard.cpuTemp')}: <strong style={{ color: 'var(--foreground)', fontWeight: '500' }}>{t('common.loading')}</strong>
              </span>
            ) : temp !== null ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Thermometer size={12} color="var(--primary)" />
                {t('dashboard.cpuTemp')}: <strong style={{ color: 'var(--foreground)' }}>{temp}°C</strong>
              </span>
            ) : null}
            
            {isStatusLoading ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }} className="animate-pulse">
                <ShieldCheck size={12} color="var(--accent)" />
                {t('dashboard.ssidConfigured')}: <strong style={{ color: 'var(--foreground)', fontWeight: '500' }}>{t('common.loading')}</strong>
              </span>
            ) : (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={12} color="var(--accent)" />
                {t('dashboard.ssidConfigured')}: <strong style={{ color: 'var(--foreground)' }}>{status?.wifiName || activeRouter?.wifiName || 'ود الجاك واي فاي'}</strong>
              </span>
            )}

            {isStatusLoading ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }} className="animate-pulse">
                <Server size={12} color="var(--primary)" />
                {t('dashboard.timezone')}: <strong style={{ color: 'var(--foreground)', fontWeight: '500' }}>{t('common.loading')}</strong>
              </span>
            ) : (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Server size={12} color="var(--primary)" />
                {t('dashboard.timezone')}: <strong style={{ color: 'var(--foreground)' }}>{status?.timezone || activeRouter?.timezone || 'GMT'}</strong>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Revenue Stats Summary card */}
      {revenue && (
        <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
              {t('dashboard.revenueSummary')}
            </h3>
            <Link href="/revenue" style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
              {t('revenue.detailedStats')} <ChevronRight size={12} style={{ transform: isRtl ? 'rotate(180deg)' : 'none' }} />
            </Link>
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', marginTop: '4px' }}>
            <div style={{ flex: 1, minWidth: '140px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>
                {t('revenue.statsTotal')} ({t('last30Days')})
              </span>
              <strong style={{ fontSize: '20px', fontWeight: '800', color: 'var(--accent)' }}>
                {revenue.totalRevenue ? `${revenue.totalRevenue.toLocaleString()} SDG` : '0 SDG'}
              </strong>
            </div>

            <div style={{ flex: 1, minWidth: '140px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>{t('revenue.vouchersSold')}</span>
              <strong style={{ fontSize: '20px', fontWeight: '800', color: 'var(--foreground)' }}>
                {revenue.totalVouchers ?? 0}
              </strong>
            </div>

            {revenue.profiles && revenue.profiles.length > 0 && (
              <div style={{ flex: 2, minWidth: '220px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>{t('revenue.topSellingProfile')}</span>
                <span className="badge-voucher" style={{ fontSize: '11px', padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Ticket size={12} />
                  {revenue.profiles[0].profile} ({revenue.profiles[0].count} {t('revenue.sold')} · {revenue.profiles[0].revenue.toLocaleString()} SDG)
                </span>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
