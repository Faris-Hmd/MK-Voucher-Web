"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Ticket, Server, Layers, Users, Laptop, ClipboardList } from 'lucide-react';

const tabs = [
  { href: '/vouchers', label: 'Vouchers', icon: Ticket },
  { href: '/profiles', label: 'Profiles', icon: Server },
  { href: '/batch', label: 'Batch', icon: Layers },
  { href: '/records', label: 'Records', icon: ClipboardList },
  { href: '/users', label: 'Users', icon: Users },
  { href: '/aps', label: 'Devices', icon: Laptop },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav 
      className="mobile-nav"
      style={{
        display: 'flex',
        flexDirection: 'row',
        borderTop: '1px solid var(--glass-border)',
        paddingTop: '10px',
        paddingBottom: '20px',
        backgroundColor: 'var(--background)'
      }}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        // Default to /vouchers if pathname is '/'
        const isActive = pathname === tab.href || (pathname === '/' && tab.href === '/vouchers');
        const color = isActive ? 'var(--primary)' : 'var(--text-muted)';
        
        return (
          <Link
            key={tab.href}
            href={tab.href}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textDecoration: 'none'
            }}
          >
            <div style={{ padding: '4px 0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={20} color={color} />
            </div>
            <span style={{
              color: color,
              fontWeight: isActive ? '600' : '400',
              fontSize: '10px',
              letterSpacing: '0.2px'
            }}>
              {tab.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
