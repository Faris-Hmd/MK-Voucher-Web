"use client";

import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { 
  Server, Cpu, Activity, Clock, Users, TrendingUp, Ticket, 
  Settings, ArrowRight, ShieldCheck, Wifi, WifiOff, RefreshCcw, 
  Layers, Laptop, ClipboardList, Thermometer, ChevronRight
} from 'lucide-react';
import { 
  fetchRouterProfilesAPI, 
  fetchSingleRouterStatusAPI, 
  fetchRevenueStatsAPI, 
  formatUptimeAPI 
} from '@/api';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function Home() {
  const [routerId, setRouterId] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || '');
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
    () => fetchRevenueStatsAPI(),
    { revalidateOnFocus: true }
  );

  if (!routerId) {
    return null; // Let ClientLayout handle router selection overlay
  }

  const activeRouter = profiles?.find(r => r.id === routerId);
  const isLoading = !profiles && !status && !profilesError && !statusError;

  const handleRefresh = async () => {
    await Promise.all([mutateProfiles(), mutateStatus(), mutateRevenue()]);
  };

  const getTemperature = () => {
    if (!status) return null;
    const temp = (status as any).health?.temperature || (status as any).health?.['cpu-temperature'];
    if (temp !== undefined) return temp;
    // Check if health is an array
    if (Array.isArray((status as any).health)) {
      const t = (status as any).health.find((i: any) => i.name === 'temperature' || i.name === 'cpu-temperature');
      return t ? t.value : null;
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
  const temp = getTemperature();

  return (
    <div style={{ padding: '16px', maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {isLoading && <LoadingSpinner overlay message="Fetching router telemetry..." />}

      {/* Header section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--foreground)', margin: 0, letterSpacing: '-0.5px' }}>
            {activeRouter?.name || 'Router Dashboard'}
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
          title="Refresh Data"
        >
          <RefreshCcw size={16} className={isStatusValidating ? 'spinner' : ''} />
        </button>
      </div>

      {/* Router Connection Status Banner */}
      {!isOnline && !isLoading && (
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
            <h4 style={{ fontSize: '13.5px', fontWeight: '700', color: '#ef4444', margin: 0 }}>Router Offline</h4>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
              Unable to reach the router. Please check your VPN tunnel, internet connection, or credentials.
            </p>
          </div>
        </div>
      )}

      {/* Grid of Telemetry Cards */}
      <div className="grid-2col" style={{ gap: '16px' }}>
        {/* Active Hotspot Users Card */}
        <div className="glass-card" style={{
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
            backgroundColor: isOnline ? 'rgba(34, 197, 94, 0.12)' : 'rgba(255, 255, 255, 0.05)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isOnline ? '#22c55e' : 'var(--text-muted)'
          }}>
            <Users size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Active Sessions
            </span>
            <h3 style={{ fontSize: '26px', fontWeight: '800', margin: '4px 0 0', color: 'var(--foreground)' }}>
              {isOnline ? status?.activeUsers ?? 0 : '—'}
            </h3>
          </div>
          {isOnline && (
            <div style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: 'rgba(34, 197, 94, 0.12)',
              padding: '2px 6px',
              borderRadius: '6px'
            }}>
              <span className="status-dot" style={{ width: '6px', height: '6px', backgroundColor: '#22c55e', borderRadius: '50%', display: 'inline-block' }} />
              <span style={{ fontSize: '9px', fontWeight: '700', color: '#22c55e', textTransform: 'uppercase' }}>Online</span>
            </div>
          )}
        </div>

        {/* Uptime Card */}
        <div className="glass-card" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          padding: '20px'
        }}>
          <div style={{
            width: '46px',
            height: '46px',
            borderRadius: '12px',
            backgroundColor: 'rgba(59, 116, 214, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--primary)'
          }}>
            <Clock size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              System Uptime
            </span>
            <h3 style={{ fontSize: '20px', fontWeight: '800', margin: '6px 0 0', color: 'var(--foreground)' }}>
              {isOnline && status?.uptime ? formatUptimeAPI(status.uptime) : '—'}
            </h3>
          </div>
        </div>
      </div>

      {/* Quick shortcuts menu */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
          Quick Navigation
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
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>Create Vouchers</span>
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
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>Batch & Print</span>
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
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>Bypassed Devices</span>
          </Link>

          {/* Audit Logs Shortcut */}
          <Link href="/records" className="glass-card" style={{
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
            <ClipboardList size={20} color="#eab308" />
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>Audit Trails</span>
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
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>Router Config</span>
          </Link>
        </div>
      </div>

      {/* Hardware Telemetry Progress bars */}
      {isOnline && (
        <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
            System Health & Performance
          </h3>
          
          <div className="grid-2col" style={{ gap: '20px' }}>
            {/* CPU usage progress bar */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontWeight: '600' }}>
                  <Cpu size={14} color="var(--primary)" /> CPU Load
                </span>
                <strong style={{ color: 'var(--foreground)' }}>{status?.cpuLoad ?? 0}%</strong>
              </div>
              <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--secondary)', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ 
                  width: `${status?.cpuLoad ?? 0}%`, 
                  height: '100%', 
                  backgroundColor: (status?.cpuLoad ?? 0) > 80 ? '#ef4444' : 'var(--primary)',
                  borderRadius: '4px',
                  transition: 'width 0.4s ease'
                }} />
              </div>
            </div>

            {/* RAM usage progress bar */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontWeight: '600' }}>
                  <Activity size={14} color="var(--accent)" /> Memory (RAM)
                </span>
                <strong style={{ color: 'var(--foreground)' }}>
                  {ramTotalMB > 0 ? `${ramUsedMB} / ${ramTotalMB} MB (${ramPercent}%)` : '—'}
                </strong>
              </div>
              <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--secondary)', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ 
                  width: `${ramPercent}%`, 
                  height: '100%', 
                  backgroundColor: ramPercent > 85 ? '#ef4444' : 'var(--accent)',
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
            {temp !== null && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Thermometer size={12} color="var(--primary)" />
                CPU Temp: <strong style={{ color: 'var(--foreground)' }}>{temp}°C</strong>
              </span>
            )}
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ShieldCheck size={12} color="var(--accent)" />
              SSID Configured: <strong style={{ color: 'var(--foreground)' }}>{status?.wifiName || activeRouter?.wifiName || 'ود الجاك واي فاي'}</strong>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Server size={12} color="var(--primary)" />
              Timezone: <strong style={{ color: 'var(--foreground)' }}>{status?.timezone || activeRouter?.timezone || 'GMT'}</strong>
            </span>
          </div>
        </div>
      )}

      {/* Revenue Stats Summary card */}
      {revenue && (
        <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
              Revenue Performance
            </h3>
            <Link href="/revenue" style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
              Detailed Stats <ChevronRight size={12} />
            </Link>
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', marginTop: '4px' }}>
            <div style={{ flex: 1, minWidth: '140px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>Total Earnings</span>
              <strong style={{ fontSize: '20px', fontWeight: '800', color: 'var(--accent)' }}>
                {revenue.totalRevenue ? `${revenue.totalRevenue.toLocaleString()} SDG` : '0 SDG'}
              </strong>
            </div>

            <div style={{ flex: 1, minWidth: '140px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>Vouchers Sold</span>
              <strong style={{ fontSize: '20px', fontWeight: '800', color: 'var(--foreground)' }}>
                {revenue.totalVouchers ?? 0}
              </strong>
            </div>

            {revenue.profiles && revenue.profiles.length > 0 && (
              <div style={{ flex: 2, minWidth: '220px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Top Selling Profile</span>
                <span className="badge-voucher" style={{ fontSize: '11px', padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Ticket size={12} />
                  {revenue.profiles[0].profile} ({revenue.profiles[0].count} sold · {revenue.profiles[0].revenue.toLocaleString()} SDG)
                </span>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
