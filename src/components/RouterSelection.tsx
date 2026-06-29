"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { RouterConfig } from '@/store';
import { setupWireguardTunnelAPI, updateRouterProfileAPI, deleteRouterProfileAPI, fetchRouterProfilesAPI, formatUptimeAPI, generateCloudScriptAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { auth } from '@/lib/firebase';

import {
  Server, Wifi, ChevronRight, Plus, Trash2, Edit3, Ticket,
  ArrowLeft, Copy, Check, Info, AlertTriangle, ShieldCheck,
  MoreVertical, Users, Activity, Cpu, Clock, Cloud, Loader2, RefreshCw, Settings
} from 'lucide-react';

interface RouterSelectionProps {
  savedRouters: RouterConfig[];
  wsStatuses: any[];
  onConnectRouter: (router: RouterConfig, useVpn: boolean) => Promise<boolean>;
  onUpdateSavedRouters: (updated: RouterConfig[]) => void;
}

type SelectionView = 'list' | 'add' | 'edit';

export default function RouterSelection({
  savedRouters,
  wsStatuses,
  onConnectRouter,
  onUpdateSavedRouters
}: RouterSelectionProps) {
  const nextRouter = useRouter();
  const { showAlert, showConfirm } = useModal();
  const [currentView, setCurrentView] = useState<SelectionView>('list');
  const [editingRouterId, setEditingRouterId] = useState<string | null>(null);

  // Form states
  const [deviceName, setDeviceName] = useState('');
  const [ip, setIp] = useState('192.168.88.1');
  const [wifiName, setWifiName] = useState('');
  const [routerModel, setRouterModel] = useState<'hap-ax2' | 'l009' | 'hap-lite' | 'hap-ac2' | 'hap-ax3' | 'hap-ac3' | 'hap-ax-lite' | 'chr' | 'other'>('hap-ax2');
  const [user, setUser] = useState('admin');
  const [pass, setPass] = useState('');

  // Loading & status states
  const [isLoading, setIsLoading] = useState(false);
  const [zeroTouchStatus, setZeroTouchStatus] = useState('');
  const [showScriptModal, setShowScriptModal] = useState(false);
  const [generatedScript, setGeneratedScript] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [connectingRouterId, setConnectingRouterId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [ownersList, setOwnersList] = useState('');

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const fresh = await fetchRouterProfilesAPI();
      onUpdateSavedRouters(fresh || []);
    } catch (err: any) {
      console.error(err);
      showAlert('Refresh Failed', `Failed to load router profiles: ${err.message}`, 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  const editingRouter = savedRouters.find(r => r.id === editingRouterId);
  const isCloudRouter = editingRouter ? (editingRouter.isCloudManaged || editingRouter.useVpn) : false;
  const showLocalIpField = currentView === 'edit' && !isCloudRouter;

  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveDropdownId(null);
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  const getRouterImage = (router: RouterConfig) => {
    const nameLower = (router.name || '').toLowerCase();
    const modelLower = (router.model || '').toLowerCase();

    if (nameLower.includes('hap ax3') || nameLower.includes('hap-ax3') || nameLower.includes('hap_ax3') || modelLower.includes('hap-ax3') || modelLower.includes('hap ax3') || modelLower.includes('hap_ax3')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ax3.png';
    }
    if (nameLower.includes('hap ac3') || nameLower.includes('hap-ac3') || nameLower.includes('hap_ac3') || modelLower.includes('hap-ac3') || modelLower.includes('hap ac3') || modelLower.includes('hap_ac3')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ac3.png';
    }
    if (nameLower.includes('hap ax lite') || nameLower.includes('hap-ax-lite') || nameLower.includes('hap-ax-lite') || modelLower.includes('hap-ax-lite') || modelLower.includes('hap-ax-lite')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ax-lite.png';
    }
    if (nameLower.includes('hap ax2') || nameLower.includes('hap-ax2') || nameLower.includes('hap_ax2') || modelLower.includes('hap-ax2') || modelLower.includes('hap ax2') || modelLower.includes('hap_ax2')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ax2.png';
    }
    if (nameLower.includes('hap ac2') || nameLower.includes('hap-ac2') || nameLower.includes('hap_ac2') || modelLower.includes('hap-ac2') || modelLower.includes('hap ac2') || modelLower.includes('hap_ac2')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-ac2.png';
    }
    if (nameLower.includes('hap lite') || nameLower.includes('hap-lite') || nameLower.includes('hap_lite') || modelLower.includes('hap-lite') || modelLower.includes('hap lite') || modelLower.includes('hap_lite') || nameLower.includes('lite')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/hap-lite.png';
    }
    if (nameLower.includes('l009') || modelLower.includes('l009')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/l009.png';
    }
    if (nameLower.includes('chr') || modelLower.includes('chr')) {
      return 'https://zekstvj1hdm1c6qt.public.blob.vercel-storage.com/chr.png';
    }
    return null;
  };

  const handleConnect = async (router: RouterConfig, useVpn: boolean = true) => {
    setConnectingRouterId(router.id || null);
    setIsLoading(true);
    const success = await onConnectRouter(router, useVpn);
    setIsLoading(false);
    setConnectingRouterId(null);
    if (!success) {
      showAlert('Connection Failed', 'Failed to connect to router. Check your network or credentials.', 'error');
    }
  };

  const handleGoToSettings = async (router: RouterConfig, e: React.MouseEvent) => {
    e.stopPropagation();
    setConnectingRouterId(router.id || null);
    setIsLoading(true);
    const success = await onConnectRouter(router, router.useVpn !== false);
    setIsLoading(false);
    setConnectingRouterId(null);
    if (success) {
      nextRouter.push('/settings');
    } else {
      showAlert('Connection Failed', 'Failed to connect to router. Check your network or credentials.', 'error');
    }
  };

  const handleOpenAdd = () => {
    setEditingRouterId(null);
    setDeviceName('');
    setIp('192.168.88.1');
    setWifiName('');
    setRouterModel('hap-ax2');
    setUser('admin');
    setPass('');
    setOwnersList(auth.currentUser?.email || '');
    setCurrentView('add');
  };

  const handleOpenEdit = (router: RouterConfig, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent trigger connecting flow
    setEditingRouterId(router.id || null);
    setDeviceName(router.name || '');
    setIp(router.ip || '192.168.88.1');
    setWifiName(router.wifiName || '');
    setRouterModel((router.model as any) || 'other');
    setUser(router.user || 'admin');
    setPass(router.pass || '');
    setOwnersList(router.owners ? router.owners.join(', ') : (router.owner || ''));
    setCurrentView('edit');
  };

  const handleDeleteRouter = async (routerId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    showConfirm(
      'Delete Router',
      'Are you sure you want to delete this router configuration from the cloud?',
      async () => {
        try {
          setIsLoading(true);
          await deleteRouterProfileAPI(routerId);
          const fresh = await fetchRouterProfilesAPI();
          onUpdateSavedRouters(fresh || []);
          showAlert('Deleted', 'Router deleted successfully.', 'success');
        } catch (err: any) {
          console.error(err);
          showAlert('Delete Failed', `Failed to delete router: ${err.message}`, 'error');
        } finally {
          setIsLoading(false);
        }
      }
    );
  };

  // Update Cloud Profile
  const handleUpdateRouter = async () => {
    if (!editingRouterId) return;
    if (!deviceName && !wifiName) {
      showAlert('Input Required', 'Please enter a Device Label or Wi-Fi SSID.', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      await updateRouterProfileAPI(editingRouterId, {
        name: deviceName,
        wifiName: wifiName,
        user: user,
        pass: pass,
        model: routerModel,
        owners: ownersList.split(',').map(e => e.trim()).filter(Boolean),
      });
      const fresh = await fetchRouterProfilesAPI();
      onUpdateSavedRouters(fresh || []);
      showAlert('Saved', 'Router changes saved successfully.', 'success');
      setCurrentView('list');
    } catch (err: any) {
      console.error(err);
      showAlert('Save Failed', `Failed to save changes: ${err.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };


  // Auto-Provision via REST
  const handleAutoProvisionVPN = async () => {
    if (!ip || !user) {
      showAlert('Credentials Required', 'Please fill out the Local IP and Administrator credentials.', 'warning');
      return;
    }

    setIsLoading(true);
    setZeroTouchStatus('Step 1/2: Submitting router configuration to VPS...');
    try {
      const routerId = editingRouterId || `cloud_${Date.now()}`;
      const ownersArray = ownersList
        .split(',')
        .map(e => e.trim())
        .filter(Boolean);

      const routerData = {
        id: routerId,
        name: deviceName || 'New Router',
        host: ip.trim(),
        user: user,
        password: pass,
        model: routerModel,
        wifiName: wifiName,
        owners: ownersArray,
      };

      setZeroTouchStatus('Step 2/2: Registering and configuring WireGuard on router...');
      await setupWireguardTunnelAPI(routerId, routerData);

      const fresh = await fetchRouterProfilesAPI();
      onUpdateSavedRouters(fresh || []);

      showAlert('VPN Configured', 'Auto-VPN setup completed successfully! Router is now cloud-linked.', 'success');
      setCurrentView('list');
    } catch (e: any) {
      console.error(e);
      showAlert('Provisioning Failed', `Auto-provisioning failed: ${e.message || 'REST connection timed out'}.\n\nFallback: Try using the "Generate Terminal Script" method.`, 'error');
    } finally {
      setIsLoading(false);
      setZeroTouchStatus('');
    }
  };

  // Show Terminal Script Modal
  const handleGenerateScriptModal = async () => {
    setIsLoading(true);
    try {
      const routerId = editingRouterId || `cloud_${Date.now()}`;
      const ownersArray = ownersList
        .split(',')
        .map(e => e.trim())
        .filter(Boolean);

      const data = await generateCloudScriptAPI({
        id: routerId,
        name: deviceName || 'New Router',
        model: routerModel,
        wifiName: wifiName,
        user: user,
        pass: pass,
        owners: ownersArray,
      });
      if (data) {
        setGeneratedScript(data.script);
        setShowScriptModal(true);
        const fresh = await fetchRouterProfilesAPI();
        onUpdateSavedRouters(fresh || []);
      }
    } catch (e: any) {
      showAlert('Script Error', `Failed to generate terminal script: ${e.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const copyScript = () => {
    navigator.clipboard.writeText(generatedScript);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
      setShowScriptModal(false);
      setCurrentView('list');
    }, 1200);
  };

  return (
    <div className="app-container" style={{ padding: '24px 20px', maxWidth: '1000px', margin: '0 auto', width: '100%' }}>
      {/* List View */}
      {currentView === 'list' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <div>
              <h2 className="page-title">Dashboard</h2>
              <p className="page-subtitle">Select a Gateway to Connect</p>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                onClick={handleRefresh}
                disabled={isRefreshing || isLoading}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'var(--secondary)',
                  border: '1px solid var(--glass-border)',
                  color: 'var(--foreground)',
                  borderRadius: '8px',
                  width: '36px',
                  height: '36px',
                  cursor: 'pointer',
                  boxSizing: 'border-box',
                  transition: 'background-color 0.2s',
                }}
                title="Refresh Gateways"
              >
                <RefreshCw size={16} className={isRefreshing ? "spinner" : ""} />
              </button>

              <button
                onClick={() => nextRouter.push('/register-router')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: 'var(--primary)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  transition: 'opacity 0.2s',
                  height: '36px',
                  boxSizing: 'border-box'
                }}
                onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
              >
                <Plus size={16} />
                <span>Add Router</span>
              </button>
            </div>
          </div>

          {isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', gap: '15px' }}>
              <div className="spinner" style={{ width: '32px', height: '32px', borderRadius: '50%', border: '3px solid var(--primary)', borderTopColor: 'transparent' }}></div>
              <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>{zeroTouchStatus || 'Loading gateways...'}</p>
            </div>
          ) : (
            <div className="router-grid">
              {savedRouters.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)', border: '1px dashed var(--glass-border)', borderRadius: '16px', gridColumn: '1 / -1' }}>
                  <Server size={16} style={{ marginBottom: '12px', opacity: 0.5 }} />
                  <p style={{ fontSize: '15px', fontWeight: '600', margin: '0 0 4px' }}>No routers added yet</p>
                  <p style={{ fontSize: '12px', margin: 0 }}>Click the "Add Router" button to get started.</p>
                </div>
              ) : (
                savedRouters.map(router => {
                  const wsStatus = wsStatuses.find(s => s.id === router.id);
                  const isOnline = wsStatus?.status === 'online';
                  const isConnectingThis = connectingRouterId === router.id;
                  const routerImg = getRouterImage(router);

                  return (
                    <div
                      key={router.id}
                      style={{
                        backgroundColor: 'var(--card-bg)',
                        borderRadius: '12px',
                        border: '1.2px solid var(--glass-border)',
                        padding: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        position: 'relative',
                        zIndex: activeDropdownId === router.id ? 10 : 1
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 2 }}>
                        <div style={{ display: 'flex', alignItems: 'center', flex: 1, gap: '12px' }}>
                          {routerImg ? (
                            <img
                              src={routerImg}
                              style={{ width: '44px', height: '44px', objectFit: 'contain' }}
                              alt="Router"
                            />
                          ) : (
                            <div style={{ width: '44px', height: '44px', borderRadius: '12px', backgroundColor: 'var(--input-bg)', display: 'flex', justifyContent: 'center', alignItems: 'center', border: '1.5px solid var(--glass-border)' }}>
                              <Cpu size={22} color="var(--text-muted)" />
                            </div>
                          )}

                          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <h3 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--foreground)', margin: 0, letterSpacing: '-0.3px', lineHeight: 1.2 }}>
                              {router.name || 'MikroTik Router'}
                            </h3>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {wsStatus ? (
                                <div style={{
                                  padding: '2px 6px',
                                  borderRadius: '6px',
                                  backgroundColor: isOnline ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                  border: '1px solid ' + (isOnline ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)'),
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  color: isOnline ? '#22c55e' : '#ef4444',
                                  fontSize: '9px',
                                  fontWeight: '700',
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.3px'
                                }}>
                                  <div style={{
                                    width: '6px',
                                    height: '6px',
                                    borderRadius: '50%',
                                    backgroundColor: isOnline ? '#22c55e' : '#ef4444',
                                    boxShadow: isOnline ? '0 0 4px #22c55e' : 'none',
                                    animation: isOnline ? 'pulse 2s ease-in-out infinite' : 'none'
                                  }} />
                                  <span>{isOnline ? 'Online' : 'Offline'}</span>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <Loader2 size={10} color="var(--text-muted)" style={{ animation: 'spin 1s linear infinite' }} />
                                  <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: '500' }}>Checking...</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {router.isCloudManaged ? (
                            <button
                              disabled={isConnectingThis || isLoading}
                              onClick={(e) => { e.stopPropagation(); handleConnect(router, true); }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                backgroundColor: 'var(--primary)',
                                padding: '6px 12px',
                                borderRadius: '8px',
                                gap: '4px',
                                opacity: (isConnectingThis || isLoading) ? 0.6 : 1,
                                color: '#fff',
                                fontSize: '11px',
                                fontWeight: '700',
                                cursor: 'pointer',
                                border: 'none'
                              }}
                            >
                              {isConnectingThis ? (
                                <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                              ) : (
                                <Cloud size={12} />
                              )}
                              <span>Connect</span>
                            </button>
                          ) : (
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button
                                disabled={isConnectingThis || isLoading}
                                onClick={(e) => { e.stopPropagation(); handleConnect(router, false); }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  backgroundColor: 'var(--secondary)',
                                  padding: '6px 8px',
                                  borderRadius: '8px',
                                  gap: '4px',
                                  border: '1px solid var(--glass-border)',
                                  color: 'var(--foreground)',
                                  fontSize: '10px',
                                  fontWeight: '600',
                                  cursor: 'pointer'
                                }}
                              >
                                <Wifi size={12} />
                                <span>Local</span>
                              </button>
                              <button
                                disabled={isConnectingThis || isLoading}
                                onClick={(e) => { e.stopPropagation(); handleConnect(router, true); }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  backgroundColor: 'var(--primary)',
                                  padding: '6px 8px',
                                  borderRadius: '8px',
                                  gap: '4px',
                                  color: '#fff',
                                  fontSize: '10px',
                                  fontWeight: '600',
                                  cursor: 'pointer',
                                  border: 'none'
                                }}
                              >
                                <ShieldCheck size={12} />
                                <span>VPN</span>
                              </button>
                            </div>
                          )}

                          <div style={{ position: 'relative' }}>
                            <button
                              onClick={(e) => { e.stopPropagation(); setActiveDropdownId(activeDropdownId === router.id ? null : (router.id || null)); }}
                              style={{ padding: '4px', cursor: 'pointer', background: 'none', border: 'none', display: 'flex', alignItems: 'center' }}
                            >
                              <MoreVertical size={18} color="var(--text-muted)" />
                            </button>

                            {activeDropdownId === router.id && (
                              <div style={{
                                position: 'absolute',
                                top: '28px',
                                right: 0,
                                backgroundColor: 'var(--card-bg)',
                                borderRadius: '8px',
                                border: '1px solid var(--glass-border)',
                                width: '120px',
                                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                                zIndex: 100,
                                display: 'flex',
                                flexDirection: 'column'
                              }}>
                                <button
                                  onClick={(e) => { setActiveDropdownId(null); handleGoToSettings(router, e); }}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '12px',
                                    borderBottom: '1px solid var(--glass-border)',
                                    color: 'var(--foreground)',
                                    fontSize: '13px',
                                    fontWeight: 500,
                                    cursor: 'pointer',
                                    background: 'none',
                                    borderLeft: 'none',
                                    borderRight: 'none',
                                    borderTop: 'none',
                                    textAlign: 'left',
                                    width: '100%'
                                  }}
                                >
                                  <Settings size={14} color="var(--foreground)" />
                                  <span>Settings</span>
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); setActiveDropdownId(null); handleDeleteRouter(router.id!, e); }}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '12px',
                                    color: '#ef4444',
                                    fontSize: '13px',
                                    fontWeight: 500,
                                    cursor: 'pointer',
                                    background: 'none',
                                    border: 'none',
                                    textAlign: 'left',
                                    width: '100%'
                                  }}
                                >
                                  <Trash2 size={14} color="#ef4444" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Telemetry Stats Grid (only when online) - Clean and Minimal */}
                      {isOnline && wsStatus && (
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(4, 1fr)',
                          gap: '6px',
                          paddingTop: '10px',
                          borderTop: '1px solid var(--glass-border)',
                          marginTop: '4px'
                        }}>
                          {/* Active Users */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                            fontSize: '9.5px',
                            color: 'var(--text-muted)'
                          }}>
                            <Users size={12} color="var(--primary)" />
                            <span>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>{wsStatus.activeUsers || 0}</strong> online
                            </span>
                          </div>

                          {/* CPU Load */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                            fontSize: '9.5px',
                            color: 'var(--text-muted)'
                          }}>
                            <Activity size={12} color="var(--primary)" />
                            <span>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>{wsStatus.cpuLoad !== undefined ? `${wsStatus.cpuLoad}%` : 'N/A'}</strong> CPU
                            </span>
                          </div>

                          {/* RAM Usage */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                            fontSize: '9.5px',
                            color: 'var(--text-muted)',
                            minWidth: 0
                          }}>
                            <Cpu size={12} color="var(--primary)" />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <strong style={{ color: 'var(--foreground)', fontWeight: '700' }}>
                                {wsStatus.totalMemory && wsStatus.freeMemory ? (
                                  `${Math.round((wsStatus.totalMemory - wsStatus.freeMemory) / (1024 * 1024))}M`
                                ) : (
                                  'N/A'
                                )}
                              </strong>
                            </span>
                          </div>

                          {/* Uptime */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                            fontSize: '9.5px',
                            color: 'var(--text-muted)',
                            minWidth: 0
                          }}>
                            <Clock size={12} color="var(--primary)" />
                            <span style={{ fontFamily: 'monospace', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: '600', color: 'var(--foreground)' }}>
                              {formatUptimeAPI(wsStatus.uptime)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}

            </div>
          )}
        </>
      )}

      {/* Form View (Add/Edit) */}
      {(currentView === 'add' || currentView === 'edit') && (
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
            <button
              style={{ color: 'var(--text-muted)' }}
              onClick={() => setCurrentView('list')}
            >
              <ArrowLeft size={20} />
            </button>
            <h2 style={{ fontSize: '20px', fontWeight: '700', margin: 0 }}>
              {currentView === 'add' ? 'Register New Router' : 'Edit Router Configuration'}
            </h2>
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <label className="label">Device Label / Profile Name</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. Living Room AP"
                value={deviceName}
                onChange={e => setDeviceName(e.target.value)}
                disabled={currentView === 'edit'}
                style={{
                  opacity: currentView === 'edit' ? 0.6 : 1,
                  cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                }}
              />
            </div>

            {showLocalIpField ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="label">Local IP / Gateway</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g. 192.168.88.1"
                    value={ip}
                    onChange={e => setIp(e.target.value)}
                    disabled={currentView === 'edit'}
                    style={{
                      opacity: currentView === 'edit' ? 0.6 : 1,
                      cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                    }}
                  />
                </div>
                <div>
                  <label className="label">SSID (Wi-Fi Name)</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g. Mikrotik WIFI"
                    value={wifiName}
                    onChange={e => setWifiName(e.target.value)}
                    disabled={currentView === 'edit'}
                    style={{
                      opacity: currentView === 'edit' ? 0.6 : 1,
                      cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                    }}
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="label">SSID (Wi-Fi Name)</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Mikrotik WIFI"
                  value={wifiName}
                  onChange={e => setWifiName(e.target.value)}
                  disabled={currentView === 'edit'}
                  style={{
                    opacity: currentView === 'edit' ? 0.6 : 1,
                    cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                  }}
                />
              </div>
            )}

            <div>
              <label className="label">Hardware Model</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: '8px' }}>
                {(['hap-ax2', 'hap-ax3', 'l009', 'hap-lite', 'hap-ac2', 'hap-ac3', 'hap-ax-lite', 'chr', 'other'] as const).map(model => (
                  <button
                    key={model}
                    type="button"
                    style={{
                      padding: '10px 5px',
                      borderRadius: '8px',
                      border: '1px solid var(--glass-border)',
                      backgroundColor: routerModel === model ? 'var(--primary)' : 'var(--secondary)',
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: '600',
                      textAlign: 'center',
                      cursor: currentView === 'edit' ? 'not-allowed' : 'pointer',
                      opacity: currentView === 'edit' && routerModel !== model ? 0.5 : 1
                    }}
                    onClick={() => {
                      if (currentView !== 'edit') {
                        setRouterModel(model);
                      }
                    }}
                    disabled={currentView === 'edit'}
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
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="label">Admin Username</label>
                <input
                  type="text"
                  className="input-field"
                  value={user}
                  onChange={e => setUser(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Admin Password</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Leave empty if none"
                  value={pass}
                  onChange={e => setPass(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Authorized Owners (comma-separated emails)</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. owner1@example.com, owner2@example.com"
                value={ownersList}
                onChange={e => setOwnersList(e.target.value)}
                disabled={currentView === 'edit'}
                style={{
                  width: '100%',
                  opacity: currentView === 'edit' ? 0.6 : 1,
                  cursor: currentView === 'edit' ? 'not-allowed' : 'text'
                }}
              />
            </div>

            {/* Quick Actions Panel */}
            <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '15px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {currentView === 'edit' ? (
                <button
                  className="btn-primary"
                  style={{ width: '100%', gap: '8px' }}
                  disabled={isLoading}
                  onClick={handleUpdateRouter}
                >
                  {isLoading ? 'Saving Changes...' : 'Save Changes'}
                </button>
              ) : (
                <button
                  className="btn-primary"
                  style={{ width: '100%' }}
                  onClick={handleGenerateScriptModal}
                >
                  Generate RouterOS Script (Terminal CLI)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Script Copy Modal */}
      {showScriptModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.85)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '20px',
          zIndex: 9999,
          backdropFilter: 'blur(5px)',
        }}>
          <div className="glass-card" style={{
            width: '100%',
            maxWidth: '650px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            gap: '15px',
            backgroundColor: '#16161a',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={20} /> RouterOS Setup Script
              </h3>
              <button
                style={{ color: 'var(--text-muted)', fontSize: '20px', fontWeight: '700' }}
                onClick={() => setShowScriptModal(false)}
              >
                &times;
              </button>
            </div>

            <div style={{ backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', padding: '10px 12px', borderRadius: '8px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '12px', color: '#ef4444', lineHeight: 1.4 }}>
                <strong>Important:</strong> Copy the script, open WinBox Terminal or SSH into your MikroTik router, and paste it. This will configure the WireGuard tunnel and management ports automatically.
              </div>
            </div>

            <div style={{ position: 'relative', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <textarea
                readOnly
                value={generatedScript}
                style={{
                  width: '100%',
                  flex: 1,
                  fontFamily: 'Courier New, monospace',
                  fontSize: '11px',
                  backgroundColor: '#0c0c0e',
                  border: '1px solid var(--glass-border)',
                  color: '#22c55e',
                  padding: '12px',
                  borderRadius: '8px',
                  resize: 'none',
                  outline: 'none',
                  whiteSpace: 'pre',
                  overflowY: 'auto',
                }}
              />
              <button
                style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  backgroundColor: copied ? 'var(--accent)' : 'var(--primary)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
                }}
                onClick={copyScript}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                className="btn-primary"
                style={{ padding: '8px 20px', borderRadius: '8px', backgroundColor: 'var(--secondary)', color: 'var(--foreground)' }}
                onClick={() => setShowScriptModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
