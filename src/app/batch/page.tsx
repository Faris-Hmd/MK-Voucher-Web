"use client";

import React, { useState, useEffect } from 'react';
import { fetchVoucherBatchesAPI, deleteVouchersAPI } from '@/api';
import { RefreshCcw, Search, Calendar, ArrowLeft, Trash2, Printer, Ticket } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function BatchPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => { loadVouchers(); }, []);

  const loadVouchers = async () => {
    setIsLoading(true);
    try {
      const data = await fetchVoucherBatchesAPI();
      setBatches(Array.isArray(data) ? data : []);
    } catch (err: any) {
      alert(err.message || 'Failed to load batches.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatBatchTime = (comment: string | null | undefined): string => {
    if (!comment) return 'Legacy Vouchers';
    const clean = comment.split(' | ')[0];
    return clean;
  };

  const handleDeleteGroup = async (prof: string, userNames: string[]) => {
    if (confirm(`Are you sure you want to delete all ${userNames.length} vouchers in profile ${prof}?`)) {
      setIsDeleting(true);
      try {
        await deleteVouchersAPI(userNames);
        setSelectedBatch(null);
        await loadVouchers();
      } catch(e) { alert("Failed to delete group"); }
      finally { setIsDeleting(false); }
    }
  };

  const handlePrintGroup = () => {
    window.print();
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

  // Group batches by profile for the main view
  const groupedBatches = batches.reduce((acc: any, batch: any) => {
    const p = batch.profile || 'unknown';
    if (!acc[p]) acc[p] = [];
    acc[p].push(batch);
    return acc;
  }, {});

  if (selectedBatch) {
    const filteredUnused = selectedBatch.unusedVouchers.filter((u: any) => getVoucherName(u).toLowerCase().includes(searchQuery.toLowerCase()));
    const filteredInUse = selectedBatch.activeVouchers.filter((u: any) => getVoucherName(u).toLowerCase().includes(searchQuery.toLowerCase()));
    const allUsers = [...selectedBatch.unusedVouchers.map((u: any) => getVoucherName(u)), ...selectedBatch.activeVouchers.map((u: any) => getVoucherName(u))];

    return (
      <div style={{ position: 'relative', minHeight: 'calc(100vh - 120px)', padding: '16px', paddingBottom: '100px' }}>
        {isLoading && <LoadingSpinner overlay message="Loading batch details..." />}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
          <button onClick={() => { setSelectedBatch(null); setSearchQuery(''); }} style={{ padding: '6px' }}>
            <ArrowLeft size={20} color="var(--primary)" />
          </button>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '600', color: 'var(--foreground)' }}>Batch Details</h2>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{selectedBatch.profile}</span>
          </div>
          <button onClick={loadVouchers} disabled={isLoading} style={{ padding: '6px' }}>
            {isLoading ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
          </button>
        </div>

        <div className="glass-card" style={{ padding: '14px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div>
              <span style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '600' }}>Batch Generated Time</span>
              <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                <span style={{ padding: '4px 8px', borderRadius: '8px', backgroundColor: 'rgba(59, 130, 246, 0.1)', color: 'var(--primary)', fontSize: '11px', fontWeight: '700' }}>
                  {formatBatchTime(selectedBatch.comment)}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn-primary" style={{ flex: 1, gap: '6px' }} onClick={handlePrintGroup}>
              <Printer size={15} /> Print Unused ({selectedBatch.unusedCount})
            </button>
            <button onClick={() => handleDeleteGroup(`${selectedBatch.profile} (${selectedBatch.comment})`, allUsers)} style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} disabled={isDeleting}>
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
        </div>

        <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--secondary)', borderRadius: '12px', padding: '0 12px', height: '40px', border: '1.5px solid var(--glass-border)', marginBottom: '16px' }}>
          <Search size={15} color="var(--text-muted)" style={{ marginRight: '8px' }} />
          <input 
            style={{ flex: 1, backgroundColor: 'transparent', border: 'none', color: 'var(--foreground)', fontSize: '13px', outline: 'none' }}
            placeholder="Search voucher code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Print Only CSS block */}
        <style dangerouslySetInnerHTML={{__html: `
          @media print {
            body * { visibility: hidden; }
            .print-container, .print-container * { visibility: visible; }
            .print-container { position: absolute; left: 0; top: 0; width: 100%; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
            .print-voucher { border: 1px solid #000; padding: 10px; text-align: center; font-family: monospace; }
          }
        `}} />
        <div className="print-container" style={{ display: 'none' }}>
          {selectedBatch.unusedVouchers.map((u: any) => {
            const name = getVoucherName(u);
            return (
              <div key={name} className="print-voucher">
                <div>{selectedBatch.profile}</div>
                <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{name}</div>
              </div>
            );
          })}
        </div>

        <div style={{ marginBottom: '16px' }}>
          <h3 style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px' }}>
            Unused Vouchers ({filteredUnused.length})
          </h3>
          {filteredUnused.map((u: any) => {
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
        </div>

        <div style={{ marginBottom: '16px' }}>
          <h3 style={{ fontSize: '11px', color: '#f59e0b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px' }}>
            Active Vouchers ({filteredInUse.length})
          </h3>
          {filteredInUse.map((u: any) => {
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
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', minHeight: 'calc(100vh - 120px)', padding: '16px', paddingBottom: '100px' }}>
      {isLoading && <LoadingSpinner overlay message="Loading voucher batches..." />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          BATCH & PRINT
        </h2>
        <button onClick={loadVouchers} disabled={isLoading} style={{ padding: '4px' }}>
          {isLoading ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {Object.entries(groupedBatches).map(([profileName, profileBatches]: [string, any]) => (
          <div key={profileName} style={{ marginBottom: '10px' }}>
            <h3 style={{ fontSize: '12px', color: 'var(--foreground)', fontWeight: '600', marginBottom: '8px', paddingLeft: '4px' }}>{profileName}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {profileBatches.map((batch: any) => (
                <div key={batch.comment} className="glass-card" style={{ padding: '12px', cursor: 'pointer' }} onClick={() => setSelectedBatch(batch)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'var(--secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Calendar size={16} color="var(--primary)" />
                      </div>
                      <div>
                        <div style={{ color: 'var(--foreground)', fontSize: '13px', fontWeight: '600' }}>{formatBatchTime(batch.comment)}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '11px', marginTop: '2px' }}>{batch.originalCount} Vouchers</div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
