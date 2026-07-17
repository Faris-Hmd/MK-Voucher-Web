"use client";

import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { 
  Server, Cpu, Activity, Clock, Users, TrendingUp, Ticket, 
  Settings, ArrowRight, ShieldCheck, Wifi, WifiOff, RefreshCcw, 
  Layers, Laptop, ClipboardList, Thermometer, ChevronRight, Lock,
  Globe
} from 'lucide-react';
import { 
  fetchRouterProfilesAPI, 
  fetchSingleRouterStatusAPI, 
  fetchRevenueStatsAPI, 
  formatUptimeAPI,
  fetchRouterHistoryAPI
} from '@/api';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useLanguage } from '@/context/LanguageContext';
import { useSpeedUnit } from '@/lib/speedUnit';

export default function Home() {
  const [routerId, setRouterId] = useState<string>('');
  const { t, isRtl } = useLanguage();
  const [speedUnit, setSpeedUnit] = useSpeedUnit();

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

  // Telemetry Graph History States
  const [historyData, setHistoryData] = useState<any[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState<boolean>(true);
  const [timeRange, setTimeRange] = useState<number>(24); // default to 24 hours
  const [selectedMetric, setSelectedMetric] = useState<'cpu' | 'ram' | 'users' | 'temp'>('users');
  const [hoveredPoint, setHoveredPoint] = useState<any | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // Fetch telemetry history on mount, active router change, or time range change
  useEffect(() => {
    if (!routerId) return;
    let active = true;
    setIsHistoryLoading(true);
    fetchRouterHistoryAPI(timeRange, 500)
      .then(data => {
        if (active) {
          // Sort chronologically
          const sorted = [...data].sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());
          setHistoryData(sorted);
          setIsHistoryLoading(false);
        }
      })
      .catch(err => {
        console.error('Error fetching history:', err);
        if (active) setIsHistoryLoading(false);
      });
    return () => { active = false; };
  }, [routerId, timeRange]);

  const handleSvgTouchMove = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    if (historyData.length === 0) return;
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    
    let clientX = 0;
    if ('touches' in e) {
      if (e.touches.length === 0) return;
      clientX = e.touches[0].clientX;
    } else {
      clientX = e.clientX;
    }
    
    const x = clientX - rect.left;
    const relativeX = (x / rect.width) * 500; // Map back to 500 width viewbox
    
    const { points } = getChartParams();
    if (points.length === 0) return;

    // Find nearest point
    let nearestIdx = 0;
    let minDist = Infinity;
    points.forEach((p, idx) => {
      const dist = Math.abs(p.x - relativeX);
      if (dist < minDist) {
        minDist = dist;
        nearestIdx = idx;
      }
    });

    setHoverIndex(nearestIdx);
    setHoveredPoint(points[nearestIdx]);
  };

  const handleMouseLeave = () => {
    setHoverIndex(null);
    setHoveredPoint(null);
  };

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

  const getChartParams = () => {
    if (historyData.length === 0) return { points: [], areaPath: '', linePath: '', minVal: 0, maxVal: 100, chartWidth: 450, chartHeight: 145, paddingLeft: 40, paddingTop: 15 };
    
    const values = historyData.map(d => {
      if (selectedMetric === 'cpu') return d.cpu_load ?? 0;
      if (selectedMetric === 'ram') {
        const tot = Number(d.total_memory || 0);
        const fr = Number(d.free_memory || 0);
        return Math.round((tot - fr) / (1024 * 1024));
      }
      if (selectedMetric === 'users') return d.active_users ?? 0;
      if (selectedMetric === 'temp') return Number(d.temperature || 0);
      return 0;
    });

    const minVal = 0;
    let maxVal = Math.max(...values);
    if (selectedMetric === 'cpu') maxVal = 100;
    else if (selectedMetric === 'ram') maxVal = ramTotalMB > 0 ? ramTotalMB : Math.max(32, maxVal * 1.1);
    else if (selectedMetric === 'users') maxVal = Math.max(5, maxVal * 1.2);
    else if (selectedMetric === 'temp') maxVal = Math.max(40, maxVal * 1.2);

    const valRange = maxVal - minVal || 1;

    // SVG grid: 0 to 500 wide, 0 to 180 high (leaving margins)
    const width = 500;
    const height = 180;
    const paddingLeft = 40;
    const paddingRight = 10;
    const paddingTop = 15;
    const paddingBottom = 20;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const points = historyData.map((d, index) => {
      const val = values[index];
      const x = paddingLeft + (index / (historyData.length - 1 || 1)) * chartWidth;
      const y = paddingTop + chartHeight - ((val - minVal) / valRange) * chartHeight;
      return { x, y, value: val, time: new Date(d.recorded_at), raw: d };
    });

    if (points.length === 0) return { points: [], areaPath: '', linePath: '', minVal, maxVal, chartWidth, chartHeight, paddingLeft, paddingTop };

    // Line path
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

    // Area path
    const areaPath = `${linePath} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z`;

    return { points, areaPath, linePath, minVal, maxVal, chartWidth, chartHeight, paddingLeft, paddingTop };
  };

  const isOnline = status?.online ?? false;
  const isStatusLoading = !status && !statusError;
  const temp = getTemperature();

  // Strip interfaces list to wifi/wlan and ether1-5, hiding wg, lo, bridge, etc.
  const filteredInterfaces = (((status as any)?.interfaces as any[]) || []).filter((inf: any) => {
    const name = (inf.name || '').toLowerCase();
    // Explicitly hide wireguard, loopback, bridge, and btj interfaces
    if (name.includes('wg') || name.includes('lo') || name === 'lo' || name.includes('bridge') || name.includes('btj')) {
      return false;
    }
    // Only allow wifi/wlan and ether1-5
    const isWifi = name.includes('wifi') || name.includes('wlan');
    const isEther1to5 = name.includes('ether1') || name.includes('ether2') || name.includes('ether3') || name.includes('ether4') || name.includes('ether5');
    return isWifi || isEther1to5;
  });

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

      {/* Hardware & Session Telemetry (System Health & Performance) */}
      {(isOnline || isStatusLoading) && (
        <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
                {t('dashboard.systemHealth')}
              </h3>
              
              {/* Online/Offline/Connecting Status Badge directly in the header */}
              {isStatusLoading ? (
                <div style={{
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

            {/* Speed Unit Toggle Switch */}
            <div style={{
              display: 'inline-flex',
              backgroundColor: 'var(--secondary)',
              borderRadius: '6px',
              padding: '2px',
              border: '1px solid var(--glass-border)',
              height: '26px',
              alignItems: 'center'
            }}>
              <button
                onClick={() => setSpeedUnit('bits')}
                style={{
                  padding: '0 8px',
                  height: '100%',
                  fontSize: '9.5px',
                  fontWeight: '800',
                  borderRadius: '4px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: speedUnit === 'bits' ? 'var(--primary)' : 'transparent',
                  color: speedUnit === 'bits' ? '#ffffff' : 'var(--text-muted)',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                {isRtl ? 'ميغابت' : 'Mb'}
              </button>
              <button
                onClick={() => setSpeedUnit('bytes')}
                style={{
                  padding: '0 8px',
                  height: '100%',
                  fontSize: '9.5px',
                  fontWeight: '800',
                  borderRadius: '4px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: speedUnit === 'bytes' ? 'var(--primary)' : 'transparent',
                  color: speedUnit === 'bytes' ? '#ffffff' : 'var(--text-muted)',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                {isRtl ? 'ميغابايت' : 'MB'}
              </button>
            </div>
          </div>
          
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: '16px',
            paddingBottom: '4px'
          }}>
            {/* Active Sessions (Connected Users) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                backgroundColor: 'rgba(34, 197, 94, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#22c55e',
                flexShrink: 0
              }}>
                <Users size={18} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  {t('dashboard.activeSessions')}
                </span>
                <span style={{ fontSize: '15px', fontWeight: '800', color: 'var(--foreground)', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {isStatusLoading ? (
                    <span className="animate-pulse" style={{ fontWeight: '500', color: 'var(--text-muted)', fontSize: '12px' }}>{t('common.loading')}</span>
                  ) : isOnline ? (
                    status?.activeUsers ?? 0
                  ) : (
                    '—'
                  )}
                </span>
              </div>
            </div>

            {/* System Uptime */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                backgroundColor: 'rgba(59, 116, 214, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--primary)',
                flexShrink: 0
              }}>
                <Clock size={18} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  {t('dashboard.systemUptime')}
                </span>
                <span style={{ fontSize: '14px', fontWeight: '800', color: 'var(--foreground)', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {isStatusLoading ? (
                    <span className="animate-pulse" style={{ fontWeight: '500', color: 'var(--text-muted)', fontSize: '11px' }}>{t('common.loading')}</span>
                  ) : isOnline && status?.uptime ? (
                    formatUptimeAPI(status.uptime)
                  ) : (
                    '—'
                  )}
                </span>
              </div>
            </div>

            {/* CPU usage circular progress */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ position: 'relative', width: '42px', height: '42px', flexShrink: 0 }}>
                <svg width="42" height="42" style={{ transform: 'rotate(-90deg)' }}>
                  <circle
                    stroke="var(--secondary)"
                    fill="transparent"
                    strokeWidth="3.5"
                    r="17.5"
                    cx="21"
                    cy="21"
                  />
                  <circle
                    stroke={!isStatusLoading && (status?.cpuLoad ?? 0) > 80 ? '#ef4444' : 'var(--primary)'}
                    fill="transparent"
                    strokeWidth="3.5"
                    strokeDasharray={2 * Math.PI * 17.5}
                    strokeDashoffset={2 * Math.PI * 17.5 - (Math.min(isStatusLoading ? 30 : (status?.cpuLoad ?? 0), 100) / 100) * 2 * Math.PI * 17.5}
                    strokeLinecap="round"
                    r="17.5"
                    cx="21"
                    cy="21"
                    className={isStatusLoading ? "animate-pulse" : ""}
                    style={{ transition: 'stroke-dashoffset 0.4s ease' }}
                  />
                </svg>
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '42px',
                  height: '42px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '9.5px',
                  fontWeight: '800',
                  color: 'var(--foreground)'
                }}>
                  {isStatusLoading ? '—' : `${status?.cpuLoad ?? 0}%`}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  {t('dashboard.cpuLoad')}
                </span>
                <span style={{ fontSize: '14px', fontWeight: '800', color: 'var(--foreground)', marginTop: '2px' }}>
                  {isStatusLoading ? (
                    <span className="animate-pulse" style={{ fontWeight: '500', color: 'var(--text-muted)', fontSize: '12px' }}>{t('common.loading')}</span>
                  ) : (
                    `${status?.cpuLoad ?? 0}%`
                  )}
                </span>
              </div>
            </div>

            {/* RAM usage circular progress */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ position: 'relative', width: '42px', height: '42px', flexShrink: 0 }}>
                <svg width="42" height="42" style={{ transform: 'rotate(-90deg)' }}>
                  <circle
                    stroke="var(--secondary)"
                    fill="transparent"
                    strokeWidth="3.5"
                    r="17.5"
                    cx="21"
                    cy="21"
                  />
                  <circle
                    stroke={!isStatusLoading && ramPercent > 85 ? '#ef4444' : 'var(--accent)'}
                    fill="transparent"
                    strokeWidth="3.5"
                    strokeDasharray={2 * Math.PI * 17.5}
                    strokeDashoffset={2 * Math.PI * 17.5 - (Math.min(isStatusLoading ? 45 : ramPercent, 100) / 100) * 2 * Math.PI * 17.5}
                    strokeLinecap="round"
                    r="17.5"
                    cx="21"
                    cy="21"
                    className={isStatusLoading ? "animate-pulse" : ""}
                    style={{ transition: 'stroke-dashoffset 0.4s ease' }}
                  />
                </svg>
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '42px',
                  height: '42px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '9.5px',
                  fontWeight: '800',
                  color: 'var(--foreground)'
                }}>
                  {isStatusLoading ? '—' : `${ramPercent}%`}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  {t('dashboard.memoryRam')}
                </span>
                <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--foreground)', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {isStatusLoading ? (
                    <span className="animate-pulse" style={{ fontWeight: '500', color: 'var(--text-muted)', fontSize: '12px' }}>{t('common.loading')}</span>
                  ) : ramTotalMB > 0 ? (
                    `${ramUsedMB}/${ramTotalMB} MB`
                  ) : (
                    '—'
                  )}
                </span>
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

            {isStatusLoading ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }} className="animate-pulse">
                <Globe size={12} color="var(--primary)" />
                WAN: <strong style={{ color: 'var(--foreground)', fontWeight: '500' }}>{t('common.loading')}</strong>
              </span>
            ) : (status as any)?.wanInterface ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Globe size={12} color="var(--primary)" />
                WAN ({(status as any).wanInterface}): <strong style={{ color: 'var(--foreground)' }}>
                  ↓{formatSpeed((status as any).wanRxSpeed)} / ↑{formatSpeed((status as any).wanTxSpeed)}
                </strong>
              </span>
            ) : null}
          </div>
        </div>
      )}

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



      {/* Telemetry History Graph Card */}
      {(isOnline || isStatusLoading) && (
        <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
              {isRtl ? 'مخطط تحليلات الأجهزة' : 'Telemetry Analytics Chart'}
            </h3>
            
            <div style={{ display: 'flex', gap: '6px' }}>
              {[
                { label: isRtl ? '١٢ ساعة' : '12H', value: 12 },
                { label: isRtl ? '٢٤ ساعة' : '24H', value: 24 },
                { label: isRtl ? '٧ أيام' : '7D', value: 168 }
              ].map(tRange => (
                <button
                  key={tRange.value}
                  onClick={() => setTimeRange(tRange.value)}
                  style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    padding: '4px 10px',
                    borderRadius: '6px',
                    backgroundColor: timeRange === tRange.value ? 'var(--primary)' : 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--glass-border)',
                    color: timeRange === tRange.value ? '#ffffff' : 'var(--text-muted)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  {tRange.label}
                </button>
              ))}
            </div>
          </div>

          {/* Metric Selector Tabs */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'users', label: isRtl ? 'المستخدمين' : 'Users', color: '#10b981', icon: Users },
              { id: 'cpu', label: isRtl ? 'المعالج' : 'CPU', color: '#3b82f6', icon: Cpu },
              { id: 'ram', label: isRtl ? 'الذاكرة' : 'RAM', color: '#a855f7', icon: Activity },
              { id: 'temp', label: isRtl ? 'الحرارة' : 'Temp', color: '#f97316', icon: Thermometer }
            ].map(m => {
              const IconComp = m.icon;
              const isSelected = selectedMetric === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedMetric(m.id as any)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '11.5px',
                    fontWeight: '700',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    backgroundColor: isSelected ? `${m.color}18` : 'rgba(255,255,255,0.02)',
                    border: isSelected ? `1px solid ${m.color}60` : '1px solid var(--glass-border)',
                    color: isSelected ? m.color : 'var(--text-muted)',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <IconComp size={12} color={isSelected ? m.color : 'var(--text-muted)'} />
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Chart Display Area */}
          <div style={{
            position: 'relative',
            width: '100%',
            height: '210px',
            backgroundColor: 'rgba(255,255,255,0.01)',
            borderRadius: '12px',
            border: '1px solid var(--glass-border)',
            padding: '12px',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden'
          }}>
            {isHistoryLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '12px' }}>
                <span className="animate-pulse">{isRtl ? 'جاري تحميل سجل التليمتري...' : 'Loading telemetry history...'}</span>
              </div>
            ) : historyData.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
                {isRtl ? 'لا يوجد سجل بيانات متوفر' : 'No history data available'}
              </div>
            ) : (() => {
              const { points, areaPath, linePath, minVal, maxVal, chartWidth, chartHeight, paddingLeft, paddingTop } = getChartParams();
              const activeColor = 
                selectedMetric === 'users' ? '#10b981' :
                selectedMetric === 'cpu' ? '#3b82f6' :
                selectedMetric === 'ram' ? '#a855f7' : '#f97316';

              // Format Y-axis grid labels
              const gridLines = [0, 0.25, 0.5, 0.75, 1];

              return (
                <svg
                  width="100%"
                  height="100%"
                  viewBox="0 0 500 200"
                  preserveAspectRatio="none"
                  onMouseMove={handleSvgTouchMove}
                  onTouchMove={handleSvgTouchMove}
                  onMouseLeave={handleMouseLeave}
                  onTouchEnd={handleMouseLeave}
                  style={{ overflow: 'visible', cursor: 'crosshair', direction: 'ltr' }}
                >
                  <defs>
                    <linearGradient id={`gradient-${selectedMetric}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={activeColor} stopOpacity="0.3" />
                      <stop offset="100%" stopColor={activeColor} stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal grid lines */}
                  {gridLines.map(ratio => {
                    const y = paddingTop + chartHeight - ratio * chartHeight;
                    const val = Math.round(minVal + ratio * (maxVal - minVal));
                    return (
                      <g key={ratio} style={{ opacity: 0.15 }}>
                        <line
                          x1={paddingLeft}
                          y1={y}
                          x2={500 - 10}
                          y2={y}
                          stroke="#ffffff"
                          strokeWidth="0.8"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={paddingLeft - 8}
                          y={y + 3}
                          fill="var(--text-muted)"
                          fontSize="8"
                          textAnchor="end"
                          style={{ fontFamily: 'monospace', fontWeight: '600' }}
                        >
                          {val}
                          {selectedMetric === 'cpu' ? '%' : ''}
                          {selectedMetric === 'ram' ? 'M' : ''}
                          {selectedMetric === 'temp' ? '°' : ''}
                        </text>
                      </g>
                    );
                  })}

                  {/* Area Fill */}
                  {areaPath && (
                    <path
                      d={areaPath}
                      fill={`url(#gradient-${selectedMetric})`}
                      style={{ transition: 'all 0.3s ease' }}
                    />
                  )}

                  {/* Line Stroke */}
                  {linePath && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke={activeColor}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ transition: 'all 0.3s ease' }}
                    />
                  )}

                  {/* Interactive marker line */}
                  {hoveredPoint && (
                    <line
                      x1={hoveredPoint.x}
                      y1={paddingTop}
                      x2={hoveredPoint.x}
                      y2={paddingTop + chartHeight}
                      stroke="var(--foreground)"
                      strokeOpacity="0.3"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Hovered point circle */}
                  {hoveredPoint && (
                    <circle
                      cx={hoveredPoint.x}
                      cy={hoveredPoint.y}
                      r="4.5"
                      fill={activeColor}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      style={{ filter: 'drop-shadow(0 0 3px rgba(255,255,255,0.8))' }}
                    />
                  )}

                  {/* Hover tooltip box (rendered in SVG space for seamless viewport alignment) */}
                  {hoveredPoint && (() => {
                    const formatTooltipVal = (v: number) => {
                      if (selectedMetric === 'cpu') return `${v}%`;
                      if (selectedMetric === 'ram') return `${v} MB`;
                      if (selectedMetric === 'users') return `${v} ${isRtl ? 'مستخدم' : 'users'}`;
                      return `${v}°C`;
                    };
                    const getMetricLabel = () => {
                      if (selectedMetric === 'cpu') return isRtl ? 'حمل المعالج' : 'CPU Load';
                      if (selectedMetric === 'ram') return isRtl ? 'استخدام الذاكرة' : 'RAM Usage';
                      if (selectedMetric === 'users') return isRtl ? 'المستخدمين النشطين' : 'Active Users';
                      return isRtl ? 'درجة الحرارة' : 'Temperature';
                    };
                    const timeStr = hoveredPoint.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    const dateStr = hoveredPoint.time.toLocaleDateString([], { month: 'short', day: 'numeric' });
                    const valText = formatTooltipVal(hoveredPoint.value);
                    const metricName = getMetricLabel();
                    
                    // Put tooltip in top-right or top-left depending on hover position to prevent overflow
                    const isRight = hoveredPoint.x > 250;
                    const tooltipWidth = 175;
                    const tooltipHeight = 44;
                    const tooltipX = isRight ? hoveredPoint.x - tooltipWidth - 12 : hoveredPoint.x + 12;
                    const tooltipY = Math.max(10, hoveredPoint.y - tooltipHeight - 10);

                    return (
                      <g transform={`translate(${tooltipX}, ${tooltipY})`}>
                        <rect
                          width={tooltipWidth}
                          height={tooltipHeight}
                          rx="8"
                          fill="rgba(15, 23, 42, 0.95)"
                          stroke="var(--glass-border)"
                          strokeWidth="1.2"
                          style={{ filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.5))' }}
                        />
                        {/* Colored left/right indicator bar */}
                        <rect
                          x={isRtl ? tooltipWidth - 4 : 0}
                          y="0"
                          width="4"
                          height={tooltipHeight}
                          fill={activeColor}
                          rx="2"
                        />
                        {/* Line 1: Date & Time */}
                        <text
                          x={isRtl ? tooltipWidth - 14 : 14}
                          y="17"
                          fill="var(--text-muted)"
                          fontSize="9.5"
                          fontWeight="500"
                          textAnchor={isRtl ? "end" : "start"}
                          style={{ fontFamily: 'inherit' }}
                        >
                          {`${dateStr}, ${timeStr}`}
                        </text>
                        {/* Line 2: Metric name & value */}
                        <text
                          x={isRtl ? tooltipWidth - 14 : 14}
                          y="32"
                          fill="#ffffff"
                          fontSize="11.5"
                          fontWeight="700"
                          textAnchor={isRtl ? "end" : "start"}
                          style={{ fontFamily: 'inherit' }}
                        >
                          {isRtl ? `${metricName}: ${valText}` : `${metricName}: ${valText}`}
                        </text>
                      </g>
                    );
                  })()}
                </svg>
              );
            })()}
          </div>
        </div>
      )}

      {/* Interface Speeds Card */}
      {(isOnline || isStatusLoading) && filteredInterfaces.length > 0 && (
        <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
              {isRtl ? 'واجهات الشبكة' : 'Network Interfaces'}
            </h3>
            {(status as any)?.wanInterface && (
              <span style={{
                fontSize: '11px',
                color: 'var(--primary)',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                backgroundColor: 'rgba(59, 116, 214, 0.1)',
                padding: '3px 8px',
                borderRadius: '6px'
              }}>
                <Globe size={12} />
                WAN: {String((status as any).wanInterface)}
              </span>
            )}
          </div>
          
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))',
            gap: '8px',
            paddingRight: isRtl ? '0' : '4px',
            paddingLeft: isRtl ? '4px' : '0'
          }}>
            {filteredInterfaces.map((inf: any) => {
              const isWan = (status as any).wanInterface === inf.name;
              return (
                <div key={inf.name} style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  border: isWan ? '1px solid rgba(59, 116, 214, 0.4)' : '1px solid var(--glass-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  opacity: inf.running ? 1 : 0.6,
                  transition: 'all 0.2s ease',
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)'
                }}>
                  {isWan && (
                    <div style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '2.5px',
                      backgroundColor: 'var(--primary)'
                    }} />
                  )}
                  
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {inf.name}
                    </span>
                    <span style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: inf.running ? '#10B981' : '#ef4444',
                      boxShadow: inf.running ? '0 0 4px rgba(16, 185, 129, 0.6)' : 'none',
                      flexShrink: 0
                    }} />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontFamily: 'monospace', fontSize: '11px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#22c55e', fontWeight: 'bold' }}>↓</span>
                      <span style={{ color: 'var(--foreground)', fontWeight: '750' }}>{formatSpeed(inf.rxSpeed)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>↑</span>
                      <span style={{ color: 'var(--foreground)', fontWeight: '750' }}>{formatSpeed(inf.txSpeed)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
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
