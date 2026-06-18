"use client";

import { usePathname } from 'next/navigation';
import { Ticket, ArrowRightLeft, Cpu, Activity, Clock, Thermometer } from 'lucide-react';
import { formatUptimeAPI } from '@/api';
import { RouterConfig } from '@/store';

interface HeaderProps {
  activeRouter: RouterConfig | null;
  isConnected: boolean | null;
  resources: any;
  health: any;
  onDisconnect: () => void;
}

const TAB_TITLES: Record<string, string> = {
  '/vouchers': 'Vouchers',
  '/profiles': 'Profiles',
  '/batch': 'Batch & Print',
  '/users': 'Users',
};

export default function Header({ activeRouter, isConnected, resources, health, onDisconnect }: HeaderProps) {
  const pathname = usePathname();
  const title = TAB_TITLES[pathname] || (pathname === '/' ? 'Vouchers' : 'App');

  const getTemperature = () => {
    if (!health) return null;
    if (Array.isArray(health)) {
      const t = health.find((i: any) => i.name === 'temperature' || i.name === 'cpu-temperature');
      return t ? t.value : null;
    }
    return health.temperature || health['cpu-temperature'];
  };

  return (
    <header style={{ paddingBottom: '4px' }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 20px 10px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '8px',
            backgroundColor: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Ticket size={20} color="#fff" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <h1 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--foreground)', margin: 0, letterSpacing: '-0.3px' }}>
              {title}
            </h1>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 8px',
            borderRadius: '8px',
            backgroundColor: 'var(--card-bg)',
            border: '1px solid var(--glass-border)'
          }}>
            <div style={{
              width: '6px', height: '6px', borderRadius: '50%',
              backgroundColor: isConnected ? '#22c55e' : '#ef4444'
            }} />
            <span style={{ fontSize: '11px', color: 'var(--foreground)', fontWeight: '600', maxWidth: '85px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {activeRouter ? (activeRouter.name || activeRouter.ip) : 'Router'}
            </span>
          </div>

          <button
            onClick={onDisconnect}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '5px 8px',
              borderRadius: '8px',
              backgroundColor: 'rgba(59, 130, 246, 0.15)',
              border: '1px solid var(--primary)'
            }}
          >
            <ArrowRightLeft size={12} color="var(--primary)" />
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--primary)' }}>Switch</span>
          </button>
        </div>
      </div>

      {isConnected && resources && (
        <div style={{ padding: '2px 20px 10px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
              <Cpu size={11} color="var(--text-muted)" />
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                RAM: <span style={{ color: 'var(--foreground)' }}>
                  {Math.round((parseInt(resources['total-memory']) - parseInt(resources['free-memory'])) / (1024 * 1024))}/
                  {Math.round(parseInt(resources['total-memory']) / (1024 * 1024))}MB
                </span>
              </span>
            </div>

            {resources['cpu-load'] !== undefined && resources['cpu-load'] !== null && (
              <>
                <span style={{ fontSize: '11px', color: 'var(--glass-border)' }}>|</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <Activity size={11} color="var(--text-muted)" />
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    CPU: <span style={{ color: 'var(--foreground)' }}>{resources['cpu-load']}%</span>
                  </span>
                </div>
              </>
            )}

            <span style={{ fontSize: '11px', color: 'var(--glass-border)' }}>|</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
              <Clock size={11} color="var(--text-muted)" />
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                <span style={{ color: 'var(--foreground)' }}>{formatUptimeAPI(resources['uptime'])}</span>
              </span>
            </div>

            {getTemperature() !== null && getTemperature() !== undefined && (
              <>
                <span style={{ fontSize: '11px', color: 'var(--glass-border)' }}>|</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <Thermometer size={11} color="var(--text-muted)" />
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    <span style={{ color: 'var(--foreground)' }}>{getTemperature()}°C</span>
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
