"use client";

import React, { useState, useEffect } from 'react';
import { fetchVoucherBatchesAPI, deleteVouchersAPI, fetchRouterProfilesAPI, fetchVoucherBatchDetailAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Search, Calendar, ArrowLeft, Trash2, Printer, Ticket, ChevronRight, Info, X, Smartphone, Tablet, Laptop, Wifi, Clock, Tag, Layers, Database } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import useSWR from 'swr';
import { jsPDF } from 'jspdf';

import { useLanguage } from '@/context/LanguageContext';

const chunkArray = <T,>(arr: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
};

const getRemainingTimeStr = (remainingSeconds: number | null | undefined, t: any) => {
  if (remainingSeconds === undefined || remainingSeconds === null) return '';
  if (remainingSeconds <= 0) return t('batch.remainExpired');

  const totalMinutes = Math.floor(remainingSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = Math.floor(totalHours / 24);

  const remainingHours = totalHours % 24;
  const remainingMinutes = totalMinutes % 60;

  if (totalDays > 0) {
    return t('batch.daysHoursRemain').replace('{days}', String(totalDays)).replace('{hours}', String(remainingHours));
  }
  if (totalHours > 0) {
    return t('batch.hoursMinsRemain').replace('{hours}', String(totalHours)).replace('{mins}', String(remainingMinutes));
  }
  return t('batch.minsRemain').replace('{mins}', String(totalMinutes));
};

export default function BatchPage() {
  const { t, isRtl } = useLanguage();
  const { showAlert, showConfirm } = useModal();
  const [selectedBatch, setSelectedBatch] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [groupBy, setGroupBy] = useState<'comment' | 'profile'>('comment');
  const [routerId, setRouterId] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'expired'>('active');
  const [selectedVoucherInfo, setSelectedVoucherInfo] = useState<any | null>(null);
  const [printDate, setPrintDate] = useState('');
  const [loadingBatchDetails, setLoadingBatchDetails] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || 'default');
    }
  }, []);

  const { data: routers = [] } = useSWR('router-profiles', fetchRouterProfilesAPI);
  const activeRouter = routers.find(r => r.id === routerId);
  const wifiName = activeRouter?.wifiName || 'واي فاي';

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

  const handleSelectBatch = async (batch: any) => {
    setLoadingBatchDetails(true);
    try {
      const data = await fetchVoucherBatchDetailAPI(batch.profile, batch.comment);
      setSelectedBatch(data);
    } catch (e: any) {
      showAlert(t('batch.errorTitle'), t('batch.failedLoadDetails') + e.message, 'error');
    } finally {
      setLoadingBatchDetails(false);
    }
  };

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

    const namePart = comment.split(' | ').find(p => p.startsWith('NAME:'));
    if (namePart) {
      return namePart.replace('NAME:', '');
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
      return t('batch.createdJustNow');
    }

    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) {
      return t('batch.createdDaysAgo').replace('{count}', String(diffDays));
    } else if (diffHours > 0) {
      return t('batch.createdHoursAgo').replace('{count}', String(diffHours));
    } else {
      return t('batch.createdMinsAgo').replace('{count}', String(Math.max(1, diffMins)));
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
      t('batch.deleteBatch'),
      t('batch.deleteGroupConfirm').replace('{count}', String(userNames.length)).replace('{profile}', prof),
      async () => {
        setIsDeleting(true);
        try {
          await deleteVouchersAPI(userNames);
          setSelectedBatch(null);
          mutate();
          showAlert(t('batch.deletedTitle'), t('batch.deletedSuccessMsg'), 'success');
        } catch (e) {
          showAlert(t('batch.deleteFailedTitle'), t('batch.deleteFailedMsg'), 'error');
        } finally {
          setIsDeleting(false);
        }
      }
    );
  };

  const handlePrintGroup = async () => {
    if (!selectedBatch) return;
    const originalTitle = document.title;
    const count = selectedBatch.unusedCount || 0;
    const label = selectedBatch.printLabel || selectedBatch.profile || '';
    const batchName = selectedBatch.isProfileGroup
      ? selectedBatch.profile
      : formatBatchTime(selectedBatch.comment);

    // Set the print date/time to now
    const now = new Date();
    const formattedDate = now.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    try {
      const unusedVouchers = selectedBatch.unusedVouchers || [];
      const totalUnused = unusedVouchers.length;

      // Page size A4 is 210 x 297 mm
      // At 300 DPI, A4 is 2480 x 3508 pixels
      const scale = 2480 / 210; // ~11.8095 px per mm

      const cols = 7;
      const rows = 14;
      const cardWidth = 26.5 * scale;
      const cardHeight = 18.5 * scale;
      const colGap = 1.2 * scale;
      const rowGap = 0.8 * scale;
      const startX = 8.6 * scale;
      const startY = 16 * scale;
      const itemsPerPage = cols * rows;

      // Font configurations
      const fontHeader = '33px system-ui, -apple-system, sans-serif';
      const fontWifiName = 'bold 28px system-ui, -apple-system, sans-serif';
      const fontVoucherCode = 'bold 44px monospace, system-ui, sans-serif';
      const fontProfile = 'bold 28px system-ui, -apple-system, sans-serif';

      // Group vouchers into pages
      const pages = chunkArray(unusedVouchers, itemsPerPage);

      // Initialize jsPDF
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
        const pageVouchers = pages[pageIdx];

        // Create high-res canvas for this page
        const canvas = document.createElement('canvas');
        canvas.width = 2480;
        canvas.height = 3508;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not get 2D context');

        // Fill background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw header
        ctx.font = fontHeader;
        ctx.fillStyle = '#505050';
        ctx.textBaseline = 'top';

        // Left header
        ctx.textAlign = 'left';
        ctx.fillText(`WiFi: ${wifiName} | Profile: ${label} | Batch: ${batchName}`, 8.6 * scale, 9.5 * scale);

        // Right header
        ctx.textAlign = 'right';
        ctx.fillText(`Total Vouchers: ${totalUnused} | Printed: ${formattedDate}`, (210 - 8.6) * scale, 9.5 * scale);

        // Draw line separator
        ctx.strokeStyle = '#d5d5d5';
        ctx.lineWidth = 0.2 * scale;
        ctx.beginPath();
        ctx.moveTo(8.6 * scale, 12.5 * scale);
        ctx.lineTo((210 - 8.6) * scale, 12.5 * scale);
        ctx.stroke();

        // Draw vouchers
        pageVouchers.forEach((v, index) => {
          const name = getVoucherName(v);
          const colIndex = index % cols;
          const rowIndex = Math.floor(index / cols);

          const x = startX + colIndex * (cardWidth + colGap);
          const y = startY + rowIndex * (cardHeight + rowGap);

          // Card outline
          ctx.strokeStyle = '#444444';
          ctx.lineWidth = 0.25 * scale;
          ctx.beginPath();
          const rx = 1 * scale;
          if (ctx.roundRect) {
            ctx.roundRect(x, y, cardWidth, cardHeight, rx);
          } else {
            ctx.rect(x, y, cardWidth, cardHeight);
          }
          ctx.stroke();

          // Calculate wifi text width for centering the block
          ctx.font = fontWifiName;
          const textWidth = ctx.measureText(wifiName).width;
          const iconWidth = 2.5 * scale;
          const totalWidth = iconWidth + textWidth;
          const wifiStartX = x + (cardWidth - totalWidth) / 2;
          const iconCX = wifiStartX + 0.8 * scale;
          const textX = wifiStartX + 2.5 * scale;

          // Draw Wifi icon
          ctx.fillStyle = '#000000';
          ctx.beginPath();
          ctx.arc(iconCX, y + 4.2 * scale, 0.3 * scale, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 0.22 * scale;
          ctx.lineCap = 'round';

          // small arc
          ctx.beginPath();
          ctx.moveTo(iconCX - 0.6 * scale, y + 3.6 * scale);
          ctx.quadraticCurveTo(iconCX, y + 3.1 * scale, iconCX + 0.6 * scale, y + 3.6 * scale);
          ctx.stroke();

          // outer arc
          ctx.beginPath();
          ctx.moveTo(iconCX - 1.1 * scale, y + 3.1 * scale);
          ctx.quadraticCurveTo(iconCX, y + 2.4 * scale, iconCX + 1.1 * scale, y + 3.1 * scale);
          ctx.stroke();

          // Wi-Fi text
          ctx.fillStyle = '#000000';
          ctx.font = fontWifiName;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(wifiName, textX, y + 4.2 * scale);

          // Voucher Code
          ctx.fillStyle = '#000000';
          ctx.font = fontVoucherCode;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(name, x + cardWidth / 2, y + 10.5 * scale);

          // Profile
          ctx.fillStyle = '#444444';
          ctx.font = fontProfile;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, x + cardWidth / 2, y + 15.5 * scale);
        });

        // Add page to PDF
        if (pageIdx > 0) {
          doc.addPage();
        }
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }

      // Save PDF output
      const pdfBlob = doc.output('blob');
      const safeWifiName = wifiName.replace(/[\s|/\\:*?"<>|]/g, '_');
      const safeLabel = label.replace(/[\s|/\\:*?"<>|]/g, '_');
      const safeBatchName = batchName.replace(/[\s|/\\:*?"<>|]/g, '_');
      const cleanFileName = `${safeWifiName}-${count}-${safeLabel}.pdf`;

      // Share or Download prompt
      const file = new File([pdfBlob], cleanFileName, { type: 'application/pdf' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Vouchers - ${wifiName} - ${count} Vouchers - ${label}`,
          text: `Vouchers PDF for WiFi SSID: ${wifiName} | Count: ${count} | Profile: ${label}`
        });
      } else {
        // Fallback: direct download
        const url = URL.createObjectURL(pdfBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = cleanFileName;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error('Failed to generate/share PDF:', error);
      // Fallback: try default window.print
      setPrintDate(formattedDate);
      document.title = `${wifiName} - ${label} - ${count} Vouchers`;
      const restoreTitle = () => {
        document.title = originalTitle;
        window.removeEventListener('afterprint', restoreTitle);
      };
      window.addEventListener('afterprint', restoreTitle);
      setTimeout(() => {
        window.print();
      }, 150);
      setTimeout(restoreTitle, 5000);
    }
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
          printLabel: b.printLabel || p,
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
      <div dir={isRtl ? 'rtl' : 'ltr'} style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
        {isDeleting && <LoadingSpinner overlay message={t('batch.deletingVouchers')} />}
        {loadingBatchDetails && <LoadingSpinner overlay message={t('batch.loadingBatchDetails')} />}

        <div className="no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <button onClick={() => { setSelectedBatch(null); setSearchQuery(''); setFilterStatus('active'); }} style={{ padding: '6px' }}>
              <ArrowLeft size={20} color="var(--primary)" style={{ transform: isRtl ? 'rotate(180deg)' : 'none' }} />
            </button>
            <div style={{ flex: 1 }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '600', color: 'var(--foreground)' }}>
                {selectedBatch.isProfileGroup ? t('batch.profileDetails') : t('batch.batchDetails')}
              </h2>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{selectedBatch.profile}</span>
            </div>
            <button onClick={async () => {
              await mutate();
              if (selectedBatch) {
                try {
                  const data = await fetchVoucherBatchDetailAPI(selectedBatch.profile, selectedBatch.comment);
                  setSelectedBatch(data);
                } catch (e) {}
              }
            }} disabled={isLoading || isValidating} style={{ padding: '6px' }}>
              {(isLoading || isValidating) ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
            </button>
          </div>

          <div className="glass-card batch-detail-header-card">
            <div className="batch-detail-header-info">
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'rgba(var(--primary-rgb), 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <Ticket size={20} color="var(--primary)" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <span style={{ fontSize: '14px', fontWeight: '800', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {selectedBatch.isProfileGroup ? selectedBatch.profile : formatBatchTime(selectedBatch.comment)}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
                  {!selectedBatch.isProfileGroup && getBatchElapsed(selectedBatch.comment) && (
                    <>
                      <span>{getBatchElapsed(selectedBatch.comment)}</span>
                      <span style={{ width: '3px', height: '3px', borderRadius: '50%', backgroundColor: 'var(--text-muted)' }} />
                    </>
                  )}
                  <span style={{ color: 'var(--primary)', fontWeight: '700' }}>{selectedBatch.profile}</span>
                </div>
              </div>
            </div>

            <div className="batch-detail-header-actions">
              <button className="btn-primary" style={{ padding: '0 16px', height: '40px', borderRadius: '10px', gap: '6px', fontSize: '13px', fontWeight: '750' }} onClick={handlePrintGroup}>
                <Printer size={15} /> {t('batch.printSharePdf').replace('{count}', String(selectedBatch.unusedCount))}
              </button>
              <button
                onClick={() => {
                  const groupLabel = selectedBatch.isProfileGroup ? selectedBatch.profile : `${selectedBatch.profile} (${selectedBatch.comment})`;
                  handleDeleteGroup(groupLabel, allUsers);
                }}
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                disabled={isDeleting}
                title={t('batch.deleteBatch')}
              >
                <Trash2 size={16} color="#ef4444" />
              </button>
            </div>
          </div>

          <div className="batch-stats-grid">
            <div className="stat-counter-card total">
              <div className="stat-counter-info">
                <span className="stat-counter-label">{t('batch.totalLabel')}</span>
                <span className="stat-counter-value">{selectedBatch.originalCount}</span>
              </div>
              <div className="stat-counter-icon-wrapper">
                <Layers size={14} color="var(--primary)" />
              </div>
            </div>
            <div className="stat-counter-card unused">
              <div className="stat-counter-info">
                <span className="stat-counter-label">{t('batch.unusedLabel')}</span>
                <span className="stat-counter-value">{selectedBatch.unusedCount}</span>
              </div>
              <div className="stat-counter-icon-wrapper">
                <Ticket size={14} color="#22c55e" />
              </div>
            </div>
            <div className="stat-counter-card active">
              <div className="stat-counter-info">
                <span className="stat-counter-label">{t('batch.activeLabel')}</span>
                <span className="stat-counter-value">{selectedBatch.activeCount}</span>
              </div>
              <div className="stat-counter-icon-wrapper">
                <Wifi size={14} color="#f59e0b" />
              </div>
            </div>
            <div className="stat-counter-card expired">
              <div className="stat-counter-info">
                <span className="stat-counter-label">{t('batch.expiredLabel')}</span>
                <span className="stat-counter-value">{selectedBatch.expiredCount || 0}</span>
              </div>
              <div className="stat-counter-icon-wrapper">
                <Clock size={14} color="#ef4444" />
              </div>
            </div>
          </div>


          <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--secondary)', borderRadius: '12px', padding: '0 12px', height: '40px', border: '1.5px solid var(--glass-border)', marginBottom: '12px' }}>
            <Search size={15} color="var(--text-muted)" style={{ marginInlineEnd: '8px' }} />
            <input
              style={{ flex: 1, backgroundColor: 'transparent', border: 'none', color: 'var(--foreground)', fontSize: '13px', outline: 'none' }}
              placeholder={t('batch.searchVoucherPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', overflowX: 'auto', paddingBottom: '4px' }}>
            {[
              { id: 'active', label: t('batch.activeLabel') },
              { id: 'expired', label: t('batch.expiredLabel') },
              { id: 'all', label: t('common.all') }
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

        <style dangerouslySetInnerHTML={{
          __html: `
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
            
            .a4-page {
              width: 210mm !important;
              height: 296mm !important; /* slightly smaller than 297mm to prevent browser margin pagination overflow */
              page-break-after: always !important;
              break-after: page !important;
              display: flex !important;
              flex-direction: column !important;
              padding: 4mm 4mm !important; /* adjusted padding from 5.5mm 5mm */
              box-sizing: border-box !important;
              background: white !important;
              overflow: hidden !important;
            }

            .print-page-header {
              display: flex !important;
              justify-content: space-between !important;
              align-items: center !important;
              width: 100% !important;
              height: 6mm !important;
              border-bottom: 1px dashed #555 !important;
              margin-bottom: 1.5mm !important;
              padding-bottom: 0.5mm !important;
              box-sizing: border-box !important;
            }

            .print-header-left, .print-header-right {
              font-family: var(--font-nunito), var(--font-cairo), 'Nunito', 'Cairo', system-ui, -apple-system, sans-serif !important;
              color: #333 !important;
              font-size: 8.5px !important;
              line-height: 1 !important;
            }

            .print-header-left {
              font-weight: 700 !important;
            }

            .print-header-right {
              font-weight: 600 !important;
            }

            .vouchers-grid {
              display: grid !important;
              grid-template-columns: repeat(7, 1fr) !important;
              grid-template-rows: repeat(14, 1fr) !important;
              row-gap: 0.8mm !important; /* reduced row gap from 1.0mm to prevent overflow with header */
              column-gap: 1.2mm !important;
              height: calc(100% - 8mm) !important;
              width: 100% !important;
              box-sizing: border-box !important;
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
              font-family: var(--font-nunito), var(--font-cairo), 'Nunito', 'Cairo', system-ui, -apple-system, sans-serif !important;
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
          {chunkArray(selectedBatch.unusedVouchers, 98).map((pageVouchers: any[], pageIdx: number) => {
            const batchName = selectedBatch.isProfileGroup
              ? selectedBatch.profile
              : formatBatchTime(selectedBatch.comment);
            const totalUnused = selectedBatch.unusedCount || 0;
            return (
              <div key={pageIdx} className="a4-page">
                <div className="print-page-header">
                  <span className="print-header-left">
                    WiFi: {wifiName} | Profile: {selectedBatch.profile} | Batch: {batchName}
                  </span>
                  <span className="print-header-right">
                    Total Vouchers: {totalUnused} | Printed: {printDate}
                  </span>
                </div>
                <div className="vouchers-grid">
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
                        <div className="voucher-profile">{selectedBatch.printLabel || selectedBatch.profile}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="no-print">
          {displayedUnused.length === 0 && displayedInUse.length === 0 && displayedExpired.length === 0 && (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '13px' }}>
              {t('batch.noMatchFilter')}
            </div>
          )}

          {displayedUnused.length > 0 && (
            <div style={{ marginBottom: '16px' }}>
              <h3 style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px' }}>
                {t('batch.unusedVouchersTitle').replace('{count}', String(displayedUnused.length))}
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
                      {isCopied ? t('batch.copied') : t('batch.clickToCopy')}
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
                  {t('batch.moreUnused').replace('{count}', String(displayedUnused.length - 5))}
                </div>
              )}
            </div>
          )}

          {displayedInUse.length > 0 && (
            <div style={{ marginBottom: '16px' }}>
              <h3 style={{ fontSize: '11px', color: '#f59e0b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                <span>{t('batch.activeVouchersTitle').replace('{count}', String(displayedInUse.length))}</span>
                <span style={{ textTransform: 'none', fontWeight: '600', display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <span style={{ color: '#22c55e' }}>{t('batch.onlineCount').replace('{count}', String(onlineCount))}</span>
                  <span style={{ color: 'var(--text-muted)' }}>•</span>
                  <span style={{ color: '#f59e0b' }}>{t('batch.offlineCount').replace('{count}', String(offlineCount))}</span>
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

                    {/* Badges Wrapper */}
                    <div className="badges-wrapper">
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
                                {u.timeLeftText || getRemainingTimeStr(u.remainingSeconds, t) || t('batch.badgeActive')}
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
                          return <span className="badge-unlimited">{t('batch.unlimited')}</span>;
                        })()}
                      </div>
                    </div>

                    {/* Column 5: Action */}
                    <div className="user-col-action">
                      <button
                        onClick={() => setSelectedVoucherInfo(u)}
                        title={t('batch.viewBatchDetails')}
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
                {t('batch.expiredVouchersTitle').replace('{count}', String(displayedExpired.length))}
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

                    {/* Badges Wrapper */}
                    <div className="badges-wrapper">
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
                          {t('batch.badgeExpired')}
                        </span>
                      </div>
                    </div>

                    {/* Column 5: Action */}
                    <div className="user-col-action">
                      <button
                        onClick={() => setSelectedVoucherInfo(u)}
                        title={t('batch.viewBatchDetails')}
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
            <div dir={isRtl ? 'rtl' : 'ltr'} className="glass-card" style={{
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
                  {t('batch.voucherInfoTitle')}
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
                  <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailVoucherCode')}</span>
                  <span style={{ fontWeight: '700', color: 'var(--foreground)' }}>
                    {getVoucherName(selectedVoucherInfo)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailStatus')}</span>
                  <span style={{
                    fontWeight: '700',
                    color: selectedVoucherInfo.isOnline ? '#22c55e' : '#f59e0b'
                  }}>
                    {selectedVoucherInfo.isOnline ? t('common.online').toUpperCase() : t('common.offline').toUpperCase()}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailProfile')}</span>
                  <span style={{ fontWeight: '600', color: 'var(--foreground)' }}>
                    {selectedVoucherInfo.profile}
                  </span>
                </div>
                {selectedVoucherInfo.deviceName && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailDeviceName')}</span>
                    <span style={{ fontWeight: '600', color: 'var(--foreground)' }}>
                      {selectedVoucherInfo.deviceName}
                    </span>
                  </div>
                )}
                {selectedVoucherInfo.ipAddress && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailIpAddress')}</span>
                    <span style={{ color: 'var(--foreground)' }}>
                      {selectedVoucherInfo.ipAddress}
                    </span>
                  </div>
                )}
                <hr style={{ border: 'none', height: '1px', backgroundColor: 'var(--glass-border)' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailLoginDate')}</span>
                  <span style={{ color: 'var(--foreground)', fontWeight: '500' }}>
                    {selectedVoucherInfo.loginDate ? formatReadableDate(selectedVoucherInfo.loginDate) : 'N/A'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailExpirationDate')}</span>
                  <span style={{ color: 'var(--foreground)', fontWeight: '500' }}>
                    {selectedVoucherInfo.expDate ? formatReadableDate(selectedVoucherInfo.expDate) : 'N/A'}
                  </span>
                </div>

                <hr style={{ border: 'none', height: '1px', backgroundColor: 'var(--glass-border)' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailConnectionTime')}</span>
                  <span style={{ color: 'var(--primary)', fontWeight: '700' }}>
                    {selectedVoucherInfo.isOnline ? (selectedVoucherInfo.uptime || '00:00:00') : t('batch.offlineN_A')}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailDownload')}</span>
                  <span style={{ color: 'var(--foreground)' }}>
                    {selectedVoucherInfo.isOnline && selectedVoucherInfo.bytesOut ? formatBytes(selectedVoucherInfo.bytesOut) : '0 MB'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailUpload')}</span>
                  <span style={{ color: 'var(--foreground)' }}>
                    {selectedVoucherInfo.isOnline && selectedVoucherInfo.bytesIn ? formatBytes(selectedVoucherInfo.bytesIn) : '0 MB'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('batch.detailTotalTraffic')}</span>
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
                {t('batch.closeBtn')}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!routerId) return null;

  if (isLoading && batches.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <LoadingSpinner message={t('batch.loadingVoucherBatches')} />
      </div>
    );
  }

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      {isDeleting && <LoadingSpinner overlay message={t('batch.deletingVouchers')} />}
      {loadingBatchDetails && <LoadingSpinner overlay message={t('batch.loadingBatchDetails')} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          {t('batch.title').toUpperCase()}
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
          {t('batch.groupByBatch')}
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
          {t('batch.groupByProfile')}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {getGroupedItems().map((batch: any) => (
          <div
            key={batch.isProfileGroup ? batch.profile : `${batch.profile}_${batch.comment}`}
            className="user-card-compact no-action"
            style={{
              cursor: 'pointer',
              padding: '12px 16px',
              minHeight: '58px',
              marginBottom: '6px'
            }}
            onClick={() => handleSelectBatch(batch)}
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
              <span className="batch-count-display">
                <span className="batch-count-desktop">
                  {t('batch.unusedOfOriginal').replace('{unused}', String(batch.unusedCount || 0)).replace('{total}', String(batch.originalCount || 0))}
                </span>
                <span className="batch-count-mobile">
                  ({batch.unusedCount || 0} / {batch.originalCount || 0})
                </span>
              </span>
            </div>

            {/* Badges Wrapper */}
            <div className="badges-wrapper batch-badges-container">
              {!batch.isProfileGroup ? (
                <div className="badge-cell">
                  <span className="badge-profile">
                    <Tag size={10} color="var(--text-muted)" />
                    {batch.profile}
                  </span>
                </div>
              ) : null}

              <div className="badge-cell">
                <span className="badge-unused-count">
                  {batch.unusedCount || 0} {t('batch.badgeUnused')}
                </span>
              </div>

              <div className="badge-cell">
                <span className="badge-total-count">
                  {batch.originalCount || 0} {t('batch.badgeTotal')}
                </span>
              </div>

              {batch.activeCount > 0 ? (
                <div className="badge-cell">
                  <span className="badge-active-voucher">
                    {batch.activeCount} {t('batch.badgeActive')}
                  </span>
                </div>
              ) : null}

              {batch.expiredCount > 0 ? (
                <div className="badge-cell">
                  <span className="badge-expired-voucher">
                    {batch.expiredCount} {t('batch.badgeExpired')}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
