"use client";

import React, { useState, useEffect } from 'react';
import { fetchVoucherBatchesAPI, deleteVouchersAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Search, Calendar, ArrowLeft, Trash2, Printer, Ticket, ChevronRight } from 'lucide-react';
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
  const [filterStatus, setFilterStatus] = useState<'all' | 'online' | 'offline' | 'active' | 'expired'>('online');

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

    const displayedInUse = filteredInUse.filter((u: any) => {
      if (filterStatus === 'online') return !!u.isOnline;
      if (filterStatus === 'offline') return !u.isOnline;
      if (filterStatus === 'expired') return false;
      return true;
    });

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
            <button onClick={() => { setSelectedBatch(null); setSearchQuery(''); setFilterStatus('online'); }} style={{ padding: '6px' }}>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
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
              { id: 'online', label: 'Online' },
              { id: 'offline', label: 'Offline' },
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
            .no-print, header, nav, footer, button, input {
              display: none !important;
            }
            html, body {
              width: 210mm !important;
              height: 297mm !important;
              margin: 0 !important;
              padding: 0 !important;
              background: #fff !important;
              overflow: visible !important;
            }
            main, #root, #__next, div:not(.print-container):not(.a4-page):not(.print-voucher):not(.voucher-wifi):not(.voucher-code):not(.voucher-profile) {
              height: auto !important;
              min-height: 0 !important;
              overflow: visible !important;
              position: static !important;
              margin: 0 !important;
              padding: 0 !important;
              background: transparent !important;
              box-shadow: none !important;
              border: none !important;
              display: block !important;
              width: auto !important;
              max-width: none !important;
              min-width: 0 !important;
              flex: none !important;
              transform: none !important;
            }
            .print-container { 
              display: block !important; 
              width: 210mm !important; 
              margin: 0 !important;
              padding: 0 !important;
              background: transparent !important;
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
            }
            .a4-page {
              width: 210mm !important;
              height: 297mm !important;
              page-break-after: always !important;
              break-after: page !important;
              display: grid !important;
              grid-template-columns: repeat(7, 1fr) !important;
              grid-template-rows: repeat(14, 1fr) !important;
              row-gap: 1.3mm !important;
              column-gap: 1.4mm !important;
              padding: 5.5mm 5mm !important;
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
              justify-content: center !important;
              height: 100% !important;
              box-sizing: border-box !important;
            }
            .voucher-wifi {
              font-size: 9px !important;
              font-weight: 700 !important;
              color: #000 !important;
              line-height: 1.2 !important;
              font-family: system-ui, -apple-system, sans-serif !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
              width: 100% !important;
              margin-bottom: 3px !important;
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
              line-height: 1.2 !important;
              font-family: monospace !important;
              padding: 0 !important;
              direction: ltr !important;
              margin-top: 3px !important;
              margin-bottom: 3px !important;
            }
            .voucher-profile {
              font-size: 9px !important;
              color: #000 !important;
              font-weight: 600 !important;
              line-height: 1.2 !important;
              font-family: system-ui, -apple-system, sans-serif !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
              width: 100% !important;
              margin-top: 3px !important;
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
                      <span style={{ fontSize: '13px', fontFamily: 'monospace', fontWeight: '700', color: 'var(--foreground)' }}>{name}</span>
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
              <h3 style={{ fontSize: '11px', color: '#f59e0b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px' }}>
                Active Vouchers ({displayedInUse.length})
              </h3>
              {displayedInUse.map((u: any) => {
                const name = getVoucherName(u);
                const isOnline = !!u.isOnline;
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
                      borderColor: isOnline ? 'rgba(59,130,246,0.25)' : 'var(--glass-border)',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: isOnline ? '#22c55e' : '#f59e0b' }} />
                        <span style={{ fontSize: '13px', fontFamily: 'monospace', fontWeight: '700', color: 'var(--foreground)' }}>{name}</span>
                        {isOnline && (
                          <span style={{ fontSize: '8px', backgroundColor: 'rgba(34,197,94,0.15)', color: '#22c55e', padding: '1px 4px', borderRadius: '4px', fontWeight: '700' }}>ONLINE</span>
                        )}
                      </div>
                      {isOnline && u.ipAddress && (
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'monospace', paddingLeft: '14px' }}>
                          {u.ipAddress}
                        </span>
                      )}
                      {(u.loginDate || u.expDate || (u.remainingBytes !== undefined && u.remainingBytes !== null)) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 8px', fontSize: '9px', color: 'var(--text-muted)', paddingLeft: '14px', marginTop: '2px' }}>
                          {u.loginDate && (
                            <span>Login: <span style={{ color: 'var(--foreground)', fontWeight: '600' }}>{formatReadableDate(u.loginDate)}</span></span>
                          )}
                          {u.expDate && (
                            <span>Expires: <span style={{ color: 'var(--foreground)', fontWeight: '600' }}>{formatReadableDate(u.expDate)}</span></span>
                          )}
                          {u.timeLeftText ? (
                            <span style={{ color: 'var(--primary)', fontWeight: '700' }}>({u.timeLeftText})</span>
                          ) : (
                            <>
                              {u.expDate && (
                                <span style={{ color: 'var(--primary)', fontWeight: '700' }}>({getRemainingTimeStr(u.remainingSeconds)})</span>
                              )}
                              {u.remainingBytes !== undefined && u.remainingBytes !== null && (
                                <span style={{ color: 'var(--primary)', fontWeight: '700' }}>({formatBytes(u.remainingBytes)} left)</span>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {isOnline && u.uptime ? (
                        <span style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '700' }}>{u.uptime}</span>
                      ) : null}
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                        {isOnline && u.bytesOut ? `↑ ${formatBytes(u.bytesOut)}` : 'Offline'}
                      </span>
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
                    className="glass-card" 
                    style={{ 
                      padding: '10px 12px', 
                      marginBottom: '6px', 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center',
                      borderColor: 'rgba(239, 68, 68, 0.15)',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Ticket size={14} color="#ef4444" style={{ opacity: 0.7 }} />
                        <span style={{ fontSize: '13px', fontFamily: 'monospace', fontWeight: '700', color: 'var(--text-muted)', textDecoration: 'line-through' }}>{name}</span>
                      </div>
                      {(u.loginDate || u.expDate || (u.remainingBytes !== undefined && u.remainingBytes !== null)) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 8px', fontSize: '9px', color: 'var(--text-muted)', paddingLeft: '22px', marginTop: '2px' }}>
                          {u.loginDate && (
                            <span>Login: <span style={{ color: 'var(--foreground)', fontWeight: '600' }}>{formatReadableDate(u.loginDate)}</span></span>
                          )}
                          {u.expDate && (
                            <span>Expired: <span style={{ color: 'var(--foreground)', fontWeight: '600' }}>{formatReadableDate(u.expDate)}</span></span>
                          )}
                          {u.timeLeftText ? (
                            <span>Data Left: <span style={{ color: 'var(--foreground)', fontWeight: '600' }}>{u.timeLeftText}</span></span>
                          ) : (
                            u.remainingBytes !== undefined && u.remainingBytes !== null && (
                              <span>Data Left: <span style={{ color: 'var(--foreground)', fontWeight: '600' }}>{formatBytes(u.remainingBytes)}</span></span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                    <span style={{ fontSize: '10px', color: '#ef4444', fontWeight: '600' }}>Expired</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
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
            className="list-item-card batch-card-grid"
            style={{ cursor: 'pointer', position: 'relative' }}
            onClick={() => setSelectedBatch(batch)}
          >
            {/* Created Since Badge in Top Right Corner */}
            {!batch.isProfileGroup && getBatchElapsed(batch.comment) && (
              <span style={{ 
                position: 'absolute',
                top: '8px',
                right: '12px',
                fontSize: '9.5px', 
                fontWeight: '500', 
                color: 'var(--text-muted)', 
                whiteSpace: 'nowrap'
              }}>
                {getBatchElapsed(batch.comment)}
              </span>
            )}

            {/* 1. Voucher Count Badge in Icon Place */}
            <div style={{ 
              width: '32px', 
              height: '32px', 
              borderRadius: '8px', 
              backgroundColor: 'rgba(var(--primary-rgb), 0.1)', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              flexShrink: 0 
            }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--primary)', fontFamily: 'monospace' }}>
                {batch.originalCount}
              </span>
            </div>

            {/* 2. Title & Badges */}
            <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <span style={{ color: 'var(--foreground)', fontSize: '13px', fontWeight: '600', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {batch.isProfileGroup ? batch.profile : formatBatchTime(batch.comment)}
              </span>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <span className="badge-unused" style={{ display: 'inline-block', width: '68px', textAlign: 'center', boxSizing: 'border-box' }}>
                  {batch.unusedCount || 0} unused
                </span>
                <span className="badge-active-voucher" style={{ display: 'inline-block', width: '68px', textAlign: 'center', boxSizing: 'border-box' }}>
                  {batch.activeCount || 0} active
                </span>
                {batch.expiredCount > 0 && (
                  <span className="badge-expired-voucher" style={{ display: 'inline-block', width: '68px', textAlign: 'center', boxSizing: 'border-box' }}>
                    {batch.expiredCount} expired
                  </span>
                )}
              </div>
            </div>

            {/* 3. Profile Column */}
            <div className="batch-profile-col">
              {!batch.isProfileGroup && (
                <span className="badge-profile" style={{ fontSize: '10px' }}>
                  {batch.profile}
                </span>
              )}
            </div>

            {/* 4. Chevron */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <ChevronRight size={16} color="var(--text-muted)" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
