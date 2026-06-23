"use client";

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Ticket, ArrowRightLeft, Cpu, Activity, Clock, Thermometer, Plus, Settings, Router } from 'lucide-react';
import { formatUptimeAPI } from '@/api';
import { RouterConfig } from '@/store';
import { User } from 'firebase/auth';

interface HeaderProps {
  activeRouter: RouterConfig | null;
  isConnected: boolean | null;
  resources: any;
  health: any;
  onDisconnect: () => void;
  user: User | null;
  onProfileClick: () => void;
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

export default function Header({ activeRouter, isConnected, resources, health, onDisconnect, user, onProfileClick }: HeaderProps) {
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
    <header style={{
      position: 'sticky',
      top: 0,
      zIndex: 100,
      paddingBottom: '4px',
      borderBottom: '1px solid var(--glass-border)',
      backgroundColor: 'var(--header-bg)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      width: '100%'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 20px 10px',
        width: '100%',
        maxWidth: '1000px'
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
              boxShadow: '0 0 10px rgba(var(--primary-rgb), 0.3)'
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
          {activeRouter && (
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
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {!activeRouter && (
            <Link
              href="/register-router"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(var(--primary-rgb), 0.1)',
                border: '1px solid rgba(var(--primary-rgb), 0.3)',
                borderRadius: '8px',
                padding: '0 12px',
                height: '36px',
                gap: '4px',
                cursor: 'pointer',
                color: 'var(--primary)',
                fontWeight: '700',
                fontSize: '12px',
                textDecoration: 'none',
                boxSizing: 'border-box'
              }}
            >
              <Plus size={16} />
              <span className="add-router-text-long">Add Router</span>
              <span className="add-router-text-short">Add</span>
            </Link>
          )}

          {activeRouter ? (
            <button
              onClick={onDisconnect}
              className="header-action-btn"
              title="Router Selection"
            >
              <Router size={16} color="var(--foreground)" />
              <span className="header-btn-text" style={{ color: 'var(--foreground)' }}>Home</span>
            </button>
          ) : (
            pathname === '/register-router' && (
              <Link
                href="/"
                className="header-action-btn"
                title="Router Selection"
              >
                <Router size={16} color="var(--foreground)" />
                <span className="header-btn-text" style={{ color: 'var(--foreground)' }}>Home</span>
              </Link>
            )
          )}

          {activeRouter && (
            <Link
              href="/settings"
              className={`header-action-btn ${pathname === '/settings' ? 'header-action-btn-active' : ''}`}
              title="Settings"
            >
              <Settings size={16} color={pathname === '/settings' ? '#fff' : 'var(--foreground)'} />
              <span className="header-btn-text" style={{ color: pathname === '/settings' ? '#fff' : 'var(--foreground)' }}>Settings</span>
            </Link>
          )}

          {user && (
            <button
              onClick={onProfileClick}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                overflow: 'hidden',
                border: '1.5px solid var(--primary)',
                transition: 'border-color 0.2s',
                cursor: 'pointer',
                boxSizing: 'border-box',
                padding: 0,
                backgroundColor: 'var(--card-bg)',
                flexShrink: 0
              }}
              title={user.displayName || 'Profile'}
            >
              {user.photoURL ? (
                <img 
                  src={user.photoURL} 
                  alt="Profile" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--primary)' }}>
                  {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {isConnected && resources && (
        <div style={{ padding: '2px 20px 10px', width: '100%', display: 'flex', justifyContent: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', maxWidth: '1000px' }}>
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

            {activeRouter && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: 'var(--text-muted)' }}>
                <span>Active Router:</span>
                <span style={{ color: 'var(--foreground)', fontWeight: '600' }}>{activeRouter.name || activeRouter.ip}</span>
                {activeRouter.model && <span style={{ opacity: 0.8 }}>({activeRouter.model})</span>}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
