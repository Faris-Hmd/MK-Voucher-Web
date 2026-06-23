"use client";

import React, { useState, useEffect } from 'react';
import { provisionRestOfConfigAPI, updateRouterProfileAPI } from '@/api';
import { 
  Rocket, Moon, Sun, Server, Globe, 
  Settings, Check, AlertTriangle, ShieldCheck, X,
  Wifi, Shield, Folder, Network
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

  // Provisioning custom setup states
  const [isProvisionModalOpen, setIsProvisionModalOpen] = useState(false);
  const [wifiNameInput, setWifiNameInput] = useState('');
  const [wifiNameEdit, setWifiNameEdit] = useState('');
  const [isSavingWifiName, setIsSavingWifiName] = useState(false);
  const [deviceNameEdit, setDeviceNameEdit] = useState('');
  const [isSavingDeviceName, setIsSavingDeviceName] = useState(false);
  const [provisionOptions, setProvisionOptions] = useState<string[]>([
    'bridge_dhcp',
    'hotspot_server',
    'wireless_ssid',
    'anti_tethering',
    'hotspot_files'
  ]);

  const toggleProvisionOption = (opt: string) => {
    if (provisionOptions.includes(opt)) {
      setProvisionOptions(provisionOptions.filter(o => o !== opt));
    } else {
      setProvisionOptions([...provisionOptions, opt]);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      // 1. Get active router
      const activeConf = localStorage.getItem('@router_config');
      if (activeConf) {
        try {
          const parsed = JSON.parse(activeConf);
          setActiveRouter(parsed);
          if (parsed && parsed.wifiName) {
            setWifiNameInput(parsed.wifiName);
            setWifiNameEdit(parsed.wifiName);
          }
          if (parsed && parsed.name) {
            setDeviceNameEdit(parsed.name);
          }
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

  // Save Wi-Fi Name (SSID) to backend
  const handleSaveWifiName = async () => {
    if (!activeRouter) {
      showAlert('No Connected Gateway', 'Please connect to a gateway first.', 'warning');
      return;
    }
    if (!activeRouter.id) {
      showAlert('Invalid Router', 'Could not identify active router ID.', 'error');
      return;
    }
    if (!wifiNameEdit.trim()) {
      showAlert('Invalid SSID', 'Wi-Fi name cannot be empty.', 'warning');
      return;
    }

    setIsSavingWifiName(true);
    try {
      const res = await updateRouterProfileAPI(activeRouter.id, { wifiName: wifiNameEdit });
      if (res.success) {
        showAlert('Wi-Fi Name Saved', 'SSID updated successfully in the server profile. Note that to apply this change to the router hardware, you should run the provision tool.', 'success');
        
        // Update local activeRouter state and local storage config
        const updatedRouter = { ...activeRouter, wifiName: wifiNameEdit };
        setActiveRouter(updatedRouter);
        localStorage.setItem('@router_config', JSON.stringify(updatedRouter));
        
        // Also sync the provisioning modal input
        setWifiNameInput(wifiNameEdit);
      } else {
        showAlert('Failed to Save', res.message || 'Server error', 'error');
      }
    } catch (e: any) {
      console.error(e);
      showAlert('Save Failed', e.message || 'Network communication failure', 'error');
    } finally {
      setIsSavingWifiName(false);
    }
  };

  // Save Device Name to backend
  const handleSaveDeviceName = async () => {
    if (!activeRouter) {
      showAlert('No Connected Gateway', 'Please connect to a gateway first.', 'warning');
      return;
    }
    if (!activeRouter.id) {
      showAlert('Invalid Router', 'Could not identify active router ID.', 'error');
      return;
    }
    if (!deviceNameEdit.trim()) {
      showAlert('Invalid Name', 'Device name cannot be empty.', 'warning');
      return;
    }

    setIsSavingDeviceName(true);
    try {
      const res = await updateRouterProfileAPI(activeRouter.id, { name: deviceNameEdit });
      if (res.success) {
        showAlert('Device Name Saved', 'Device name updated successfully in the server profile.', 'success');
        
        // Update local activeRouter state and local storage config
        const updatedRouter = { ...activeRouter, name: deviceNameEdit };
        setActiveRouter(updatedRouter);
        localStorage.setItem('@router_config', JSON.stringify(updatedRouter));
      } else {
        showAlert('Failed to Save', res.message || 'Server error', 'error');
      }
    } catch (e: any) {
      console.error(e);
      showAlert('Save Failed', e.message || 'Network communication failure', 'error');
    } finally {
      setIsSavingDeviceName(false);
    }
  };

  // Trigger On-Demand Provisioning Setup Modal
  const handleTriggerProvisioning = () => {
    if (!activeRouter) {
      showAlert('Connection Required', 'No active router configured.', 'warning');
      return;
    }
    if (!activeRouter.id) {
      showAlert('Invalid Router ID', 'This router does not have a valid server ID. Please register it as a cloud router first.', 'error');
      return;
    }

    setWifiNameInput(activeRouter.wifiName || '');
    setIsProvisionModalOpen(true);
  };

  // Execute Provisioning
  const handleProceedProvision = async () => {
    if (provisionOptions.length === 0) {
      showAlert('No Options Selected', 'Please select at least one provisioning task to proceed.', 'warning');
      return;
    }
    const needsSSID = provisionOptions.includes('wireless_ssid') || provisionOptions.includes('hotspot_files');
    if (needsSSID && !wifiNameInput.trim()) {
      showAlert('SSID Name Required', 'Please enter a Wi-Fi/Brand name for the selected configuration options.', 'warning');
      return;
    }
    setIsProvisionModalOpen(false);
    setIsProvisioning(true);
    setProvisionMessage('Step 1/2: Submitting provisioning request to server...');
    try {
      const res = await provisionRestOfConfigAPI(activeRouter.id, wifiNameInput, provisionOptions);
      if (res.success) {
        showAlert('Success', res.message || 'On-demand REST provisioning complete.', 'success');
        
        // Update local activeRouter state and local storage
        const updated = { ...activeRouter, wifiName: wifiNameInput };
        setActiveRouter(updated);
        if (typeof window !== 'undefined') {
          localStorage.setItem('@router_config', JSON.stringify(updated));
        }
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '8px' }}>
            {/* Device Name Field */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Device Name</span>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input 
                  type="text"
                  placeholder="Enter Device Name"
                  value={deviceNameEdit}
                  onChange={(e) => setDeviceNameEdit(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.15))',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    color: 'var(--foreground, #fff)',
                    fontSize: '13px',
                    outline: 'none',
                    width: '100%',
                    maxWidth: '300px',
                  }}
                />
                <button
                  onClick={handleSaveDeviceName}
                  disabled={isSavingDeviceName || deviceNameEdit === (activeRouter.name || '')}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: deviceNameEdit === (activeRouter.name || '') ? 'rgba(255, 255, 255, 0.05)' : 'var(--primary)',
                    color: deviceNameEdit === (activeRouter.name || '') ? 'var(--text-muted)' : '#fff',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: deviceNameEdit === (activeRouter.name || '') ? 'default' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    height: '38px',
                  }}
                >
                  {isSavingDeviceName ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>

            {/* Wi-Fi SSID Field */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Wi-Fi Name (SSID)</span>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input 
                  type="text"
                  placeholder="Enter Wi-Fi SSID"
                  value={wifiNameEdit}
                  onChange={(e) => setWifiNameEdit(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.15))',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    color: 'var(--foreground, #fff)',
                    fontSize: '13px',
                    outline: 'none',
                    width: '100%',
                    maxWidth: '300px',
                  }}
                />
                <button
                  onClick={handleSaveWifiName}
                  disabled={isSavingWifiName || wifiNameEdit === (activeRouter.wifiName || '')}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: wifiNameEdit === (activeRouter.wifiName || '') ? 'rgba(255, 255, 255, 0.05)' : 'var(--primary)',
                    color: wifiNameEdit === (activeRouter.wifiName || '') ? 'var(--text-muted)' : '#fff',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: wifiNameEdit === (activeRouter.wifiName || '') ? 'default' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    height: '38px',
                  }}
                >
                  {isSavingWifiName ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Provisioning Modal */}
      {isProvisionModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9998,
          padding: '20px',
        }}>
          <div style={{
            background: 'var(--glass-bg, rgba(20, 20, 20, 0.9))',
            border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.12))',
            borderRadius: '16px',
            padding: '24px',
            maxWidth: '600px',
            width: '100%',
            boxShadow: '0 25px 50px rgba(0, 0, 0, 0.6)',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            color: 'var(--foreground, #fff)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Rocket size={24} color="var(--primary)" />
                <h4 style={{ margin: 0, fontSize: '18px', fontWeight: '700' }}>
                  Provision Gateway: {activeRouter?.name || activeRouter?.ip}
                </h4>
              </div>
              <button 
                onClick={() => setIsProvisionModalOpen(false)}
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

            {/* Script Selection Title */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-muted, #94a3b8)' }}>
                Select Configuration & Templates to Push
              </label>
              <span style={{ fontSize: '11px', color: 'var(--text-muted, #94a3b8)' }}>
                Choose which scripts to execute and whether to deploy the captive portal templates.
              </span>
            </div>

            {/* Selection Options List */}
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              gap: '8px', 
              maxHeight: '420px', 
              overflowY: 'auto', 
              paddingRight: '6px' 
            }}>
              {[
                { 
                  id: 'bridge_dhcp', 
                  label: 'Bridge & DHCP Server', 
                  desc: 'Flushes existing config, binds LAN ports to Bridge, sets up IP (192.168.88.1), DHCP pool, and DNS.', 
                  icon: <Network size={16} /> 
                },
                { 
                  id: 'hotspot_server', 
                  label: 'Hotspot Server Setup', 
                  desc: 'Generates user profiles, binds hotspot server to bridge, and enables cookie authentication.', 
                  icon: <Rocket size={16} /> 
                },
                { 
                  id: 'wireless_ssid', 
                  label: 'Wireless SSID Config', 
                  desc: 'Sets the Wi-Fi Name (SSID) on active wireless/virtual interfaces and binds them to the LAN bridge.', 
                  icon: <Wifi size={16} /> 
                },
                { 
                  id: 'anti_tethering', 
                  label: 'Anti-Tethering Setup', 
                  desc: 'Adds firewall/mangle rules to drop packets with custom TTL, blocking unauthorized hotspot sharing.', 
                  icon: <Shield size={16} /> 
                },
                { 
                  id: 'hotspot_files', 
                  label: 'Upload Hotspot Portal Templates', 
                  desc: 'Pushes the custom responsive captive portal templates and web assets directly to router storage.', 
                  icon: <Folder size={16} /> 
                }
              ].map(opt => {
                const isSelected = provisionOptions.includes(opt.id);
                return (
                  <div
                    key={opt.id}
                    onClick={() => toggleProvisionOption(opt.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      backgroundColor: isSelected ? 'rgba(34, 197, 94, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                      border: `1.5px solid ${isSelected ? 'var(--accent, #22c55e)' : 'var(--glass-border, rgba(255, 255, 255, 0.1))'}`,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '6px',
                      backgroundColor: isSelected ? 'rgba(34, 197, 94, 0.15)' : 'rgba(255, 255, 255, 0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isSelected ? '#22c55e' : 'var(--text-muted, #94a3b8)',
                      flexShrink: 0
                    }}>
                      {opt.icon}
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px', textAlign: 'left' }}>
                      <span style={{ fontSize: '13px', fontWeight: '700', color: isSelected ? 'var(--foreground, #fff)' : 'var(--text-muted, #94a3b8)' }}>
                        {opt.label}
                      </span>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted, #94a3b8)', lineHeight: 1.2 }}>
                        {opt.desc}
                      </span>
                    </div>
                    <div style={{
                      width: '16px',
                      height: '16px',
                      borderRadius: '4px',
                      border: `1.5px solid ${isSelected ? '#22c55e' : 'rgba(255, 255, 255, 0.3)'}`,
                      backgroundColor: isSelected ? '#22c55e' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {isSelected && <Check size={10} color="#fff" strokeWidth={3} />}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* WiFi SSID Config Input (Conditional) */}
            {(provisionOptions.includes('wireless_ssid') || provisionOptions.includes('hotspot_files')) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', transition: 'all 0.2s ease' }}>
                <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-muted, #94a3b8)' }}>
                  {provisionOptions.includes('wireless_ssid') && provisionOptions.includes('hotspot_files')
                    ? 'Wi-Fi SSID & Portal Brand Name'
                    : provisionOptions.includes('hotspot_files')
                    ? 'Portal Brand Name (SSID)'
                    : 'Wi-Fi SSID Name'}
                </label>
                <input 
                  type="text" 
                  value={wifiNameInput}
                  onChange={(e) => setWifiNameInput(e.target.value)}
                  placeholder="e.g. Abdo-Wifi"
                  style={{
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.15))',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    color: 'var(--foreground, #fff)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
                <span style={{ fontSize: '11px', color: 'var(--text-muted, #94a3b8)' }}>
                  {provisionOptions.includes('hotspot_files') 
                    ? 'This name will be injected into the hotspot files to customize the portal branding.'
                    : 'This name will set the SSID on the wireless/virtual interfaces of the router.'}
                </span>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
              <button 
                style={{ 
                  padding: '10px 20px', 
                  borderRadius: '8px', 
                  border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.1))',
                  backgroundColor: 'transparent',
                  color: 'var(--foreground, #fff)',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
                onClick={() => setIsProvisionModalOpen(false)}
              >
                Cancel
              </button>
              <button 
                style={{ 
                  padding: '10px 20px', 
                  borderRadius: '8px', 
                  border: 'none',
                  backgroundColor: 'var(--accent, #22c55e)',
                  color: '#fff',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
                onClick={handleProceedProvision}
              >
                Confirm & Provision
              </button>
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
