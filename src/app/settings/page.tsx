"use client";

import React, { useState, useEffect } from 'react';
import { provisionRestOfConfigAPI, updateRouterProfileAPI } from '@/api';
import { 
  Rocket, Moon, Sun, Server, Globe, 
  Settings, Check, AlertTriangle, ShieldCheck, X,
  Wifi, Shield, Folder, Network, ArrowLeft, ChevronDown,
  Key, Users, Phone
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
  const [showProvisionScreen, setShowProvisionScreen] = useState(false);
  const [wifiNameInput, setWifiNameInput] = useState('');
  const [wifiNameEdit, setWifiNameEdit] = useState('');
  const [deviceNameEdit, setDeviceNameEdit] = useState('');
  const [supportNameEdit, setSupportNameEdit] = useState('');
  const [supportPhoneEdit, setSupportPhoneEdit] = useState('');
  const [routerModelEdit, setRouterModelEdit] = useState<'hap-ax2' | 'hap-ax3' | 'l009' | 'hap-lite' | 'hap-ac2' | 'hap-ac3' | 'hap-ax-lite' | 'chr' | 'other'>('hap-ax2');
  const [ownersEdit, setOwnersEdit] = useState<string[]>([]);
  const [userEdit, setUserEdit] = useState('');
  const [passEdit, setPassEdit] = useState('');
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [isSavingGatewayDetails, setIsSavingGatewayDetails] = useState(false);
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
          if (parsed && parsed.supportName) {
            setSupportNameEdit(parsed.supportName);
          }
          if (parsed && parsed.supportPhone) {
            setSupportPhoneEdit(parsed.supportPhone);
          }
          if (parsed && parsed.model) {
            setRouterModelEdit(parsed.model);
          } else {
            setRouterModelEdit('other');
          }
          if (parsed && parsed.owners) {
            setOwnersEdit(parsed.owners);
          } else if (parsed && parsed.owner) {
            setOwnersEdit([parsed.owner]);
          } else {
            setOwnersEdit([]);
          }
          if (parsed && parsed.user) {
            setUserEdit(parsed.user);
          } else {
            setUserEdit('admin');
          }
          if (parsed && parsed.pass) {
            setPassEdit(parsed.pass);
          } else {
            setPassEdit('');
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

  // Save all Connected Gateway Details to backend in a single call
  const handleSaveGatewayDetails = async () => {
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
    if (!wifiNameEdit.trim()) {
      showAlert('Invalid SSID', 'Wi-Fi name cannot be empty.', 'warning');
      return;
    }

    setIsSavingGatewayDetails(true);
    try {
      const parsedOwners = ownersEdit.map(e => e.trim()).filter(Boolean);
      const res = await updateRouterProfileAPI(activeRouter.id, {
        name: deviceNameEdit,
        wifiName: wifiNameEdit,
        supportName: supportNameEdit,
        supportPhone: supportPhoneEdit,
        model: routerModelEdit,
        owners: parsedOwners,
        user: userEdit.trim(),
        pass: passEdit,
      });
      if (res.success) {
        showAlert('Details Saved', 'Gateway details updated successfully in the server profile. Note that to apply Wi-Fi and support changes to the router hardware, you should run the provision tool.', 'success');
        
        // Update local activeRouter state and local storage config
        const updatedRouter = { 
          ...activeRouter, 
          name: deviceNameEdit,
          wifiName: wifiNameEdit,
          supportName: supportNameEdit,
          supportPhone: supportPhoneEdit,
          model: routerModelEdit,
          owners: parsedOwners,
          user: userEdit.trim(),
          pass: passEdit,
        };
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
      setIsSavingGatewayDetails(false);
    }
  };

  // Trigger On-Demand Provisioning Setup Inner Screen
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
    setShowProvisionScreen(true);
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
    setShowProvisionScreen(false);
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

  const activeOwners = activeRouter?.owners || (activeRouter?.owner ? [activeRouter.owner] : []);
  const normalizedActiveOwners = activeOwners.map((e: string) => e.trim()).filter(Boolean).sort();
  const normalizedCurrentOwners = ownersEdit.map((e: string) => e.trim()).filter(Boolean).sort();
  const ownersChanged = JSON.stringify(normalizedActiveOwners) !== JSON.stringify(normalizedCurrentOwners);

  const hasChanges = 
    activeRouter && (
      deviceNameEdit !== (activeRouter.name || '') ||
      wifiNameEdit !== (activeRouter.wifiName || '') ||
      supportNameEdit !== (activeRouter.supportName || '') ||
      supportPhoneEdit !== (activeRouter.supportPhone || '') ||
      routerModelEdit !== (activeRouter.model || 'other') ||
      userEdit !== (activeRouter.user || 'admin') ||
      passEdit !== (activeRouter.pass || '') ||
      ownersChanged
    );

  if (showProvisionScreen) {
    return (
      <div style={{ padding: '24px 20px', maxWidth: '1000px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Back navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <button 
            type="button"
            onClick={() => setShowProvisionScreen(false)} 
            style={{ 
              background: 'transparent', 
              border: 'none', 
              color: 'var(--primary)', 
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '6px',
              borderRadius: '50%',
              backgroundColor: 'var(--secondary)'
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: '800', margin: 0 }}>
              Cloud Provisioning Configuration
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
              Targeting: <strong style={{ color: 'var(--foreground)' }}>{activeRouter?.name || activeRouter?.ip}</strong>
            </p>
          </div>
        </div>

        {/* Layout: Two Column */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }} className="provision-grid">
          {/* Column 1: Config Checkboxes */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '20px', padding: '20px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)' }}>
                Select Configuration Options
              </label>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Select the modules to provision on this router.
              </span>
            </div>

            {/* Checkbox Items */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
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
                      padding: '12px',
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
                      color: isSelected ? '#22c55e' : 'var(--text-muted)',
                      flexShrink: 0
                    }}>
                      {opt.icon}
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px', textAlign: 'left' }}>
                      <span style={{ fontSize: '13px', fontWeight: '700', color: isSelected ? 'var(--foreground)' : 'var(--text-muted)' }}>
                        {opt.label}
                      </span>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: 1.2 }}>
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

            {/* Wi-Fi SSID Config Input (Conditional) */}
            {(provisionOptions.includes('wireless_ssid') || provisionOptions.includes('hotspot_files')) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-muted)' }}>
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
                    border: '1px solid var(--glass-border)',
                    backgroundColor: 'var(--secondary)',
                    color: 'var(--foreground)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
              <button
                type="button"
                onClick={() => setShowProvisionScreen(false)}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: '1px solid var(--glass-border)',
                  backgroundColor: 'transparent',
                  color: 'var(--foreground)',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Back to Settings
              </button>
              <button
                type="button"
                onClick={handleProceedProvision}
                disabled={isProvisioning}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: 'var(--accent, #22c55e)',
                  color: '#fff',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                {isProvisioning ? (
                  <>
                    <div className="spinner" style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid #fff', borderTopColor: 'transparent' }}></div>
                    Provisioning...
                  </>
                ) : 'Confirm & Provision'}
              </button>
            </div>

            {isProvisioning && (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', animation: 'pulse 1.5s infinite', marginTop: '8px' }}>
                {provisionMessage}
              </div>
            )}
          </div>

          {/* Column 2: Live Captive Portal Preview */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '20px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Globe size={18} color="var(--primary)" /> Captive Portal Live Preview
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                Real-time layout as rendered on user devices. Reflects the Portal Brand Name and technical support parameters.
              </p>
            </div>

            <div 
              style={{ 
                width: '100%', 
                backgroundColor: '#0f172a', 
                backgroundImage: 'radial-gradient(circle at 50% 50%, #1e293b 0%, #0f172a 100%)',
                borderRadius: '12px',
                padding: '40px 16px',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                position: 'relative',
                overflow: 'hidden',
                minHeight: '400px',
                border: '1px solid var(--glass-border)',
                direction: 'rtl' 
              }}
            >
              <div style={{
                position: 'absolute',
                top: '-50px',
                right: '-50px',
                width: '200px',
                height: '200px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(16, 185, 129, 0.15) 0%, transparent 70%)',
                pointerEvents: 'none'
              }} />
              <div style={{
                position: 'absolute',
                bottom: '-50px',
                left: '-50px',
                width: '200px',
                height: '200px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(239, 68, 68, 0.1) 0%, transparent 70%)',
                pointerEvents: 'none'
              }} />

              {/* Portal Card */}
              <div 
                style={{
                  width: '100%',
                  maxWidth: '300px',
                  background: 'rgba(255, 255, 255, 0.95)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  border: '1px solid rgba(0, 0, 0, 0.08)',
                  borderRadius: '16px',
                  padding: '28px 20px 24px',
                  boxShadow: '0 20px 40px rgba(0, 0, 0, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  zIndex: 2,
                  boxSizing: 'border-box'
                }}
              >
                <svg 
                  viewBox="0 0 24 24" 
                  xmlns="http://www.w3.org/2000/svg" 
                  style={{ 
                    width: '44px', 
                    height: '44px', 
                    fill: '#10b981', 
                    marginBottom: '12px',
                    filter: 'drop-shadow(0 4px 6px rgba(16, 185, 129, 0.2))'
                  }}
                >
                  <path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z"/>
                </svg>

                <h4 style={{ fontSize: '17px', fontWeight: '800', margin: '0 0 4px', background: 'linear-gradient(135deg, #0f172a 0%, #007229 50%, #d21034 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', display: 'inline-block' }}>
                  {wifiNameInput || 'Wi-Fi Network'}
                </h4>

                <p style={{ fontSize: '11px', color: '#475569', margin: '0 0 14px', fontWeight: '500' }}>
                  ادخل الكرت للاتصال بالشبكة
                </p>

                <div style={{ width: '100%', background: 'rgba(0, 0, 0, 0.02)', border: '1px solid rgba(0, 0, 0, 0.06)', borderRadius: '10px', padding: '10px', boxSizing: 'border-box' }}>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
                    <input 
                      type="text" 
                      disabled 
                      placeholder="رمز الاشتراك" 
                      style={{
                        width: '100%',
                        height: '40px',
                        padding: '8px 12px 8px 36px',
                        background: '#ffffff',
                        border: '1.5px solid #cbd5e1',
                        borderRadius: '8px',
                        color: '#0f172a',
                        fontSize: '13px',
                        outline: 'none',
                        textAlign: 'center',
                        fontWeight: '600',
                        boxSizing: 'border-box',
                        cursor: 'not-allowed'
                      }}
                    />
                    <span style={{ position: 'absolute', left: '12px', color: '#94a3b8', display: 'flex', alignItems: 'center' }}>
                      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style={{ width: '14px', height: '14px', fill: 'currentColor' }}>
                        <path d="M18 8H17V6C17 3.24 14.76 1 12 1C9.24 1 7 3.24 7 6V8H6C4.9 8 4 8.9 4 10V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V10C20 8.9 19.1 8 18 8ZM12 17C10.9 17 10 16.1 10 15C10 13.9 10.9 13 12 13C13.1 13 14 13.9 14 15C14 16.1 13.1 17 12 17ZM15.1 8H8.9V6C8.9 4.29 10.29 2.9 12 2.9C13.71 2.9 15.1 4.29 15.1 6V8Z" />
                      </svg>
                    </span>
                  </div>

                  <button 
                    disabled
                    style={{
                      width: '100%',
                      height: '40px',
                      background: 'linear-gradient(135deg, #007229 0%, #10b981 100%)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: '700',
                      marginTop: '8px',
                      boxShadow: '0 4px 10px rgba(0, 114, 41, 0.15)',
                      cursor: 'not-allowed'
                    }}
                  >
                    اتصال
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '14px', flexWrap: 'wrap', width: '100%' }}>
                  <span style={{ fontSize: '10px', color: '#475569', fontWeight: '600' }}>
                    للدعم الفني: <span style={{ color: '#0f172a' }}>{supportNameEdit || 'فارس حمد'}</span>
                  </span>
                  {supportPhoneEdit && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '2px 6px', background: 'transparent', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '4px', fontSize: '9px', fontWeight: '700' }}>
                      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style={{ width: '8px', height: '8px', fill: 'currentColor' }}>
                        <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/>
                      </svg>
                      اتصل بنا
                    </span>
                  )}
                </div>

                <p style={{ marginTop: '14px', fontSize: '9px', color: '#94a3b8' }}>
                  مدعوم من MikroTik RouterOS
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Styles to inject clean styles for grid responsiveness */}
        <style dangerouslySetInnerHTML={{__html: `
          @media (max-width: 768px) {
            .provision-grid {
              grid-template-columns: 1fr !important;
            }
          }
        `}} />

        {/* Custom Confirmation Modals in subscreen */}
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
              direction: 'ltr'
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
              <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted, #94a3b8)', lineHeight: 1.5 }}>{modal.message}</p>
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
                        backgroundColor: 'var(--primary)',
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
                      backgroundColor: modal.type === 'success' ? '#22c55e' : modal.type === 'error' ? '#ef4444' : 'var(--primary)',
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

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          System Settings
        </h2>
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
            <h3 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: '700', color: 'var(--foreground)' }}>
              On-Demand Cloud Setup
            </h3>
            <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.4 }}>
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
                padding: '8px 16px', 
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '600',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                height: '36px'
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

      {/* Section 1: Device & Wireless Setup Card */}
      {activeRouter && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Wifi size={18} color="var(--primary)" /> Device & Wireless Setup
          </h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', marginTop: '4px' }}>
            {/* Device Name Field */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Device Name</span>
              <input 
                type="text"
                placeholder="Enter Device Name"
                value={deviceNameEdit}
                onChange={(e) => setDeviceNameEdit(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--glass-border)',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--foreground)',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Wi-Fi SSID Field */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Wi-Fi Name (SSID)</span>
              <input 
                type="text"
                placeholder="Enter Wi-Fi SSID"
                value={wifiNameEdit}
                onChange={(e) => setWifiNameEdit(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--glass-border)',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--foreground)',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>

          {/* Hardware Model */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Hardware Model</span>
            <div className="custom-select-container" style={{ position: 'relative' }}>
              <button
                type="button"
                className={`custom-select-trigger ${isModelDropdownOpen ? 'open' : ''}`}
                onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--glass-border)',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--foreground)',
                  cursor: 'pointer',
                  height: '40px'
                }}
              >
                <span style={{ fontSize: '13px', fontWeight: '600' }}>
                  {routerModelEdit === 'other'
                    ? 'Other'
                    : routerModelEdit === 'hap-lite'
                      ? 'hAP Lite'
                      : routerModelEdit === 'hap-ac2'
                        ? 'hAP ac²'
                        : routerModelEdit === 'hap-ax2'
                          ? 'hAP ax²'
                          : routerModelEdit === 'hap-ax3'
                            ? 'hAP ax³'
                            : routerModelEdit === 'hap-ac3'
                              ? 'hAP ac³'
                              : routerModelEdit === 'hap-ax-lite'
                                ? 'hAP ax lite'
                                : routerModelEdit === 'chr'
                                  ? 'CHR'
                                  : routerModelEdit.toUpperCase()}
                </span>
                <ChevronDown
                  size={16}
                  style={{
                    transform: isModelDropdownOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.25s',
                    color: 'var(--text-muted)',
                  }}
                />
              </button>

              {isModelDropdownOpen && (
                <>
                  <div
                    style={{
                      position: 'fixed',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      zIndex: 140,
                      cursor: 'default',
                    }}
                    onClick={() => setIsModelDropdownOpen(false)}
                  />
                  <div className="custom-select-options" style={{ top: 'calc(100% + 4px)', borderRadius: '8px', zIndex: 150, width: '100%', boxSizing: 'border-box' }}>
                    {(['hap-ax2', 'hap-ax3', 'l009', 'hap-lite', 'hap-ac2', 'hap-ac3', 'hap-ax-lite', 'chr', 'other'] as const).map(model => {
                      const isSelected = routerModelEdit === model;
                      return (
                        <button
                          key={model}
                          type="button"
                          className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                          onClick={() => {
                            setRouterModelEdit(model);
                            setIsModelDropdownOpen(false);
                          }}
                          style={{
                            padding: '8px 10px',
                            fontSize: '12px',
                            borderRadius: '6px',
                            textAlign: 'left',
                            width: '100%',
                            backgroundColor: isSelected ? 'var(--primary)' : 'transparent',
                            color: isSelected ? '#fff' : 'var(--foreground)',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'block'
                          }}
                        >
                          {model === 'other'
                            ? 'Other'
                            : model === 'hap-lite'
                              ? 'hAP Lite'
                              : model === 'hap-ac2'
                                ? 'hAP ac²'
                                : model === 'hap-ax2'
                                  ? 'hAP ax²'
                                  : model === 'hap-ax3'
                                    ? 'hAP ax³'
                                    : model === 'hap-ac3'
                                      ? 'hAP ac³'
                                      : model === 'hap-ax-lite'
                                        ? 'hAP ax lite'
                                        : model === 'chr'
                                          ? 'CHR'
                                          : model.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Security & Access Control Card */}
      {activeRouter && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Shield size={18} color="var(--primary)" /> Security & Access Control
          </h3>

          {/* Admin Credentials */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', marginTop: '4px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Admin Username</span>
              <input 
                type="text"
                placeholder="admin"
                value={userEdit}
                onChange={(e) => setUserEdit(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--glass-border)',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--foreground)',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Admin Password</span>
              <input 
                type="password"
                placeholder="Enter Admin Password"
                value={passEdit}
                onChange={(e) => setPassEdit(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--glass-border)',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--foreground)',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>

          {/* Authorized Owners Field */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
              <Users size={15} color="var(--primary)" />
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Authorized Owners</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {ownersEdit.map((owner, index) => (
                <div key={index} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input 
                    type="email"
                    placeholder="e.g. owner@example.com"
                    value={owner}
                    onChange={(e) => {
                      const newOwners = [...ownersEdit];
                      newOwners[index] = e.target.value;
                      setOwnersEdit(newOwners);
                    }}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--glass-border)',
                      backgroundColor: 'var(--secondary)',
                      color: 'var(--foreground)',
                      fontSize: '13px',
                      outline: 'none',
                      flex: 1,
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const newOwners = ownersEdit.filter((_, idx) => idx !== index);
                      setOwnersEdit(newOwners);
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#ef4444',
                      cursor: 'pointer',
                      padding: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(239, 68, 68, 0.08)',
                      height: '38px',
                      width: '38px',
                      boxSizing: 'border-box'
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
              
              <button
                type="button"
                onClick={() => setOwnersEdit([...ownersEdit, ''])}
                className="btn-secondary"
                style={{
                  padding: '8px 12px',
                  fontSize: '12px',
                  borderRadius: '8px',
                  width: 'fit-content',
                  alignSelf: 'flex-start',
                  marginTop: '2px',
                  height: 'auto'
                }}
              >
                + Add Owner Email
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section 3: Support Parameters Card */}
      {activeRouter && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Phone size={18} color="var(--primary)" /> Support Contact Parameters
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', marginTop: '4px' }}>
            {/* Support Contact Name */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Support Contact Name</span>
              <input 
                type="text"
                placeholder="e.g. Faris Hamad"
                value={supportNameEdit}
                onChange={(e) => setSupportNameEdit(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--glass-border)',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--foreground)',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Support Phone Number */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Support Phone Number</span>
              <input 
                type="text"
                placeholder="e.g. +249906677515"
                value={supportPhoneEdit}
                onChange={(e) => setSupportPhoneEdit(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--glass-border)',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--foreground)',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Actions Panel */}
      {activeRouter && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px', width: '100%', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              showConfirm(
                'Reset to Defaults?',
                'This will reset SSID, Support Name, and Phone to system-default values. You will need to save changes to commit them.',
                () => {
                  setWifiNameEdit('Abdo-Wifi');
                  setSupportNameEdit('فارس حمد');
                  setSupportPhoneEdit('+249966626693');
                }
              );
            }}
            disabled={isSavingGatewayDetails}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              backgroundColor: 'transparent',
              border: '1px solid var(--glass-border)',
              color: 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
              height: '38px',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.3)';
              e.currentTarget.style.color = '#ef4444';
              e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.04)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--glass-border)';
              e.currentTarget.style.color = 'var(--text-muted)';
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            Reset to Defaults
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            {hasChanges && (
              <button
                type="button"
                onClick={() => {
                  setDeviceNameEdit(activeRouter?.name || '');
                  setWifiNameEdit(activeRouter?.wifiName || '');
                  setSupportNameEdit(activeRouter?.supportName || '');
                  setSupportPhoneEdit(activeRouter?.supportPhone || '');
                  setRouterModelEdit(activeRouter?.model || 'other');
                  setUserEdit(activeRouter?.user || 'admin');
                  setPassEdit(activeRouter?.pass || '');
                  const activeOwners = activeRouter?.owners || (activeRouter?.owner ? [activeRouter.owner] : []);
                  setOwnersEdit(activeOwners);
                }}
                disabled={isSavingGatewayDetails}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  backgroundColor: 'transparent',
                  border: '1px solid var(--glass-border)',
                  color: 'var(--text-muted)',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  height: '38px',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--secondary)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                Discard
              </button>
            )}

            <button
              onClick={handleSaveGatewayDetails}
              disabled={!hasChanges || isSavingGatewayDetails}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: (!hasChanges || isSavingGatewayDetails) ? 'var(--secondary)' : 'var(--primary)',
                color: (!hasChanges || isSavingGatewayDetails) ? 'var(--text-muted)' : '#fff',
                fontSize: '13px',
                fontWeight: '600',
                cursor: (!hasChanges || isSavingGatewayDetails) ? 'default' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                height: '38px',
                borderStyle: 'solid',
                borderWidth: (!hasChanges || isSavingGatewayDetails) ? '1px' : '0px',
                borderColor: 'var(--glass-border)'
              }}
            >
              {isSavingGatewayDetails ? 'Saving...' : 'Save Changes'}
            </button>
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
