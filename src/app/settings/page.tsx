"use client";

import React, { useState, useEffect } from 'react';
import { provisionRestOfConfigAPI } from '@/api';
import { 
  Rocket, Moon, Sun, Server, Globe, 
  Settings, Check, AlertTriangle, ShieldCheck 
} from 'lucide-react';

export default function SettingsPage() {
  const [activeRouter, setActiveRouter] = useState<any>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [serverUrl, setServerUrl] = useState('/api/vps');
  const [isEditingServer, setIsEditingServer] = useState(false);
  const [inputUrl, setInputUrl] = useState('');
  
  // Provisioning state
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [provisionMessage, setProvisionMessage] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      // 1. Get active router
      const activeConf = localStorage.getItem('@router_config');
      if (activeConf) {
        try {
          setActiveRouter(JSON.parse(activeConf));
        } catch (e) {}
      }

      // 2. Get theme preference
      const savedTheme = localStorage.getItem('@theme');
      if (savedTheme === 'light') {
        setTheme('light');
      }

      // 3. Get server URL config
      const savedUrl = localStorage.getItem('@server_url') || '/api/vps';
      setServerUrl(savedUrl);
      setInputUrl(savedUrl);
    }
  }, []);

  // Theme Toggler
  const toggleTheme = (newTheme: 'dark' | 'light') => {
    setTheme(newTheme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('@theme', newTheme);
      if (newTheme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    }
  };

  // Save server URL override
  const handleSaveServerUrl = () => {
    let cleanUrl = inputUrl.trim();
    if (!cleanUrl) cleanUrl = '/api/vps';
    setServerUrl(cleanUrl);
    setIsEditingServer(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('@server_url', cleanUrl);
      window.location.reload(); // Reload to apply updated API endpoint base URL
    }
  };

  // Trigger On-Demand Provisioning
  const handleTriggerProvisioning = async () => {
    if (!activeRouter) {
      alert('No active router configured.');
      return;
    }
    if (!activeRouter.id) {
      alert('This router does not have a valid server ID. Please register it as a cloud router first.');
      return;
    }

    if (!confirm('This action will configure the Hotspot profiles, bridge setup, queue rules, and system settings on your remote MikroTik router. Do you want to proceed?')) {
      return;
    }

    setIsProvisioning(true);
    setProvisionMessage('Step 1/2: Submitting provisioning request to server...');
    try {
      const res = await provisionRestOfConfigAPI(activeRouter.id);
      if (res.success) {
        alert(`Success! ${res.message || 'On-demand REST provisioning complete.'}`);
      } else {
        alert(`Provisioning finished with details: ${res.message}`);
      }
    } catch (e: any) {
      console.error(e);
      alert(`Provisioning failed: ${e.message || 'REST communication timeout'}`);
    } finally {
      setIsProvisioning(false);
      setProvisionMessage('');
    }
  };

  return (
    <div style={{ padding: '24px 20px', maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h2 style={{ fontSize: '26px', fontWeight: '700', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Settings size={28} color="var(--primary)" /> Settings
        </h2>
        <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: '4px 0 0' }}>Configure application preferences, backend parameters, and local provisioning</p>
      </div>

      {/* On-Demand Provisioning Card (Rocket trigger) */}
      <div 
        className="glass-card" 
        style={{ 
          borderLeft: '4px solid var(--accent)', 
          display: 'flex', 
          flexDirection: 'column',
          gap: '16px',
          backgroundColor: 'rgba(34, 197, 94, 0.04)',
        }}
      >
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
          <div style={{ 
            width: '48px', 
            height: '48px', 
            borderRadius: '12px', 
            backgroundColor: 'rgba(34, 197, 94, 0.15)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            color: 'var(--accent)',
            flexShrink: 0,
          }}>
            <Rocket size={24} className={isProvisioning ? "spinner" : ""} />
          </div>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: '0 0 4px', fontSize: '17px', fontWeight: '700', color: 'var(--foreground)' }}>
              On-Demand Cloud Setup
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.4 }}>
              Instantly provision your active MikroTik router with captive portal setups, custom user profiles, rate limit queues, and routing parameters via remote REST execution.
            </p>
          </div>
        </div>

        {activeRouter ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '15px', borderTop: '1px solid var(--glass-border)', paddingTop: '15px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Targeting: <strong style={{ color: 'var(--foreground)' }}>{activeRouter.name || activeRouter.ip}</strong> ({activeRouter.isCloudManaged ? 'Cloud Tunnel' : 'Local Gateway'})
            </div>
            <button
              className="btn-primary"
              style={{ 
                backgroundColor: 'var(--accent)', 
                padding: '10px 20px', 
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: '600',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
              disabled={isProvisioning || !activeRouter.isCloudManaged}
              onClick={handleTriggerProvisioning}
            >
              {isProvisioning ? 'Provisioning...' : 'Provision Router'}
            </button>
          </div>
        ) : (
          <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '12px', fontSize: '12px', color: '#ef4444' }}>
            Please select and connect to a cloud router from the active gateways screen first.
          </div>
        )}

        {isProvisioning && (
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', animation: 'pulse 1.5s infinite' }}>
            <div className="spinner" style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid var(--accent)', borderTopColor: 'transparent' }}></div>
            {provisionMessage}
          </div>
        )}
      </div>

      {/* Grid containing Theme Selector & Server Settings */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', flexWrap: 'wrap' }} className="settings-grid">
        {/* Theme Preferences */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {theme === 'dark' ? <Moon size={18} color="var(--primary)" /> : <Sun size={18} color="var(--primary)" />} 
            Theme Preferences
          </h3>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Choose light or dark visual presentation</p>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: 'auto' }}>
            <button
              style={{
                padding: '10px',
                borderRadius: '8px',
                border: '1px solid var(--glass-border)',
                backgroundColor: theme === 'dark' ? 'var(--primary)' : 'var(--secondary)',
                color: '#fff',
                fontSize: '13px',
                fontWeight: '600',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
              onClick={() => toggleTheme('dark')}
            >
              <Moon size={14} /> Dark
            </button>
            <button
              style={{
                padding: '10px',
                borderRadius: '8px',
                border: '1px solid var(--glass-border)',
                backgroundColor: theme === 'light' ? 'var(--primary)' : 'var(--secondary)',
                color: theme === 'light' ? '#fff' : 'var(--foreground)',
                fontSize: '13px',
                fontWeight: '600',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
              onClick={() => toggleTheme('light')}
            >
              <Sun size={14} /> Light
            </button>
          </div>
        </div>

        {/* Backend Endpoint URL */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Globe size={18} color="var(--primary)" /> API Server Config
          </h3>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Override remote VPS server address for custom nodes</p>
          
          <div style={{ marginTop: 'auto' }}>
            {isEditingServer ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <input
                  type="text"
                  className="input-field"
                  value={inputUrl}
                  onChange={e => setInputUrl(e.target.value)}
                  placeholder="e.g. https://my-server.com"
                />
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button 
                    className="btn-primary" 
                    style={{ flex: 1, padding: '8px' }}
                    onClick={handleSaveServerUrl}
                  >
                    Save URL
                  </button>
                  <button 
                    style={{ 
                      flex: 1, 
                      padding: '8px', 
                      borderRadius: '10px', 
                      border: '1px solid var(--glass-border)', 
                      backgroundColor: 'var(--secondary)',
                      color: 'var(--foreground)',
                      fontSize: '13px',
                      fontWeight: '600',
                      textAlign: 'center' 
                    }}
                    onClick={() => {
                      setInputUrl(serverUrl);
                      setIsEditingServer(false);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--secondary)', border: '1px solid var(--glass-border)', padding: '10px 12px', borderRadius: '8px' }}>
                <span style={{ fontSize: '12px', fontFamily: 'monospace', color: 'var(--foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                  {serverUrl}
                </span>
                <button 
                  style={{ color: 'var(--primary)', fontSize: '12px', fontWeight: '700' }}
                  onClick={() => setIsEditingServer(true)}
                >
                  Edit
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Router profile details card */}
      {activeRouter && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Server size={18} color="var(--primary)" /> Connected Gateway Details
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '8px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Device Name</span>
              <span style={{ fontSize: '14px', fontWeight: '600' }}>{activeRouter.name || 'MikroTik Router'}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Connection Type</span>
              <span style={{ fontSize: '14px', fontWeight: '600' }}>{activeRouter.isCloudManaged ? 'Cloud Tunnel VPN' : 'Direct Local connection'}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>IP / Domain Address</span>
              <span style={{ fontSize: '14px', fontWeight: '600', fontFamily: 'monospace' }}>{activeRouter.isCloudManaged ? activeRouter.vpnIp : activeRouter.ip}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Configured SSID</span>
              <span style={{ fontSize: '14px', fontWeight: '600' }}>{activeRouter.wifiName || 'Not Set'}</span>
            </div>
          </div>
        </div>
      )}

      {/* CSS adjustments to support layout details */}
      <style jsx global>{`
        @media (max-width: 600px) {
          .settings-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
