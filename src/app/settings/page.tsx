"use client";

import React, { useState, useEffect } from 'react';
import { updateRouterProfileAPI, fetchSingleRouterStatusAPI, provisionHotspotFilesAPI, provisionHotspotServerAPI, provisionWifiSSIDAPI, provisionTimezoneAPI } from '@/api';
import {
  Rocket, Moon, Sun, Server, Globe,
  Settings, Check, AlertTriangle, ShieldCheck, X,
  Wifi, Shield, Folder, Network, ArrowLeft, ChevronDown,
  Key, Users, Phone
} from 'lucide-react';

const TIMEZONE_LABELS: Record<string, string> = {
  'Asia/Riyadh': 'Asia/Riyadh (Saudi Arabia)',
  'Asia/Dubai': 'Asia/Dubai (UAE)',
  'Asia/Kuwait': 'Asia/Kuwait',
  'Asia/Qatar': 'Asia/Qatar',
  'Asia/Bahrain': 'Asia/Bahrain',
  'Asia/Muscat': 'Asia/Muscat (Oman)',
  'Asia/Amman': 'Asia/Amman (Jordan)',
  'Asia/Beirut': 'Asia/Beirut (Lebanon)',
  'Asia/Damascus': 'Asia/Damascus (Syria)',
  'Asia/Baghdad': 'Asia/Baghdad (Iraq)',
  'Africa/Khartoum': 'Africa/Khartoum (Sudan)',
  'Africa/Cairo': 'Africa/Cairo (Egypt)',
  'Europe/London': 'Europe/London (GMT)',
  'Europe/Istanbul': 'Europe/Istanbul',
  'UTC': 'UTC / GMT',
};

const TIMEZONE_ORDER = [
  'Africa/Khartoum',
  'Africa/Cairo',
  'Asia/Baghdad',
  'Asia/Riyadh',
  'Asia/Dubai',
  'Asia/Kuwait',
  'Asia/Qatar',
  'Asia/Bahrain',
  'Asia/Muscat',
  'Asia/Amman',
  'Asia/Beirut',
  'Asia/Damascus',
  'Europe/London',
  'Europe/Istanbul',
  'UTC',
];

