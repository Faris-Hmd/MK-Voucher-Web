"use client";

import React, { useState, useEffect } from 'react';
import { provisionRestOfConfigAPI } from '@/api';
import { 
  Rocket, Moon, Sun, Server, Globe, 
  Settings, Check, AlertTriangle, ShieldCheck, X
} from 'lucide-react';

export default function SettingsPage() {
  const [activeRouter, setActiveRouter] = useState<any>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  
  // Provisioning state
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [provisionMessage, setProvisionMessage] = useState('');

  // Custom Modal Popup state
  const [modal, setModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'success' | 'error' | 'warning' | 'confirm';
    onConfirm?: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'success'
  });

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

  // Helper functions to open modal
  const showAlert = (title: string, message: string, type: 'success' | 'error' | 'warning') => {
    setModal({
      isOpen: true,
      title,
      message,
      type,
    });
  };

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setModal({
      isOpen: true,
      title,
      message,
      type: 'confirm',
      onConfirm
    });
  };

  // Trigger On-Demand Provisioning
  const handleTriggerProvisioning = async () => {
    if (!activeRouter) {
      showAlert('Connection Required', 'No active router configured.', 'warning');
      return;
    }
    if (!activeRouter.id) {
      showAlert('Invalid Router ID', 'This router does not have a valid server ID. Please register it as a cloud router first.', 'error');
      return;
    }

    showConfirm(
      'Confirm Provisioning',
      'This action will configure the Hotspot profiles, bridge setup, queue rules, and system settings on your remote MikroTik router. Do you want to proceed?',
      async () => {
        setIsProvisioning(true);
        setProvisionMessage('Step 1/2: Submitting provisioning request to server...');
        try {
          const res = await provisionRestOfConfigAPI(activeRouter.id);
          if (res.success) {
            showAlert('Success', res.message || 'On-demand REST provisioning complete.', 'success');
          } else {
            showAlert('Provisioning finished', `Details: ${res.message}`, 'warning');
          }
        } catch (e: any) {
          console.error(e);
          showAlert('Provisioning Failed', e.message || 'REST communication timeout', 'error');
        } finally {
          setIsProvisioning(false);
          setProvisionMessage('');
        }
      }
    );
  };

  return (
    <div style={{ padding: '24px 20px', maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h2 style={{ fontSize: '26px', fontWeight: '700', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Settings size={28} color="var(--primary)" /> Settings
        </h2>
        <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: '4px 0 0' }}>Configure application preferences, theme preferences, and local provisioning</p>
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

      {/* Theme Preferences Card */}
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
          {theme === 'dark' ? <Moon size={18} color="var(--primary)" /> : <Sun size={18} color="var(--primary)" />} 
          Theme Preferences
        </h3>
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Choose light or dark visual presentation</p>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '4px' }}>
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
              gap: '6px',
              cursor: 'pointer'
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
              gap: '6px',
              cursor: 'pointer'
            }}
            onClick={() => toggleTheme('light')}
          >
            <Sun size={14} /> Light
          </button>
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

      {/* Custom Modal Popup */}
      {modal.isOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px',
        }}>
          <div style={{
            background: 'var(--glass-bg, rgba(20, 20, 20, 0.85))',
            border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.1))',
            borderRadius: '16px',
            padding: '24px',
            maxWidth: '450px',
            width: '100%',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            color: 'var(--foreground, #fff)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {modal.type === 'success' && <ShieldCheck size={24} color="#22c55e" />}
                {modal.type === 'error' && <AlertTriangle size={24} color="#ef4444" />}
                {modal.type === 'warning' && <AlertTriangle size={24} color="#f59e0b" />}
                {modal.type === 'confirm' && <Rocket size={24} color="var(--primary)" />}
                <h4 style={{ margin: 0, fontSize: '18px', fontWeight: '700' }}>{modal.title}</h4>
              </div>
              <button 
                onClick={() => setModal(prev => ({ ...prev, isOpen: false }))}
                style={{ 
                  background: 'transparent', 
                  border: 'none', 
                  color: 'var(--text-muted, #94a3b8)', 
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} />
              </button>
            </div>
            
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted, #94a3b8)', lineHeight: 1.5 }}>
              {modal.message}
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
              {modal.type === 'confirm' ? (
                <>
                  <button 
                    style={{ 
                      padding: '8px 16px', 
                      borderRadius: '8px', 
                      border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.1))',
                      backgroundColor: 'transparent',
                      color: 'var(--foreground, #fff)',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                    onClick={() => setModal(prev => ({ ...prev, isOpen: false }))}
                  >
                    Cancel
                  </button>
                  <button 
                    style={{ 
                      padding: '8px 16px', 
                      borderRadius: '8px', 
                      border: 'none',
                      backgroundColor: 'var(--primary, #3b82f6)',
                      color: '#fff',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                    onClick={() => {
                      setModal(prev => ({ ...prev, isOpen: false }));
                      if (modal.onConfirm) modal.onConfirm();
                    }}
                  >
                    Proceed
                  </button>
                </>
              ) : (
                <button 
                  style={{ 
                    padding: '8px 20px', 
                    borderRadius: '8px', 
                    border: 'none',
                    backgroundColor: modal.type === 'success' ? '#22c55e' : modal.type === 'error' ? '#ef4444' : 'var(--primary, #3b82f6)',
                    color: '#fff',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                  onClick={() => setModal(prev => ({ ...prev, isOpen: false }))}
                >
                  OK
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
