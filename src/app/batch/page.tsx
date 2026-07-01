"use client";

import React, { useState, useEffect } from 'react';
import { fetchVoucherBatchesAPI, deleteVouchersAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Search, Calendar, ArrowLeft, Trash2, Printer, Ticket, ChevronRight, Info, X, Smartphone, Tablet, Laptop, Wifi, Clock, Tag, Layers, Database } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import useSWR from 'swr';

const chunkArray = <T,>(arr: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
};

const getRemainingTimeStr = (remainingSeconds: number | null | undefined) => {
  if (remainingSeconds === undefined || remainingSeconds === null) return '';
  if (remainingSeconds <= 0) return 'Expired';
  
  const totalMinutes = Math.floor(remainingSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = Math.floor(totalHours / 24);
  
  const remainingHours = totalHours % 24;
  const remainingMinutes = totalMinutes % 60;
  
  if (totalDays > 0) {
    return `${totalDays}d ${remainingHours}h remain`;
  }
  if (totalHours > 0) {
    return `${totalHours}h ${remainingMinutes}m remain`;
  }
  return `${totalMinutes}m remain`;
};

export default function BatchPage() {
  const { showAlert, showConfirm } = useModal();
  const [selectedBatch, setSelectedBatch] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [wifiName, setWifiName] = useState('واي فاي');
  const [groupBy, setGroupBy] = useState<'comment' | 'profile'>('comment');
  const [routerId, setRouterId] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'expired'>('active');
  const [selectedVoucherInfo, setSelectedVoucherInfo] = useState<any | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || 'default');
      const activeConf = localStorage.getItem('@router_config');
      if (activeConf) {
        try {
          const parsed = JSON.parse(activeConf);
          if (parsed && parsed.wifiName) {
            setWifiName(parsed.wifiName);
          } else {
            setWifiName('واي فاي');
          }
        } catch (e) {}
      }
    }
  }, []);

  const { data: batchesData, error, mutate, isValidating } = useSWR(
    routerId ? ['batches', routerId] : null,
    async () => {
      const data = await fetchVoucherBatchesAPI();
      return Array.isArray(data) ? data : [];
    },
    {
      revalidateOnFocus: true,
      revalidateIfStale: true,
      dedupingInterval: 15000
    }
  );

  const batches = batchesData || [];
  const isLoading = !batchesData && !error;

  const parseBatchDate = (comment: string | null | undefined): Date | null => {
    if (!comment) return null;
    const clean = comment.split(' | ')[0].trim();
    
    // Match date formats like YYYY-MM-DD HH:mm or YYYY/MM/DD HH:mm or ISO format
    const dateRegex = /^(\d{4})[-/](\d{2})[-/](\d{2})(?:\s+(\d{2}):(\d{2}))?/;
    const match = clean.match(dateRegex);
    if (!match) {
      if (/\d{4}/.test(clean)) {
        const ts = Date.parse(clean);
        if (!isNaN(ts)) {
          return new Date(ts);
        }
      }
      return null;
    }
    
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1; // JS months are 0-11
    const day = parseInt(match[3], 10);
    const hour = match[4] ? parseInt(match[4], 10) : 0;
    const minute = match[5] ? parseInt(match[5], 10) : 0;
    
    const date = new Date(year, month, day, hour, minute);
    if (isNaN(date.getTime())) {
      return null;
    }
    return date;
  };

  const formatBatchTime = (comment: string | null | undefined): string => {
    if (!comment) return 'Legacy Vouchers';
    if (comment.startsWith('profile:')) {
      return comment.replace('profile:', '');
    }
    const dateObj = parseBatchDate(comment);
    if (!dateObj) {
      return comment.split(' | ')[0];
    }

    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  };

  const getBatchElapsed = (comment: string | null | undefined): string | null => {
    const dateObj = parseBatchDate(comment);
    if (!dateObj) return null;

    const now = new Date();
    const diffMs = now.getTime() - dateObj.getTime();
    
    if (diffMs < 0) {
      return 'created just now';
    }

    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) {
      return `created ${diffDays} day${diffDays !== 1 ? 's' : ''} ago`;
    } else if (diffHours > 0) {
      return `created ${diffHours} hour${diffHours !== 1 ? 's' : ''} ago`;
    } else {
      return `created ${Math.max(1, diffMins)} min${diffMins !== 1 ? 's' : ''} ago`;
    }
  };

  const formatReadableDate = (dateStr: string | null | undefined): string => {
    if (!dateStr) return '';
    const str = dateStr.trim();
    
    const parts = str.split(/\s+/);
    let datePart = '';
    let timePart = '';
    
    if (parts.length === 1) {
      if (parts[0].includes(':')) {
        timePart = parts[0];
      } else {
        datePart = parts[0];
      }
    } else {
      datePart = parts[0];
      timePart = parts[1];
    }
    
    let formattedDate = '';
    if (datePart) {
      if (datePart.includes('/')) {
        const dParts = datePart.split('/');
        if (dParts.length === 3) {
          const monthAbbrev = dParts[0];
          const dayStr = dParts[1];
          const month = monthAbbrev.charAt(0).toUpperCase() + monthAbbrev.slice(1).toLowerCase();
          const day = parseInt(dayStr, 10);
          formattedDate = `${month} ${day}`;
        } else {
          formattedDate = datePart;
        }
      } else if (datePart.includes('-')) {
        const dParts = datePart.split('-');
        if (dParts.length === 3) {
          const monthNum = parseInt(dParts[1], 10);
          const day = parseInt(dParts[2], 10);
          const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          const month = months[monthNum - 1] || dParts[1];
          formattedDate = `${month} ${day}`;
        } else {
          formattedDate = datePart;
        }
      } else {
        formattedDate = datePart;
      }
    }
    
    let formattedTime = '';
    if (timePart && timePart.includes(':')) {
      const tParts = timePart.split(':');
      if (tParts.length >= 2) {
        let hh = parseInt(tParts[0], 10);
        const mm = tParts[1];
        const ampm = hh >= 12 ? 'PM' : 'AM';
        hh = hh % 12;
        hh = hh ? hh : 12;
        formattedTime = `${hh}:${mm} ${ampm}`;
      }
    }
    
    if (formattedDate && formattedTime) {
      return `${formattedDate}, ${formattedTime}`;
    }
    return formattedDate || formattedTime || str;
  };

  const parseVoucherDate = (dateStr: string | null | undefined): Date | null => {
    if (!dateStr) return null;
    const clean = dateStr.trim();
    
    // First try standard Date parsing
    const ts = Date.parse(clean.replace(/\//g, '-'));
    if (!isNaN(ts)) {
      return new Date(ts);
    }

    const months: Record<string, number> = {
      jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
      jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
    };

    const parts = clean.toLowerCase().split(/[-/\s:]+/);
    if (parts.length >= 3) {
      let monthIdx = -1;
      let day = 1;
      let year = 2026;
      
      const p0 = parts[0];
      const p1 = parts[1];
      const p2 = parts[2];
      
      if (months[p0.substring(0, 3)] !== undefined) {
        monthIdx = months[p0.substring(0, 3)];
        day = parseInt(p1, 10);
        year = parseInt(p2, 10);
      } else if (months[p1.substring(0, 3)] !== undefined) {
        monthIdx = months[p1.substring(0, 3)];
        day = parseInt(p0, 10);
        year = parseInt(p2, 10);
      }
      
      if (monthIdx !== -1) {
        const hh = parseInt(parts[3], 10) || 0;
        const mm = parseInt(parts[4], 10) || 0;
        const ss = parseInt(parts[5], 10) || 0;
        if (year < 100) year += 2000;
        return new Date(year, monthIdx, day, hh, mm, ss);
      }
    }
    return null;
  };

  const handleDeleteGroup = async (prof: string, userNames: string[]) => {
    showConfirm(
      'Delete Vouchers',
      `Are you sure you want to delete all ${userNames.length} vouchers in profile ${prof}?`,
      async () => {
        setIsDeleting(true);
        try {
          await deleteVouchersAPI(userNames);
          setSelectedBatch(null);
          mutate();
          showAlert('Deleted', 'Vouchers deleted successfully.', 'success');
        } catch(e) { 
          showAlert('Delete Failed', 'Failed to delete group', 'error'); 
        } finally { 
          setIsDeleting(false); 
        }
      }
    );
  };

  const handlePrintGroup = () => {
    if (!selectedBatch) return;
    const originalTitle = document.title;
    const count = selectedBatch.unusedCount || 0;
    const label = selectedBatch.profile || '';
    document.title = `${wifiName} - ${label} - ${count} Vouchers`;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 500);
  };

  const getDeviceIcon = (deviceName: string, comment: string, isBypassed?: boolean) => {
    const name = (deviceName || '').toLowerCase();
    const comm = (comment || '').toLowerCase();
    const isAPName = comm.startsWith('ap:') || 
                     comm.includes('ap bypassed') ||
                     comm.includes('tp-link ap') ||
                     comm.includes('ruijie ap') ||
                     comm.includes('grandstream ap') ||
                     name.includes('eap225') || 
                     name.includes('eap-225') || 
                     name.includes('eap610') || 
                     name.includes('eap-610') || 
                     name.includes('cpe510') || 
                     name.includes('cpe-510') || 
                     name.includes('cpe710') || 
                     name.includes('cpe-710') || 
                     name.includes('ruijie') ||
                     name.includes('grandstream') ||
                     name.includes('tp-link ap') ||
                     name.includes('unifi') ||
                     name.includes('ubiquiti');
    if (isBypassed && isAPName) {
      return <Wifi size={16} color="var(--primary)" style={{ opacity: 0.9 }} />;
    }
    if (name.includes('phone') || name.includes('iphone') || name.includes('android') || name.includes('galaxy') || name.includes('redmi') || name.includes('pixel') || name.includes('huawei') || name.includes('oppo') || name.includes('vivo') || name.includes('xiaomi')) {
      return <Smartphone size={16} color="var(--foreground)" style={{ opacity: 0.8 }} />;
    }
    if (name.includes('pad') || name.includes('ipad') || name.includes('tablet') || name.includes('tab')) {
      return <Tablet size={16} color="var(--foreground)" style={{ opacity: 0.8 }} />;
    }
    return <Laptop size={16} color="var(--foreground)" style={{ opacity: 0.8 }} />;
  };

  const getVoucherName = (u: any): string => {
    if (typeof u === 'string') return u;
    return u?.name || '';
  };

  const [copiedVoucher, setCopiedVoucher] = useState<string | null>(null);

  const handleCopy = (uName: string) => {
    navigator.clipboard.writeText(uName);
    setCopiedVoucher(uName);
    setTimeout(() => setCopiedVoucher(null), 2000);
  };

  const formatBytes = (b: any) => {
    const bytes = parseInt(b);
    if (isNaN(bytes) || bytes <= 0) return '0 MB';
    return `${Math.floor(bytes / (1024 * 1024))} MB`;
  };

  const getGroupedItems = () => {
    if (groupBy === 'comment') {
      return batches;
    }
    const profileMap: { [key: string]: any } = {};
    for (const b of batches) {
      const p = b.profile || 'unknown';
      if (!profileMap[p]) {
        profileMap[p] = {
          profile: p,
          comment: `profile:${p}`,
          printLabel: p,
          originalCount: 0,
          unusedCount: 0,
          activeCount: 0,
          expiredCount: 0,
          unusedVouchers: [],
          activeVouchers: [],
          expiredVouchers: [],
          isProfileGroup: true
        };
      }
      profileMap[p].originalCount += (b.originalCount || 0);
      profileMap[p].unusedCount += (b.unusedCount || 0);
      profileMap[p].activeCount += (b.activeCount || 0);
      profileMap[p].expiredCount += (b.expiredCount || 0);
      profileMap[p].unusedVouchers = [...profileMap[p].unusedVouchers, ...(b.unusedVouchers || [])];
      profileMap[p].activeVouchers = [...profileMap[p].activeVouchers, ...(b.activeVouchers || [])];
      profileMap[p].expiredVouchers = [...profileMap[p].expiredVouchers, ...(b.expiredVouchers || [])];
    }
    return Object.values(profileMap);
  };

  if (selectedBatch) {
    const filteredUnused = selectedBatch.unusedVouchers.filter((u: any) => getVoucherName(u).toLowerCase().includes(searchQuery.toLowerCase()));
    const filteredInUse = selectedBatch.activeVouchers.filter((u: any) => getVoucherName(u).toLowerCase().includes(searchQuery.toLowerCase()));
    const filteredExpired = (selectedBatch.expiredVouchers || []).filter((u: any) => getVoucherName(u).toLowerCase().includes(searchQuery.toLowerCase()));
    const allUsers = [
      ...selectedBatch.unusedVouchers.map((u: any) => getVoucherName(u)), 
      ...selectedBatch.activeVouchers.map((u: any) => getVoucherName(u)),
      ...(selectedBatch.expiredVouchers || []).map((u: any) => getVoucherName(u))
    ];

    const displayedInUse = filteredInUse
      .filter((u: any) => {
        if (filterStatus === 'expired') return false;
        return true;
      })
      .sort((a: any, b: any) => {
        if (a.isOnline && !b.isOnline) return -1;
        if (!a.isOnline && b.isOnline) return 1;
        return 0;
      });

    const onlineCount = displayedInUse.filter((u: any) => u.isOnline).length;
    const offlineCount = displayedInUse.filter((u: any) => !u.isOnline).length;

    const displayedUnused = filteredUnused.filter((u: any) => {
      if (filterStatus === 'all') return true;
      return false;
    });

    const displayedExpired = filteredExpired.filter((u: any) => {
      if (filterStatus === 'all' || filterStatus === 'expired') return true;
      return false;
    });

    return (
      <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
        {isLoading && <LoadingSpinner overlay message="Loading batch details..." />}
        
        <div className="no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <button onClick={() => { setSelectedBatch(null); setSearchQuery(''); setFilterStatus('active'); }} style={{ padding: '6px' }}>
              <ArrowLeft size={20} color="var(--primary)" />
            </button>
            <div style={{ flex: 1 }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '600', color: 'var(--foreground)' }}>
                {selectedBatch.isProfileGroup ? 'Profile Details' : 'Batch Details'}
              </h2>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{selectedBatch.profile}</span>
            </div>
            <button onClick={() => mutate()} disabled={isLoading || isValidating} style={{ padding: '6px' }}>
              {(isLoading || isValidating) ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
            </button>
          </div>

          <div className="glass-card" style={{ padding: '14px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
              <div>
                <span style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '600' }}>
                  {selectedBatch.isProfileGroup ? 'Voucher Profile' : 'Batch Generated Time'}
                </span>
                <div style={{ display: 'flex', gap: '6px', marginTop: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ padding: '4px 8px', borderRadius: '8px', backgroundColor: 'rgba(var(--primary-rgb), 0.1)', color: 'var(--primary)', fontSize: '11px', fontWeight: '700' }}>
                    {selectedBatch.isProfileGroup ? selectedBatch.profile : formatBatchTime(selectedBatch.comment)}
                  </span>
                  {!selectedBatch.isProfileGroup && getBatchElapsed(selectedBatch.comment) && (
                    <span style={{ 
                      padding: '4px 0', 
                      color: 'var(--text-muted)', 
                      fontSize: '11px', 
                      fontWeight: '500',
                      whiteSpace: 'nowrap'
                    }}>
                      {getBatchElapsed(selectedBatch.comment)}
                    </span>
                  )}
                </div>
              </div>
              {!selectedBatch.isProfileGroup && (
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '600', display: 'block' }}>Profile</span>
                  <span style={{ 
                    marginTop: '6px',
                    display: 'inline-block',
                    padding: '4px 8px', 
                    borderRadius: '8px', 
                    backgroundColor: 'rgba(var(--primary-rgb), 0.1)', 
                    color: 'var(--primary)', 
                    fontSize: '11px', 
                    fontWeight: '700' 
                  }}>
                    {selectedBatch.profile}
                  </span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn-primary" style={{ flex: 1, gap: '6px' }} onClick={handlePrintGroup}>
                <Printer size={15} /> Print Unused ({selectedBatch.unusedCount})
              </button>
              <button onClick={() => {
                const groupLabel = selectedBatch.isProfileGroup ? selectedBatch.profile : `${selectedBatch.profile} (${selectedBatch.comment})`;
                handleDeleteGroup(groupLabel, allUsers);
              }} style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} disabled={isDeleting}>
                <Trash2 size={16} color="#ef4444" />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
            <div style={{ flex: 1, backgroundColor: 'var(--secondary)', padding: '10px', borderRadius: '12px', border: '1px solid var(--glass-border)', textAlign: 'center' }}>
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '600' }}>TOTAL</span>
              <div style={{ fontSize: '16px', fontWeight: '700', color: 'var(--foreground)', marginTop: '2px' }}>{selectedBatch.originalCount}</div>
            </div>
            <div style={{ flex: 1, backgroundColor: 'rgba(34, 197, 94, 0.05)', padding: '10px', borderRadius: '12px', border: '1px solid rgba(34, 197, 94, 0.15)', textAlign: 'center' }}>
              <span style={{ fontSize: '10px', color: '#22c55e', fontWeight: '600' }}>UNUSED</span>
              <div style={{ fontSize: '16px', fontWeight: '700', color: '#22c55e', marginTop: '2px' }}>{selectedBatch.unusedCount}</div>
            </div>
            <div style={{ flex: 1, backgroundColor: 'rgba(245, 158, 11, 0.05)', padding: '10px', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.15)', textAlign: 'center' }}>
              <span style={{ fontSize: '10px', color: '#f59e0b', fontWeight: '600' }}>ACTIVE</span>
              <div style={{ fontSize: '16px', fontWeight: '700', color: '#f59e0b', marginTop: '2px' }}>{selectedBatch.activeCount}</div>
            </div>
            <div style={{ flex: 1, backgroundColor: 'rgba(239, 68, 68, 0.05)', padding: '10px', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.15)', textAlign: 'center' }}>
              <span style={{ fontSize: '10px', color: '#ef4444', fontWeight: '600' }}>EXPIRED</span>
              <div style={{ fontSize: '16px', fontWeight: '700', color: '#ef4444', marginTop: '2px' }}>{selectedBatch.expiredCount || 0}</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--secondary)', borderRadius: '12px', padding: '0 12px', height: '40px', border: '1.5px solid var(--glass-border)', marginBottom: '12px' }}>
            <Search size={15} color="var(--text-muted)" style={{ marginRight: '8px' }} />
            <input 
              style={{ flex: 1, backgroundColor: 'transparent', border: 'none', color: 'var(--foreground)', fontSize: '13px', outline: 'none' }}
              placeholder="Search voucher code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', overflowX: 'auto', paddingBottom: '4px' }}>
            {[
              { id: 'active', label: 'Active' },
              { id: 'expired', label: 'Expired' },
              { id: 'all', label: 'All' }
            ].map(tab => {
              const isActive = filterStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setFilterStatus(tab.id as any)}
                  style={{
                    padding: '6px 16px',
                    borderRadius: '20px',
                    fontSize: '11px',
                    fontWeight: '700',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    border: '1px solid',
                    borderColor: isActive ? 'var(--primary)' : 'var(--glass-border)',
                    backgroundColor: isActive ? 'rgba(var(--primary-rgb), 0.12)' : 'rgba(255, 255, 255, 0.03)',
                    color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <style dangerouslySetInnerHTML={{__html: `
          @page {
            size: A4;
            margin: 0 !important;
          }
          @media print {
            /* Hide all UI elements, layout wrappers, headers, sidebars, buttons, overlays, telemetry bar */
            .no-print,
            header,
            .app-header,
            .mobile-telemetry-bar,
            aside,
            nav,
            footer,
            button,
            input,
            select,
            textarea,
            .modal-overlay,
            .layout-content-wrapper > header,
            .desktop-sidebar-wrapper,
            .mobile-nav {
              display: none !important;
              height: 0 !important;
              width: 0 !important;
              opacity: 0 !important;
              visibility: hidden !important;
              overflow: hidden !important;
            }
            
            /* Reset body, html for exact A4 rendering */
            html, body {
              width: 210mm !important;
              height: 297mm !important;
              margin: 0 !important;
              padding: 0 !important;
              background: #fff !important;
              color: #000 !important;
              overflow: visible !important;
            }
            
            /* Reset all Next.js layout containers for printing */
            .layout-container,
            .layout-content-wrapper,
            .layout-main,
            .layout-page-inner,
            .layout-page-content {
              display: block !important;
              margin: 0 !important;
              padding: 0 !important;
              background: transparent !important;
              box-shadow: none !important;
              border: none !important;
              width: auto !important;
              height: auto !important;
              min-height: 0 !important;
              position: static !important;
              transform: none !important;
              overflow: visible !important;
            }
            
            /* Position print container at top left */
            .print-container { 
              display: block !important; 
              width: 210mm !important; 
              margin: 0 !important;
              padding: 0 !important;
              background: transparent !important;
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              z-index: 99999 !important;
            }
            
            /* Keep grid dimensions exact for 7x14 = 98 cards per page */
            .a4-page {
              width: 210mm !important;
              height: 296mm !important; /* slightly smaller than 297mm to prevent browser margin pagination overflow */
              page-break-after: always !important;
              break-after: page !important;
              display: grid !important;
              grid-template-columns: repeat(7, 1fr) !important;
              grid-template-rows: repeat(14, 1fr) !important;
              row-gap: 1.0mm !important; /* reduced row gap from 1.3mm to prevent clipping */
              column-gap: 1.2mm !important;
              padding: 4mm 4mm !important; /* adjusted padding from 5.5mm 5mm */
              box-sizing: border-box !important;
              background: white !important;
              overflow: hidden !important;
            }
            
            .print-voucher { 
              border: 1px solid #555 !important; 
              border-radius: 5px !important;
              padding: 2px !important; 
              text-align: center !important; 
              background-color: #fff !important;
              color: #000 !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              display: flex !important;
              flex-direction: column !important;
              align-items: center !important;
              justify-content: space-around !important; /* distribute contents evenly without static padding overflow */
              height: 100% !important;
              box-sizing: border-box !important;
            }
            
            /* Use Nunito font for everything in the printed voucher cards */
            .voucher-wifi, .voucher-code, .voucher-profile {
              font-family: var(--font-nunito), 'Nunito', system-ui, -apple-system, sans-serif !important;
            }
            
            .voucher-wifi {
              font-size: 9px !important;
              font-weight: 700 !important;
              color: #000 !important;
              line-height: 1.1 !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
              width: 100% !important;
              margin: 0 !important; /* removed static margin-bottom */
              display: flex !important;
              align-items: center !important;
              justify-content: center !important;
              gap: 2px !important;
              direction: rtl !important;
            }
            
            .voucher-wifi-icon {
              width: 8.5px !important;
              height: 8.5px !important;
              stroke: #000 !important;
            }
            
            .voucher-code {
              font-size: 14px !important;
              font-weight: 800 !important;
              letter-spacing: 0.1px !important;
              color: #000 !important;
              line-height: 1.1 !important;
              padding: 0 !important;
              margin: 0 !important; /* removed static margins */
              direction: ltr !important;
            }
            
            .voucher-profile {
              font-size: 9px !important;
              color: #000 !important;
              font-weight: 600 !important;
              line-height: 1.1 !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
              width: 100% !important;
              margin: 0 !important; /* removed static margin-top */
              direction: rtl !important;
            }
          }
        `}} />
        <div className="print-container" style={{ display: 'none' }}>
          {chunkArray(selectedBatch.unusedVouchers, 98).map((pageVouchers: any[], pageIdx: number) => (
            <div key={pageIdx} className="a4-page">
              {pageVouchers.map((u: any) => {
                const name = getVoucherName(u);
                return (
                  <div key={name} className="print-voucher">
                    <div className="voucher-wifi">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="8.5"
                        height="8.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="voucher-wifi-icon"
                      >
                        <path d="M5 12.55a11 11 0 0 1 14.08 0"></path>
                        <path d="M1.42 9a16 16 0 0 1 21.16 0"></path>
                        <path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path>
                        <line x1="12" y1="20" x2="12.01" y2="20"></line>
                      </svg>
                      <span>{wifiName}</span>
                    </div>
                    <div className="voucher-code">{name}</div>
                    <div className="voucher-profile">{selectedBatch.profile}</div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <div className="no-print">
          {displayedUnused.length === 0 && displayedInUse.length === 0 && displayedExpired.length === 0 && (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '13px' }}>
              No vouchers match the selected filter.
            </div>
          )}

          {displayedUnused.length > 0 && (
            <div style={{ marginBottom: '16px' }}>
              <h3 style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px' }}>
                Unused Vouchers ({displayedUnused.length})
              </h3>
              {displayedUnused.slice(0, filterStatus === 'all' ? 5 : undefined).map((u: any) => {
                const name = getVoucherName(u);
                const isCopied = copiedVoucher === name;
                return (
                  <div 
                    key={name} 
                    className="glass-card" 
                    style={{ 
                      padding: '10px 12px', 
                      marginBottom: '6px', 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center',
                      cursor: 'pointer',
                      borderColor: isCopied ? 'var(--accent)' : 'var(--glass-border)',
                      transition: 'border-color 0.2s',
                    }}
                    onClick={() => handleCopy(name)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Ticket size={14} color="var(--primary)" />
                      <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>{name}</span>
                    </div>
                    <span style={{ fontSize: '11px', color: isCopied ? 'var(--accent)' : 'var(--text-muted)' }}>
                      {isCopied ? 'Copied!' : 'Click to copy'}
                    </span>
                  </div>
                );
              })}
              {filterStatus === 'all' && displayedUnused.length > 5 && (
                <div 
                  style={{ 
                    textAlign: 'center', 
                    padding: '10px 0', 
                    fontSize: '12px', 
                    color: 'var(--text-muted)', 
                    border: '1.2px dashed var(--glass-border)', 
                    borderRadius: '10px', 
                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                    marginTop: '8px'
                  }}
                >
                  + {displayedUnused.length - 5} more unused vouchers
                </div>
              )}
            </div>
          )}

          {displayedInUse.length > 0 && (
            <div style={{ marginBottom: '16px' }}>
              <h3 style={{ fontSize: '11px', color: '#f59e0b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                <span>Active Vouchers ({displayedInUse.length})</span>
                <span style={{ textTransform: 'none', fontWeight: '600', display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <span style={{ color: '#22c55e' }}>{onlineCount} Online</span>
                  <span style={{ color: 'var(--text-muted)' }}>•</span>
                  <span style={{ color: '#f59e0b' }}>{offlineCount} Offline</span>
                </span>
              </h3>
              {displayedInUse.map((u: any) => {
                const name = getVoucherName(u);
                const isOnline = !!u.isOnline;
                return (
                  <div 
                    key={name} 
                    className={`user-card-compact ${!isOnline ? 'offline' : ''}`}
                    style={{ 
                      padding: '12px 16px', 
                      minHeight: '58px',
                      marginBottom: '6px', 
                      borderColor: isOnline ? 'rgba(59,130,246,0.25)' : 'var(--glass-border)'
                    }}
                  >
                    {/* Column 1: Icon & Status dot */}
                    <div className="user-col-icon">
                      {getDeviceIcon(u.deviceName || '', '', false)}
                      <div className="status-dot" style={{ 
                        backgroundColor: isOnline ? '#22c55e' : '#f59e0b' 
                      }} />
                    </div>

                    {/* Column 2: Name */}
                    <div className="user-col-info">
                      <span className="user-name" style={{ fontWeight: '700' }}>
                        {name}
                      </span>
                      {u.deviceName && (
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                          {u.deviceName}
                        </span>
                      )}
                    </div>

                    {/* Column 3: Profile */}
                    <div className="user-col-profile">
                      <span className="badge-profile">
                        <Tag size={10} color="var(--text-muted)" />
                        {selectedBatch.profile}
                      </span>
                    </div>

                    {/* Column 4: Time Left / Status badge */}
                    <div className="user-col-time">
                      {(() => {
                        const loginDateObj = parseVoucherDate(u.loginDate);
                        const expDateObj = parseVoucherDate(u.expDate);
                        const limitBytes = parseInt(u.limitBytesTotal) || 0;
                        const remainBytes = u.remainingBytes !== null && u.remainingBytes !== undefined ? parseInt(u.remainingBytes) : null;

                        if (loginDateObj && expDateObj) {
                          return (
                            <span className="badge-time active">
                              <Clock size={10} />
                              {u.timeLeftText || getRemainingTimeStr(u.remainingSeconds) || 'Active'}
                            </span>
                          );
                        }
                        if (limitBytes > 0 && remainBytes !== null) {
                          const usedBytes = Math.max(0, limitBytes - remainBytes);
                          return (
                            <span className="badge-traffic">
                              <Database size={10} />
                              ({formatBytes(usedBytes).toUpperCase().replace(' ', '')}/{formatBytes(limitBytes).toUpperCase().replace(' ', '')})
                            </span>
                          );
                        }
                        return <span className="badge-unlimited">Unlimited</span>;
                      })()}
                    </div>

                    {/* Column 5: Action */}
                    <div className="user-col-action">
                      <button
                        onClick={() => setSelectedVoucherInfo(u)}
                        title="View Details"
                        className="info-btn"
                      >
                        <Info size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {displayedExpired.length > 0 && (
            <div style={{ marginBottom: '16px' }}>
              <h3 style={{ fontSize: '11px', color: '#ef4444', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px' }}>
                Expired Vouchers ({displayedExpired.length})
              </h3>
              {displayedExpired.map((u: any) => {
                const name = getVoucherName(u);
                return (
                  <div 
                    key={name} 
                    className="user-card-compact offline" 
                    style={{ 
                      padding: '12px 16px', 
                      minHeight: '58px',
                      marginBottom: '6px', 
                      borderColor: 'rgba(239, 68, 68, 0.15)'
                    }}
                  >
                    {/* Column 1: Icon & Status dot */}
                    <div className="user-col-icon">
                      {getDeviceIcon(u.deviceName || '', '', false)}
                      <div className="status-dot" style={{ backgroundColor: 'var(--text-muted)' }} />
                    </div>

                    {/* Column 2: Name */}
                    <div className="user-col-info">
                      <span className="user-name" style={{ fontWeight: '700', textDecoration: 'line-through', color: 'var(--text-muted)' }}>
                        {name}
                      </span>
                      {u.deviceName && (
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                          {u.deviceName}
                        </span>
                      )}
                    </div>

                    {/* Column 3: Profile */}
                    <div className="user-col-profile">
                      <span className="badge-profile">
                        <Tag size={10} color="var(--text-muted)" />
                        {selectedBatch.profile}
                      </span>
                    </div>

                    {/* Column 4: Time Left / Status badge */}
                    <div className="user-col-time">
                      <span className="badge-time expired">
                        <Clock size={10} />
                        Expired
                      </span>
                    </div>

                    {/* Column 5: Action */}
                    <div className="user-col-action">
                      <button
                        onClick={() => setSelectedVoucherInfo(u)}
                        title="View Details"
                        className="info-btn"
                      >
                        <Info size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Details Modal Overlay */}
        {selectedVoucherInfo && (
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
            <div className="glass-card" style={{
              padding: '24px',
              maxWidth: '400px',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              position: 'relative'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: 'var(--foreground)' }}>
                  Voucher Info
                </h4>
                <button 
                  onClick={() => setSelectedVoucherInfo(null)}
                  style={{ 
                    background: 'transparent', 
                    border: 'none', 
                    color: 'var(--text-muted)', 
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Voucher Code:</span>
                  <span style={{ fontWeight: '700', color: 'var(--foreground)' }}>
                    {getVoucherName(selectedVoucherInfo)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Status:</span>
                  <span style={{ 
                    fontWeight: '700', 
                    color: selectedVoucherInfo.isOnline ? '#22c55e' : '#f59e0b' 
                  }}>
                    {selectedVoucherInfo.isOnline ? 'ONLINE' : 'OFFLINE'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Profile:</span>
                  <span style={{ fontWeight: '600', color: 'var(--foreground)' }}>
                    {selectedVoucherInfo.profile}
                  </span>
                </div>
                {selectedVoucherInfo.deviceName && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Device Name:</span>
                    <span style={{ fontWeight: '600', color: 'var(--foreground)' }}>
                      {selectedVoucherInfo.deviceName}
                    </span>
                  </div>
                )}
                {selectedVoucherInfo.ipAddress && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>IP Address:</span>
                    <span style={{ color: 'var(--foreground)' }}>
                      {selectedVoucherInfo.ipAddress}
                    </span>
                  </div>
                )}
                <hr style={{ border: 'none', height: '1px', backgroundColor: 'var(--glass-border)' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Login Date:</span>
                  <span style={{ color: 'var(--foreground)', fontWeight: '500' }}>
                    {selectedVoucherInfo.loginDate ? formatReadableDate(selectedVoucherInfo.loginDate) : 'N/A'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Expiration Date:</span>
                  <span style={{ color: 'var(--foreground)', fontWeight: '500' }}>
                    {selectedVoucherInfo.expDate ? formatReadableDate(selectedVoucherInfo.expDate) : 'N/A'}
                  </span>
                </div>
                
                <hr style={{ border: 'none', height: '1px', backgroundColor: 'var(--glass-border)' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Connection Time:</span>
                  <span style={{ color: 'var(--primary)', fontWeight: '700' }}>
                    {selectedVoucherInfo.isOnline ? (selectedVoucherInfo.uptime || '00:00:00') : 'N/A (Offline)'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Session Download:</span>
                  <span style={{ color: 'var(--foreground)' }}>
                    {selectedVoucherInfo.isOnline && selectedVoucherInfo.bytesOut ? formatBytes(selectedVoucherInfo.bytesOut) : '0 MB'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Session Upload:</span>
                  <span style={{ color: 'var(--foreground)' }}>
                    {selectedVoucherInfo.isOnline && selectedVoucherInfo.bytesIn ? formatBytes(selectedVoucherInfo.bytesIn) : '0 MB'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Total Session Traffic:</span>
                  <span style={{ color: 'var(--primary)', fontWeight: '700' }}>
                    {selectedVoucherInfo.isOnline ? formatBytes((parseInt(selectedVoucherInfo.bytesIn) || 0) + (parseInt(selectedVoucherInfo.bytesOut) || 0)) : '0 MB'}
                  </span>
                </div>
              </div>

              <button 
                className="btn-primary" 
                style={{ marginTop: '10px' }}
                onClick={() => setSelectedVoucherInfo(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      {(isLoading || isValidating) && <LoadingSpinner overlay message="Loading voucher batches..." />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          BATCH & PRINT
        </h2>
        <button onClick={() => mutate()} disabled={isLoading || isValidating} style={{ padding: '4px' }}>
          {(isLoading || isValidating) ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '16px' }}>
        <button
          onClick={() => setGroupBy('comment')}
          style={{
            padding: '8px',
            borderRadius: '8px',
            border: '1px solid ' + (groupBy === 'comment' ? 'var(--primary)' : 'var(--glass-border)'),
            backgroundColor: groupBy === 'comment' ? 'var(--primary)' : 'var(--secondary)',
            color: groupBy === 'comment' ? '#fff' : 'var(--text-muted)',
            fontSize: '12px',
            fontWeight: '700',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          Group by Batch
        </button>
        <button
          onClick={() => setGroupBy('profile')}
          style={{
            padding: '8px',
            borderRadius: '8px',
            border: '1px solid ' + (groupBy === 'profile' ? 'var(--primary)' : 'var(--glass-border)'),
            backgroundColor: groupBy === 'profile' ? 'var(--primary)' : 'var(--secondary)',
            color: groupBy === 'profile' ? '#fff' : 'var(--text-muted)',
            fontSize: '12px',
            fontWeight: '700',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          Group by Profile
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {getGroupedItems().map((batch: any) => (
          <div
            key={batch.isProfileGroup ? batch.profile : `${batch.profile}_${batch.comment}`}
            className="user-card-compact"
            style={{ 
              cursor: 'pointer', 
              padding: '12px 16px',
              minHeight: '58px',
              marginBottom: '6px'
            }}
            onClick={() => setSelectedBatch(batch)}
          >
            {/* Column 1: Icon & Status dot */}
            <div className="user-col-icon">
              <Layers size={16} color="var(--primary)" style={{ opacity: 0.9 }} />
              <div className="status-dot" style={{ 
                backgroundColor: batch.activeCount > 0 ? '#22c55e' : 'var(--text-muted)' 
              }} />
            </div>

            {/* Column 2: Name */}
            <div className="user-col-info">
              <span className="user-name">
                {batch.isProfileGroup ? batch.profile : formatBatchTime(batch.comment)}
              </span>
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                {batch.unusedCount || 0} unused of {batch.originalCount || 0}
              </span>
            </div>

            {/* Column 3: Profile */}
            <div className="user-col-profile">
              {!batch.isProfileGroup ? (
                <span className="badge-profile">
                  <Tag size={10} color="var(--text-muted)" />
                  {batch.profile}
                </span>
              ) : null}
            </div>

            {/* Column 4: Status Badges (Active/Expired) */}
            <div className="user-col-time">
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                {batch.activeCount > 0 && (
                  <span className="badge-active-voucher">
                    {batch.activeCount} Active
                  </span>
                )}
                {batch.expiredCount > 0 && (
                  <span className="badge-expired-voucher">
                    {batch.expiredCount} Expired
                  </span>
                )}
              </div>
            </div>

            {/* Column 5: Action */}
            <div className="user-col-action">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedBatch(batch);
                }}
                className="info-btn"
                title="View Batch Details"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