export default function SettingsPage() {
  const [activeRouter, setActiveRouter] = useState<any>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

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

  const [wifiNameEdit, setWifiNameEdit] = useState('');
  const [deviceNameEdit, setDeviceNameEdit] = useState('');
  const [supportNameEdit, setSupportNameEdit] = useState('');
  const [supportPhoneEdit, setSupportPhoneEdit] = useState('');
  const [routerModelEdit, setRouterModelEdit] = useState<'hap-ax2' | 'hap-ax3' | 'l009' | 'hap-lite' | 'hap-ac2' | 'hap-ac3' | 'hap-ax-lite' | 'chr' | 'other'>('hap-ax2');
  const [ownersEdit, setOwnersEdit] = useState<string[]>([]);
  const [userEdit, setUserEdit] = useState('');
  const [passEdit, setPassEdit] = useState('');
  const [timezoneEdit, setTimezoneEdit] = useState('Africa/Khartoum');
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [isTimezoneDropdownOpen, setIsTimezoneDropdownOpen] = useState(false);
  const [isSavingGatewayDetails, setIsSavingGatewayDetails] = useState(false);
  const [isUploadingPortalFiles, setIsUploadingPortalFiles] = useState(false);
  const [isProvisioningHotspotServer, setIsProvisioningHotspotServer] = useState(false);

  const [isPollingStatus, setIsPollingStatus] = useState(false);
  const [routerOnline, setRouterOnline] = useState(true);
  const [liveSettings, setLiveSettings] = useState<{
    timezone: string;
    wifiName: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      // 1. Get active router
      const activeConf = localStorage.getItem('@router_config');
      if (activeConf) {
        try {
          const parsed = JSON.parse(activeConf);
          setActiveRouter(parsed);
          if (parsed && parsed.wifiName) {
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
          if (parsed && parsed.timezone) {
            setTimezoneEdit(parsed.timezone);
          } else {
            setTimezoneEdit('Africa/Khartoum');
          }
          if (parsed && parsed.id) {
            const loadLive = async (routerId: string) => {
              setIsPollingStatus(true);
              setRouterOnline(true);
              try {
                const liveStatus = await fetchSingleRouterStatusAPI(routerId);
                console.log("Live status:", liveStatus);
                setRouterOnline(liveStatus.online);
                if (liveStatus.online) {
                  const live = {
                    timezone: liveStatus.timezone,
                    wifiName: liveStatus.wifiName
                  };
                  setLiveSettings(live);
                  setTimezoneEdit(live.timezone);
                  setWifiNameEdit(live.wifiName);
                }
              } catch (e: any) {
                console.error("Failed to fetch live provision status:", e);
                setRouterOnline(false);
              } finally {
                setIsPollingStatus(false);
              }
            };
            loadLive(parsed.id);
          }
        } catch (e) { }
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

  // Save all Connected Gateway Details to backend in a single call (with live sync)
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

    const parsedOwners = ownersEdit.map(e => e.trim()).filter(Boolean);
    if (parsedOwners.length === 0) {
      showAlert('Owner Required', 'At least one owner email is required.', 'warning');
      return;
    }

    setIsSavingGatewayDetails(true);
    try {
      const res = await updateRouterProfileAPI(activeRouter.id, {
        name: deviceNameEdit,
        model: routerModelEdit,
        owners: parsedOwners,
        user: userEdit.trim(),
        pass: passEdit,
      });

      if (res.success) {
        let alertType: 'success' | 'warning' = 'success';
        const provisionErrors: string[] = [];
        const provisionUpdates: string[] = [];

        if (routerOnline && liveSettings) {
          if (wifiNameEdit !== liveSettings.wifiName) {
            try {
              const wifiRes = await provisionWifiSSIDAPI(activeRouter.id, wifiNameEdit);
              if (wifiRes.success) {
                provisionUpdates.push('Wi-Fi SSID updated on router.');
              } else {
                provisionErrors.push(`Wi-Fi SSID failed: ${wifiRes.message}`);
              }
            } catch (e: any) {
              provisionErrors.push(`Wi-Fi SSID failed: ${e.message}`);
            }
          }

          if (timezoneEdit !== liveSettings.timezone) {
            try {
              const tzRes = await provisionTimezoneAPI(activeRouter.id, timezoneEdit);
              if (tzRes.success) {
                provisionUpdates.push('Timezone updated on router.');
              } else {
                provisionErrors.push(`Timezone failed: ${tzRes.message}`);
              }
            } catch (e: any) {
              provisionErrors.push(`Timezone failed: ${e.message}`);
            }
          }
        }

        const nextLive = {
          timezone: timezoneEdit,
          wifiName: wifiNameEdit
        };
        setLiveSettings(nextLive);

        let finalMsg = 'Gateway profile updated successfully.';
        if (provisionUpdates.length > 0) {
          finalMsg += '\n' + provisionUpdates.join('\n');
        }
        if (provisionErrors.length > 0) {
          finalMsg += '\nErrors applying to hardware:\n' + provisionErrors.join('\n');
          alertType = 'warning';
        }

        showAlert('Details Saved', finalMsg, alertType);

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
          timezone: timezoneEdit
        };
        setActiveRouter(updatedRouter);
        localStorage.setItem('@router_config', JSON.stringify(updatedRouter));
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

  const handleUploadPortalFiles = async () => {
    if (!activeRouter) {
      showAlert('No Connected Gateway', 'Please connect to a gateway first.', 'warning');
      return;
    }
    if (!activeRouter.id) {
      showAlert('Invalid Router', 'Could not identify active router ID.', 'error');
      return;
    }
    if (!routerOnline) {
      showAlert('Router Offline', 'Cannot upload portal files while the router is offline.', 'warning');
      return;
    }

    showConfirm(
      'Upload Portal Files',
      'Are you sure you want to upload the captive portal files to the router? This will write/overwrite the brand files on the MikroTik disk.',
      async () => {
        setIsUploadingPortalFiles(true);
        try {
          const res = await provisionHotspotFilesAPI(activeRouter.id, {
            wifiName: wifiNameEdit,
            supportName: supportNameEdit,
            supportPhone: supportPhoneEdit
          });
          if (res.success) {
            showAlert('Files Uploaded', 'Captive portal landing files uploaded successfully to the router.', 'success');
          } else {
            showAlert('Upload Failed', res.message || 'Failed to upload portal files.', 'error');
          }
        } catch (e: any) {
          console.error(e);
          showAlert('Upload Error', e.message || 'Failed to upload portal files.', 'error');
        } finally {
          setIsUploadingPortalFiles(false);
        }
      }
    );
  };

  const handleSetupHotspotServer = async () => {
    if (!activeRouter) {
      showAlert('No Connected Gateway', 'Please connect to a gateway first.', 'warning');
      return;
    }
    if (!activeRouter.id) {
      showAlert('Invalid Router', 'Could not identify active router ID.', 'error');
      return;
    }
    if (!routerOnline) {
      showAlert('Router Offline', 'Cannot setup hotspot server while the router is offline.', 'warning');
      return;
    }

    showConfirm(
      'Setup Hotspot Server',
      'Are you sure you want to setup the Hotspot Captive Server on this router? This will configure the local hotspot profile and default settings on the device.',
      async () => {
        setIsProvisioningHotspotServer(true);
        try {
          const res = await provisionHotspotServerAPI(activeRouter.id);
          if (res.success) {
            showAlert('Hotspot Server Setup', 'Hotspot captive server provisioned successfully on the router.', 'success');
          } else {
            showAlert('Setup Failed', res.message || 'Failed to setup hotspot server.', 'error');
          }
        } catch (e: any) {
          console.error(e);
          showAlert('Setup Error', e.message || 'Failed to setup hotspot server.', 'error');
        } finally {
          setIsProvisioningHotspotServer(false);
        }
      }
    );
  };


  const activeOwners = activeRouter?.owners || (activeRouter?.owner ? [activeRouter.owner] : []);
  const normalizedActiveOwners = activeOwners.map((e: string) => e.trim()).filter(Boolean).sort();
  const normalizedCurrentOwners = ownersEdit.map((e: string) => e.trim()).filter(Boolean).sort();
  const ownersChanged = JSON.stringify(normalizedActiveOwners) !== JSON.stringify(normalizedCurrentOwners);

  const liveSSIDBaseline = liveSettings ? liveSettings.wifiName : (activeRouter?.wifiName || '');
  const liveTimezoneBaseline = liveSettings ? liveSettings.timezone : (activeRouter?.timezone || 'Africa/Khartoum');

  const hasChanges =
    activeRouter && (
      deviceNameEdit !== (activeRouter.name || '') ||
      wifiNameEdit !== liveSSIDBaseline ||
      supportNameEdit !== (activeRouter.supportName || '') ||
      supportPhoneEdit !== (activeRouter.supportPhone || '') ||
      routerModelEdit !== (activeRouter.model || 'other') ||
      userEdit !== (activeRouter.user || 'admin') ||
      passEdit !== (activeRouter.pass || '') ||
      timezoneEdit !== liveTimezoneBaseline ||
      ownersChanged
    );

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          System Settings
        </h2>
      </div>

      {isPollingStatus && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '10px',
          backgroundColor: 'var(--secondary)',
          border: '1px solid var(--glass-border)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          color: 'var(--text-muted)',
          fontSize: '13px',
        }}>
          <Server size={16} className="animate-spin" />
          <span>Polling live router configuration...</span>
        </div>
      )}

      {!isPollingStatus && !routerOnline && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '10px',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          color: '#ef4444',
          fontSize: '13px'
        }}>
          <AlertTriangle size={16} />
          <span>Router Offline — live configuration unavailable. Changes will not be synced to hardware.</span>
        </div>
      )}

      {!isPollingStatus && routerOnline && liveSettings && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '10px',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          border: '1px solid rgba(16, 185, 129, 0.2)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          color: '#10b981',
          fontSize: '13px'
        }}>
          <ShieldCheck size={16} />
          <span>Connected to Router — showing live configuration settings.</span>
        </div>
      )}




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

          {/* System Timezone */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '12px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.4px' }}>System Timezone</span>
            <div className="custom-select-container" style={{ position: 'relative' }}>
              <button
                type="button"
                className={`custom-select-trigger ${isTimezoneDropdownOpen ? 'open' : ''}`}
                onClick={() => setIsTimezoneDropdownOpen(!isTimezoneDropdownOpen)}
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
                  {TIMEZONE_LABELS[timezoneEdit] || timezoneEdit}
                </span>
                <ChevronDown
                  size={16}
                  style={{
                    transform: isTimezoneDropdownOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.25s',
                    color: 'var(--text-muted)',
                  }}
                />
              </button>

              {isTimezoneDropdownOpen && (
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
                      background: 'transparent'
                    }}
                    onClick={() => setIsTimezoneDropdownOpen(false)}
                  />
                  <div className="custom-select-options" style={{ top: 'calc(100% + 4px)', borderRadius: '8px', zIndex: 150, width: '100%', boxSizing: 'border-box', maxHeight: '200px', overflowY: 'auto' }}>
                    {TIMEZONE_ORDER.map(tz => {
                      const isSelected = timezoneEdit === tz;
                      return (
                        <button
                          key={tz}
                          type="button"
                          className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                          onClick={() => {
                            setTimezoneEdit(tz);
                            setIsTimezoneDropdownOpen(false);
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
                          {TIMEZONE_LABELS[tz] || tz}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Toggles for Services */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', marginTop: '14px', paddingTop: '14px', borderTop: '1px solid var(--glass-border)' }}>
            {/* Portal Landing Files Upload */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: '8px', backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--glass-border)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)' }}>Portal Landing Files</span>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Upload custom brand landing assets</span>
              </div>
              <button
                type="button"
                onClick={handleUploadPortalFiles}
                disabled={isUploadingPortalFiles}
                style={{
                  padding: '6px 14px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: 'var(--primary, #3b82f6)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: isUploadingPortalFiles ? 'not-allowed' : 'pointer',
                  opacity: isUploadingPortalFiles ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'opacity 0.2s'
                }}
              >
                {isUploadingPortalFiles ? (
                  <>
                    <span className="spinner" style={{
                      display: 'inline-block',
                      width: '12px',
                      height: '12px',
                      border: '2px solid rgba(255,255,255,0.3)',
                      borderRadius: '50%',
                      borderTopColor: '#fff',
                      animation: 'spin 1s linear infinite'
                    }} />
                    Uploading...
                  </>
                ) : 'Upload Files'}
              </button>
            </div>

            {/* Hotspot Server Setup */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: '8px', backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--glass-border)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)' }}>Hotspot Captive Server</span>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Enables hotspot profile & user logins</span>
              </div>
              <button
                type="button"
                onClick={handleSetupHotspotServer}
                disabled={isProvisioningHotspotServer}
                style={{
                  padding: '6px 14px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: 'var(--primary, #3b82f6)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: isProvisioningHotspotServer ? 'not-allowed' : 'pointer',
                  opacity: isProvisioningHotspotServer ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'opacity 0.2s'
                }}
              >
                {isProvisioningHotspotServer ? (
                  <>
                    <span className="spinner" style={{
                      display: 'inline-block',
                      width: '12px',
                      height: '12px',
                      border: '2px solid rgba(255,255,255,0.3)',
                      borderRadius: '50%',
                      borderTopColor: '#fff',
                      animation: 'spin 1s linear infinite'
                    }} />
                    Setting Up...
                  </>
                ) : 'Setup Server'}
              </button>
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
                    disabled={ownersEdit.length <= 1}
                    onClick={() => {
                      const newOwners = ownersEdit.filter((_, idx) => idx !== index);
                      setOwnersEdit(newOwners);
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: ownersEdit.length <= 1 ? 'var(--text-muted)' : '#ef4444',
                      cursor: ownersEdit.length <= 1 ? 'not-allowed' : 'pointer',
                      padding: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '6px',
                      backgroundColor: ownersEdit.length <= 1 ? 'rgba(255, 255, 255, 0.04)' : 'rgba(239, 68, 68, 0.08)',
                      height: '38px',
                      width: '38px',
                      boxSizing: 'border-box',
                      opacity: ownersEdit.length <= 1 ? 0.5 : 1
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
                  setSupportNameEdit(activeRouter?.supportName || '');
                  setSupportPhoneEdit(activeRouter?.supportPhone || '');
                  setRouterModelEdit(activeRouter?.model || 'other');
                  setUserEdit(activeRouter?.user || 'admin');
                  setPassEdit(activeRouter?.pass || '');
                  const activeOwners = activeRouter?.owners || (activeRouter?.owner ? [activeRouter.owner] : []);
                  setOwnersEdit(activeOwners);

                  if (liveSettings) {
                    setWifiNameEdit(liveSettings.wifiName);
                    setTimezoneEdit(liveSettings.timezone);
                  } else {
                    setWifiNameEdit(activeRouter?.wifiName || '');
                    setTimezoneEdit(activeRouter?.timezone || 'Africa/Khartoum');
                  }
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
