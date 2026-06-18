"use client";

import React, { useState } from 'react';
import { RouterConfig } from '@/store';
import { Server, Wifi, ChevronRight } from 'lucide-react';

interface RouterSelectionProps {
  savedRouters: RouterConfig[];
  onConnectRouter: (router: RouterConfig, useVpn: boolean) => Promise<boolean>;
}

export default function RouterSelection({ savedRouters, onConnectRouter }: RouterSelectionProps) {
  const [isConnecting, setIsConnecting] = useState(false);

  const handleConnect = async (router: RouterConfig) => {
    setIsConnecting(true);
    const success = await onConnectRouter(router, false);
    setIsConnecting(false);
    if (!success) {
      alert('Failed to connect to router. Check your network or credentials.');
    }
  };

  return (
    <div style={{ padding: '20px', minHeight: '100vh', backgroundColor: 'var(--background)', color: 'var(--foreground)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ fontSize: '24px', fontWeight: '600', margin: 0 }}>Select Router</h2>
      </div>

      {isConnecting ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          <p>Connecting...</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {savedRouters.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              No routers saved.
            </div>
          ) : (
            savedRouters.map(router => (
              <div 
                key={router.id} 
                className="glass-card" 
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '15px' }}
                onClick={() => handleConnect(router)}
              >
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: 'var(--secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Server size={20} color="var(--primary)" />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>{router.name || router.ip || router.vpnIp || 'Unnamed Router'}</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Wifi size={12} /> {router.ip || router.vpnIp || 'Cloud Managed'}
                    </span>
                    {router.wifiName && (
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                         • {router.wifiName}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight size={20} color="var(--text-muted)" />
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
