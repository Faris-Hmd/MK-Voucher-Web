"use client";

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Ticket, ArrowRightLeft, Cpu, Activity, Clock, Thermometer, Settings } from 'lucide-react';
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
  '/aps': 'Devices',
  '/settings': 'Settings',
};

const NAV_ITEMS = [
  { href: '/vouchers', label: 'Vouchers' },
  { href: '/profiles', label: 'Profiles' },
  { href: '/batch', label: 'Batch' },
  { href: '/users', label: 'Users' },
  { href: '/aps', label: 'Devices' },
];

export default function Header({ activeRouter, isConnected, resources, health, onDisconnect }: HeaderProps) {
  const pathname = usePathname();
  const title = TAB_TITLES[pathname] || (pathname === '/' ? 'Vouchers' : 'App');

  const getRouterImage = (router: RouterConfig | null) => {
    if (!router) return null;
    const nameLower = (router.name || '').toLowerCase();
    const modelLower = (router.model || '').toLowerCase();
    
    if (nameLower.includes('hap ax3') || nameLower.includes('hap-ax3') || nameLower.includes('hap_ax3') || modelLower.includes('hap-ax3') || modelLower.includes('hap ax3') || modelLower.includes('hap_ax3')) {
      return '/hap-ax3.png';
    }
    if (nameLower.includes('hap ac3') || nameLower.includes('hap-ac3') || nameLower.includes('hap_ac3') || modelLower.includes('hap-ac3') || modelLower.includes('hap ac3') || modelLower.includes('hap_ac3')) {
      return '/hap-ac3.png';
    }
    if (nameLower.includes('hap ax lite') || nameLower.includes('hap-ax-lite') || nameLower.includes('hap-ax-lite') || modelLower.includes('hap-ax-lite') || modelLower.includes('hap-ax-lite')) {
      return '/hap-ax-lite.png';
    }
    if (nameLower.includes('hap ax2') || nameLower.includes('hap-ax2') || nameLower.includes('hap_ax2') || modelLower.includes('hap-ax2') || modelLower.includes('hap ax2') || modelLower.includes('hap_ax2')) {
      return '/hap-ax2.png';
    }
    if (nameLower.includes('hap ac2') || nameLower.includes('hap-ac2') || nameLower.includes('hap_ac2') || modelLower.includes('hap-ac2') || modelLower.includes('hap ac2') || modelLower.includes('hap_ac2')) {
      return '/hap-ac2.png';
    }
    if (nameLower.includes('hap lite') || nameLower.includes('hap-lite') || nameLower.includes('hap_lite') || modelLower.includes('hap-lite') || modelLower.includes('hap lite') || modelLower.includes('hap_lite') || nameLower.includes('lite')) {
      return '/hap-lite.png';
    }
    if (nameLower.includes('l009') || modelLower.includes('l009')) {
      return '/l009.png';
    }
    if (nameLower.includes('chr') || modelLower.includes('chr')) {
      return '/chr.png';
    }
    return null;
  };

  const routerImg = getRouterImage(activeRouter);

  const getTemperature = () => {
    if (!health) return null;
    if (Array.isArray(health)) {
      const t = health.find((i: any) => i.name === 'temperature' || i.name === 'cpu-temperature');
      return t ? t.value : null;
    }
    return health.temperature || health['cpu-temperature'];
  };

  return (
    <header style={{ paddingBottom: '4px', borderBottom: '1px solid var(--glass-border)', backgroundColor: 'var(--background)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 20px 10px',
        width: '100%',
        maxWidth: '1280px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              backgroundColor: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 10px rgba(59, 130, 246, 0.3)'
            }}>
              <Ticket size={20} color="#fff" style={{ transform: 'rotate(-45deg)' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <h1 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--foreground)', margin: 0, letterSpacing: '-0.4px', lineHeight: '1.2' }}>
                MK-Voucher
              </h1>
              <span className="mobile-nav" style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {title}
              </span>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <div className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '20px', marginLeft: '30px' }}>
            {NAV_ITEMS.map((item) => {
              const isActive = pathname === item.href || (pathname === '/' && item.href === '/vouchers');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    fontSize: '13px',
                    fontWeight: isActive ? '700' : '500',
                    color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                    position: 'relative',
                    padding: '6px 0',
                    transition: 'color 0.2s'
                  }}
                >
                  {item.label}
                  {isActive && (
                    <div style={{
                      position: 'absolute',
                      bottom: '-2px',
                      left: 0,
                      right: 0,
                      height: '2px',
                      backgroundColor: 'var(--primary)',
                      borderRadius: '2px'
                    }} />
                  )}
                </Link>
              );
            })}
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
            {routerImg ? (
              <img src={routerImg} alt="Router" style={{ width: '16px', height: '16px', borderRadius: '4px', objectFit: 'cover', marginRight: '2px' }} />
            ) : (
              <div style={{
                width: '6px', height: '6px', borderRadius: '50%',
                backgroundColor: isConnected ? '#22c55e' : '#ef4444'
              }} />
            )}
            <span style={{ fontSize: '11px', color: 'var(--foreground)', fontWeight: '600', maxWidth: '85px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {activeRouter ? (activeRouter.name || activeRouter.ip) : 'Router'}
            </span>
            {routerImg && (
              <div style={{
                width: '6px', height: '6px', borderRadius: '50%',
                backgroundColor: isConnected ? '#22c55e' : '#ef4444'
              }} />
            )}
          </div>

          <Link
            href="/settings"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '6px',
              borderRadius: '8px',
              backgroundColor: pathname === '/settings' ? 'var(--primary)' : 'var(--card-bg)',
              border: pathname === '/settings' ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
              transition: 'background-color 0.2s',
              cursor: 'pointer'
            }}
            title="Settings"
          >
            <Settings size={14} color={pathname === '/settings' ? '#fff' : 'var(--foreground)'} />
          </Link>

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
        <div style={{ padding: '2px 20px 10px', width: '100%', display: 'flex', justifyContent: 'center' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', width: '100%', maxWidth: '1280px' }}>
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
