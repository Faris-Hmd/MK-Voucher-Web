"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter as useNextRouter } from 'next/navigation';
import { Ticket, Server, Layers, Users, Laptop, Settings, ChevronLeft, ChevronRight, Sun, Moon, Router, Plus, ChevronDown, ChevronUp, LogOut, Network, Cpu, Clock, Thermometer } from 'lucide-react';
import { RouterConfig } from '@/store';
import { auth } from '@/lib/firebase';
import { signOut } from 'firebase/auth';
import { formatUptimeAPI } from '@/api';

interface SidebarProps {
  activeRouter: RouterConfig | null;
  savedRouters: RouterConfig[];
  isConnected: boolean;
  onConnectRouter: (router: RouterConfig) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  isRouterConnected: boolean;
  onDisconnect: () => void;
  resources?: any;
  health?: any;
  user?: any;
  isMobile?: boolean;
  onClose?: () => void;
  onSignOutRequest?: () => void;
}

export default function Sidebar({
  activeRouter,
  savedRouters,
  isConnected,
  onConnectRouter,
  theme,
  toggleTheme,
  isRouterConnected,
  onDisconnect,
  resources,
  health,
  user,
  isMobile = false,
  onClose,
  onSignOutRequest
}: SidebarProps) {
  const pathname = usePathname();
  const nextRouter = useNextRouter();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isTelemetryExpanded, setIsTelemetryExpanded] = useState(true);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('@sidebar_collapsed');
      setIsCollapsed(stored === 'true');
      const storedTelemetry = localStorage.getItem('@sidebar_telemetry_expanded');
      if (storedTelemetry !== null) {
        setIsTelemetryExpanded(storedTelemetry === 'true');
      }
    }
  }, []);

  const toggleCollapse = () => {
    const nextState = !isCollapsed;
    setIsCollapsed(nextState);
    if (typeof window !== 'undefined') {
      localStorage.setItem('@sidebar_collapsed', String(nextState));
    }
  };

  const toggleTelemetry = () => {
    const nextState = !isTelemetryExpanded;
    setIsTelemetryExpanded(nextState);
    if (typeof window !== 'undefined') {
      localStorage.setItem('@sidebar_telemetry_expanded', String(nextState));
    }
  };

  const handleGatewaysClick = (e: React.MouseEvent) => {
    if (isRouterConnected) {
      e.preventDefault();
      onDisconnect();
      nextRouter.push('/');
    }
  };

  const getTemperature = () => {
    if (!health) return null;
    if (Array.isArray(health)) {
      const t = health.find((i: any) => i.name === 'temperature' || i.name === 'cpu-temperature');
      return t ? t.value : null;
    }
    return health.temperature || health['cpu-temperature'];
  };

  if (!mounted && !isMobile) {
    return (
      <aside 
        className="desktop-nav"
        style={{
          width: '68px',
          height: '100%',
          borderRight: '1px solid var(--glass-border)',
          backgroundColor: 'var(--card-bg)',
        }}
      />
    );
  }

  const collapsed = isMobile ? false : isCollapsed;

  // Global nav items (always visible)
  const globalItems = [
    { 
      label: 'Routers', 
      icon: Network, 
      href: '/',
      onClick: handleGatewaysClick,
      isActive: (pathname === '/' && !isRouterConnected)
    },
    { 
      label: 'Add Router', 
      icon: Plus, 
      href: '/register-router',
      isActive: pathname === '/register-router'
    }
  ];

  // Router-specific items (visible only when router connected)
  const routerItems = [
    { href: '/vouchers', label: 'Vouchers', icon: Ticket },
    { href: '/profiles', label: 'Profiles', icon: Server },
    { href: '/batch', label: 'Batch & Print', icon: Layers },
    { href: '/users', label: 'Users', icon: Users },
    { href: '/aps', label: 'Devices', icon: Laptop },
    { href: '/settings', label: 'Provision', icon: Settings },
  ];

  const SidebarContainer = isMobile ? 'div' : 'aside';

  return (
    <SidebarContainer
      className={isMobile ? '' : 'desktop-nav'}
      style={{
        width: isMobile ? '100%' : (collapsed ? '68px' : '240px'),
        transition: isMobile ? 'none' : 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
        height: '100%',
        backgroundColor: isMobile ? 'transparent' : 'var(--card-bg)',
        borderRight: isMobile ? 'none' : '1px solid var(--glass-border)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        flexShrink: 0,
        overflowX: 'hidden',
        boxSizing: 'border-box',
        padding: isMobile ? '0 16px 16px' : '0 10px 12px',
        zIndex: 90
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
        {/* Branding Header */}
        <div 
          style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: collapsed ? 'center' : 'flex-start',
            boxSizing: 'border-box',
            height: isMobile ? '56px' : '60px',
            marginTop: '0',
            marginLeft: isMobile ? '-16px' : '-10px',
            marginRight: isMobile ? '-16px' : '-10px',
            paddingTop: isMobile ? '12px' : '14px',
            paddingBottom: isMobile ? '12px' : '14px',
            paddingLeft: isMobile ? '16px' : '10px',
            paddingRight: isMobile ? '16px' : '10px',
            borderBottom: '1px solid var(--glass-border)',
            marginBottom: isMobile ? '16px' : '10px',
            width: isMobile ? 'calc(100% + 32px)' : 'calc(100% + 20px)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '6px',
              backgroundColor: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Ticket size={18} color="#fff" style={{ transform: 'rotate(-45deg)' }} />
            </div>
            {!collapsed && (
              <h1 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--foreground)', margin: 0 }}>
                MIKMAN Menu
              </h1>
            )}
          </div>
        </div>

        {/* Collapse Button (Desktop Only) */}
        {!isMobile && (
          <button
            onClick={toggleCollapse}
            title={collapsed ? "Expand Menu" : "Collapse Menu"}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '7px 10px',
              borderRadius: '10px',
              backgroundColor: 'transparent',
              color: 'var(--text-muted)',
              border: 'none',
              transition: 'all 0.2s ease',
              fontSize: '13px',
              fontWeight: '500',
              cursor: 'pointer',
              width: '100%',
              boxSizing: 'border-box',
              marginBottom: '10px'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--secondary)';
              e.currentTarget.style.color = 'var(--foreground)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'var(--text-muted)';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: '20px' }}>
              {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </div>
            {!collapsed && (
              <span>Collapse Menu</span>
            )}
          </button>
        )}

        {/* Connected Router Telemetry Card */}
        {activeRouter && (
          <div style={{
            padding: collapsed ? '6px' : '14px',
            borderRadius: '12px',
            backgroundColor: 'var(--secondary)',
            border: '1px solid var(--glass-border)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: collapsed ? 'center' : 'stretch',
            gap: '12px',
            boxSizing: 'border-box',
            width: '100%',
            marginBottom: '12px',
            boxShadow: 'inset 0 1px 1px rgba(255, 255, 255, 0.03)'
          }}>
            {collapsed ? (
              <div 
                onClick={toggleCollapse}
                style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', cursor: 'pointer' }}
                title="Expand Menu"
              >
                <Router size={18} color="var(--foreground)" />
                <div style={{
                  position: 'absolute',
                  top: '-1px',
                  right: '-1px',
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: isConnected ? '#22c55e' : '#ef4444',
                  boxShadow: isConnected ? '0 0 6px #22c55e' : '0 0 6px #ef4444',
                }} />
              </div>
            ) : (
              <>
                <div 
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: isConnected && resources ? 'pointer' : 'default',
                    userSelect: 'none',
                    transition: 'opacity 0.2s'
                  }}
                  onClick={isConnected && resources ? toggleTelemetry : undefined}
                  onMouseEnter={(e) => {
                    if (isConnected && resources) e.currentTarget.style.opacity = '0.85';
                  }}
                  onMouseLeave={(e) => {
                    if (isConnected && resources) e.currentTarget.style.opacity = '1';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: isConnected ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid ' + (isConnected ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)'),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <Router size={16} color={isConnected ? '#22c55e' : '#ef4444'} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '2px' }}>
                      <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--foreground)', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {activeRouter.name}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span style={{
                          fontSize: '8.5px',
                          fontWeight: '700',
                          textTransform: 'uppercase',
                          letterSpacing: '0.03em',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          backgroundColor: isConnected ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                          color: isConnected ? '#22c55e' : '#ef4444',
                          border: '1px solid ' + (isConnected ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)'),
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}>
                          <span style={{
                            width: '4px',
                            height: '4px',
                            borderRadius: '50%',
                            backgroundColor: isConnected ? '#22c55e' : '#ef4444'
                          }} />
                          {isConnected ? 'Online' : 'Offline'}
                        </span>
                      </div>
                    </div>
                  </div>
                  {isConnected && resources && (
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      width: '20px', 
                      height: '20px', 
                      borderRadius: '4px', 
                      backgroundColor: 'var(--input-bg)', 
                      border: '1px solid var(--glass-border)' 
                    }}>
                      {isTelemetryExpanded ? <ChevronUp size={12} color="var(--text-muted)" /> : <ChevronDown size={12} color="var(--text-muted)" />}
                    </div>
                  )}
                </div>

                {isTelemetryExpanded && isConnected && resources && (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    borderTop: '1px solid var(--glass-border)',
                    paddingTop: '10px',
                    marginTop: '2px'
                  }}>
                    {/* CPU Bar */}
                    {resources['cpu-load'] !== undefined && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px', fontWeight: '700', color: 'var(--text-muted)' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Cpu size={12} color="var(--primary)" />
                            <span>CPU Load</span>
                          </span>
                          <span style={{ color: 'var(--foreground)', fontWeight: '800', fontFamily: 'monospace' }}>{resources['cpu-load']}%</span>
                        </div>
                        <div style={{ height: '5px', width: '100%', backgroundColor: 'var(--background)', borderRadius: '10px', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%',
                            width: `${resources['cpu-load']}%`,
                            borderRadius: '10px',
                            backgroundColor: resources['cpu-load'] >= 85 ? '#ef4444' : resources['cpu-load'] >= 60 ? '#f59e0b' : 'var(--primary)',
                            transition: 'width 0.5s ease-in-out'
                          }} />
                        </div>
                      </div>
                    )}

                    {/* RAM Bar */}
                    {resources['total-memory'] && resources['free-memory'] && (() => {
                      const total = parseInt(resources['total-memory']);
                      const free = parseInt(resources['free-memory']);
                      const used = total - free;
                      const pct = Math.min(100, Math.max(0, Math.round((used / total) * 100)));
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px', fontWeight: '700', color: 'var(--text-muted)' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Layers size={12} color="var(--primary)" />
                              <span>RAM Usage</span>
                            </span>
                            <span style={{ color: 'var(--foreground)', fontWeight: '800', fontFamily: 'monospace' }}>{Math.round(used / (1024*1024))}/{Math.round(total / (1024*1024))} MB</span>
                          </div>
                          <div style={{ height: '5px', width: '100%', backgroundColor: 'var(--background)', borderRadius: '10px', overflow: 'hidden' }}>
                            <div style={{
                              height: '100%',
                              width: `${pct}%`,
                              borderRadius: '10px',
                              backgroundColor: pct >= 85 ? '#ef4444' : pct >= 60 ? '#f59e0b' : 'var(--primary)',
                              transition: 'width 0.5s ease-in-out'
                            }} />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Uptime & Temp Info Grid */}
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: '1fr 1fr', 
                      gap: '8px',
                      borderTop: '1px solid var(--glass-border)', 
                      paddingTop: '10px', 
                      marginTop: '2px' 
                    }}>
                      {resources['uptime'] && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontSize: '9px', fontWeight: '600', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                            <Clock size={11} color="var(--primary)" />
                            <span>Uptime</span>
                          </span>
                          <span style={{ fontSize: '10px', color: 'var(--foreground)', fontFamily: 'monospace', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {formatUptimeAPI(resources['uptime'])}
                          </span>
                        </div>
                      )}
                      {(() => {
                        const temp = getTemperature();
                        if (temp === null || temp === undefined) return null;
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <span style={{ fontSize: '9px', fontWeight: '600', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                              <Thermometer size={11} color="var(--primary)" />
                              <span>Temp</span>
                            </span>
                            <span style={{ fontSize: '10px', color: 'var(--foreground)', fontWeight: '700', fontFamily: 'monospace' }}>
                              {temp}°C
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* SECTION 1: GLOBAL SETTINGS */}
        {!collapsed && (
          <div style={{ padding: '4px 10px 4px', fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            MAIN
          </div>
        )}
        {globalItems.map((item, idx) => {
          const Icon = item.icon;
          return (
            <Link
              key={idx}
              href={item.href}
              title={collapsed ? item.label : undefined}
              onClick={(e) => {
                if (item.onClick) item.onClick(e);
                onClose?.();
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '7px 10px',
                borderRadius: '10px',
                color: item.isActive ? '#fff' : 'var(--text-muted)',
                backgroundColor: item.isActive ? 'var(--primary)' : 'transparent',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
                fontWeight: item.isActive ? '700' : '500',
                fontSize: '13px',
                width: '100%',
                boxSizing: 'border-box',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                if (!item.isActive) e.currentTarget.style.backgroundColor = 'var(--secondary)';
              }}
              onMouseLeave={(e) => {
                if (!item.isActive) e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: '20px' }}>
                <Icon size={18} color={item.isActive ? '#fff' : 'var(--foreground)'} />
              </div>
              <span
                style={{
                  opacity: collapsed ? 0 : 1,
                  width: collapsed ? 0 : 'auto',
                  transition: 'opacity 0.2s ease, width 0.2s ease',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap'
                }}
              >
                {item.label}
              </span>
            </Link>
          );
        })}

        {/* SECTION 2: ROUTER SETTINGS */}
        {isRouterConnected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid var(--glass-border)', paddingTop: '10px', marginTop: '6px', width: '100%' }}>
            {!collapsed && (
              <div style={{ padding: '2px 10px 4px', fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Router
              </div>
            )}
            {routerItems.map((item, idx) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link
                  key={idx}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  onClick={() => onClose?.()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '7px 10px',
                    borderRadius: '10px',
                    color: isActive ? '#fff' : 'var(--text-muted)',
                    backgroundColor: isActive ? 'var(--primary)' : 'transparent',
                    textDecoration: 'none',
                    transition: 'all 0.2s ease',
                    fontWeight: isActive ? '700' : '500',
                    fontSize: '13px',
                    width: '100%',
                    boxSizing: 'border-box',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) e.currentTarget.style.backgroundColor = 'var(--secondary)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: '20px' }}>
                    <Icon size={18} color={isActive ? '#fff' : 'var(--foreground)'} />
                  </div>
                  <span
                    style={{
                      opacity: collapsed ? 0 : 1,
                      width: collapsed ? 0 : 'auto',
                      transition: 'opacity 0.2s ease, width 0.2s ease',
                      overflow: 'hidden',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', marginTop: 'auto', paddingTop: '10px' }}>
        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          title={collapsed ? (theme === 'dark' ? 'Light Mode' : 'Dark Mode') : undefined}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            gap: '12px',
            padding: collapsed ? '7px 10px' : '10px 16px',
            borderRadius: '10px',
            color: 'var(--text-muted)',
            backgroundColor: collapsed ? 'transparent' : 'rgba(var(--primary-rgb), 0.05)',
            border: collapsed ? 'none' : '1px solid var(--glass-border)',
            transition: 'all 0.2s ease',
            fontWeight: '500',
            fontSize: '13.5px',
            width: '100%',
            cursor: 'pointer',
            boxSizing: 'border-box',
            textAlign: 'left'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--secondary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = collapsed ? 'transparent' : 'rgba(var(--primary-rgb), 0.05)';
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: collapsed ? '20px' : 'auto' }}>
            {theme === 'dark' ? <Moon size={18} color="var(--primary)" /> : <Sun size={18} color="var(--primary)" />}
          </div>
          {!collapsed && (
            <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
          )}
        </button>

        {/* Profile Info Section */}
        {user && (
          <div style={{ 
            marginTop: collapsed ? '4px' : '6px', 
            paddingTop: collapsed ? '4px' : '12px', 
            borderTop: '1px solid var(--glass-border)',
            display: 'flex', 
            flexDirection: 'column', 
            gap: '12px',
            boxSizing: 'border-box',
            width: '100%'
          }}>
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: collapsed ? 'center' : 'flex-start',
              gap: '10px',
              padding: collapsed ? '0' : '0 10px',
              boxSizing: 'border-box'
            }}>
              <div style={{
                width: collapsed ? '24px' : '40px',
                height: collapsed ? '24px' : '40px',
                borderRadius: '50%',
                overflow: 'hidden',
                border: '2px solid var(--primary)',
                backgroundColor: 'var(--card-bg)',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'width 0.25s, height 0.25s'
              }}>
                {user.photoURL ? (
                  <img 
                    src={user.photoURL} 
                    alt="Profile" 
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div style={{ width: '100%', height: '100%', backgroundColor: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: collapsed ? '10px' : '16px', fontWeight: 'bold' }}>
                    {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
                  </div>
                )}
              </div>
              {!collapsed && (
                <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {user.displayName || 'Network Admin'}
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {user.email}
                  </span>
                </div>
              )}
            </div>

            {collapsed ? (
              <button
                onClick={() => {
                  if (onSignOutRequest) {
                    onSignOutRequest();
                  } else if (confirm('Are you sure you want to sign out?')) {
                    signOut(auth);
                    onClose?.();
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'transparent',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px',
                  color: '#ef4444',
                  cursor: 'pointer',
                  width: '100%',
                  transition: 'background-color 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                title="Sign Out"
              >
                <LogOut size={16} />
              </button>
            ) : (
              <button
                onClick={() => {
                  if (onSignOutRequest) {
                    onSignOutRequest();
                  } else if (confirm('Are you sure you want to sign out?')) {
                    signOut(auth);
                    onClose?.();
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: '#ef4444',
                  fontSize: '12.5px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  width: '100%',
                  transition: 'background-color 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.15)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)'}
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            )}

            {/* Copyright / Credits */}
            {!collapsed && (
              <div style={{
                textAlign: 'center',
                fontSize: '10px',
                color: 'var(--text-muted)',
                marginTop: '4px',
                paddingTop: '8px',
                borderTop: '1px solid var(--glass-border)',
                lineHeight: '1.4'
              }}>
                <div>© {new Date().getFullYear()} Faris Hamad</div>
                <a 
                  href="mailto:farishmd93@gmail.com" 
                  style={{ 
                    color: 'var(--primary)', 
                    textDecoration: 'none',
                    fontWeight: '600'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                  onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                >
                  farishmd93@gmail.com
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </SidebarContainer>
  );
}
