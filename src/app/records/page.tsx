"use client";

import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { fetchRecordsAPI } from '@/api';
import { 
  ClipboardList, Search, RefreshCw, User, 
  Clock, PlusCircle, MinusCircle, Tag, DollarSign,
  Calendar, Edit3, Layers, ChevronDown, ChevronUp
} from 'lucide-react';

// ==========================================
// 1. MODEL (API call via fetchRecordsAPI)
// ==========================================
// Handled by '@/api/fetchRecordsAPI' and SWR

// ==========================================
// 2. PRESENTER
// ==========================================
function useRecordsPresenter() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAction, setSelectedAction] = useState('ALL');
  const [routerId, setRouterId] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || 'default');
      document.title = "Audit Logs - MK Voucher";
    }
  }, []);

  const { data, error, mutate, isValidating } = useSWR(
    routerId ? ['/records', routerId] : null,
    () => fetchRecordsAPI()
  );

  const onRefresh = () => mutate();

  const records = data || [];

  // Filter records
  const filteredRecords = records.filter((rec: any) => {
    // Action filter
    if (selectedAction !== 'ALL' && rec.action !== selectedAction) return false;

    // Search filter
    if (searchTerm.trim() !== '') {
      const query = searchTerm.toLowerCase();
      const actionName = rec.action ? rec.action.toLowerCase() : '';
      const operator = rec.operator ? rec.operator.toLowerCase() : '';
      const profileName = rec.details?.name ? rec.details.name.toLowerCase() : '';
      const batchProfileName = rec.details?.profile ? rec.details.profile.toLowerCase() : '';
      const commentName = rec.details?.comment ? rec.details.comment.toLowerCase() : '';
      return actionName.includes(query) || operator.includes(query) || profileName.includes(query) || batchProfileName.includes(query) || commentName.includes(query);
    }

    return true;
  });

  return {
    records: filteredRecords,
    isLoading: !data && !error,
    isValidating,
    error,
    searchTerm,
    setSearchTerm,
    selectedAction,
    setSelectedAction,
    onRefresh
  };
}

// ==========================================
// 3. VIEW
// ==========================================
interface RecordsViewProps {
  presenter: ReturnType<typeof useRecordsPresenter>;
}

function RecordsView({ presenter }: RecordsViewProps) {
  const {
    records,
    isLoading,
    isValidating,
    error,
    searchTerm,
    setSearchTerm,
    selectedAction,
    setSelectedAction,
    onRefresh
  } = presenter;

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const formatDate = (isoString: string) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* Top Glassmorphic Loading Indicator */}
      {isValidating && (
        <div style={{
          position: 'fixed',
          top: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: 'var(--secondary)',
          border: '1px solid var(--glass-border)',
          padding: '6px 16px',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: '700',
          color: 'var(--primary)',
          zIndex: 9999,
          pointerEvents: 'none',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          display: 'flex',
          alignItems: 'center',
          gap: '6px'
        }}>
          <RefreshCw size={10} className="spinner" style={{ animation: 'spin 1s linear infinite' }} />
          <span>Synchronizing logs...</span>
        </div>
      )}

      {/* Header section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ClipboardList size={16} color="var(--primary)" />
            Audit Records & Logs
          </h1>
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '4px 0 0' }}>
            History of hotspot profile configurations and router events.
          </p>
        </div>
        <button
          onClick={onRefresh}
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            border: '1px solid var(--glass-border)',
            backgroundColor: 'var(--secondary)',
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'background-color 0.2s'
          }}
          title="Refresh Logs"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Filters & Search */}
      <div className="glass-card" style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: '10px' }} />
          <input
            type="text"
            placeholder="Search by profile name, operator, or action..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              height: '34px',
              padding: '0 10px 0 32px',
              borderRadius: '6px',
              backgroundColor: 'var(--input-bg)',
              border: '1px solid var(--glass-border)',
              color: 'var(--foreground)',
              fontSize: '12px',
              outline: 'none'
            }}
          />
        </div>

        {/* Custom Filter Dropdown */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setIsFilterDropdownOpen(!isFilterDropdownOpen)}
            style={{
              width: '100%',
              height: '34px',
              padding: '0 12px',
              borderRadius: '6px',
              backgroundColor: 'var(--secondary)',
              border: '1px solid var(--glass-border)',
              color: 'var(--foreground)',
              fontSize: '12px',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              outline: 'none',
              transition: 'border-color 0.15s ease'
            }}
          >
            <span>
              {(() => {
                const current = [
                  { id: 'ALL', label: 'All Operations' },
                  { id: 'CREATE_PROFILE', label: 'Created Profiles' },
                  { id: 'EDIT_PROFILE', label: 'Modified Profiles' },
                  { id: 'DELETE_PROFILE', label: 'Deleted Profiles' },
                  { id: 'CREATE_BATCH', label: 'Created Batches' },
                  { id: 'DELETE_BATCH', label: 'Deleted Batches' }
                ].find(item => item.id === selectedAction);
                return current ? current.label : 'Select Filter';
              })()}
            </span>
            <ChevronDown 
              size={16} 
              color="var(--text-muted)" 
              style={{
                transition: 'transform 0.15s ease',
                transform: isFilterDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)'
              }}
            />
          </button>

          {isFilterDropdownOpen && (
            <>
              {/* Overlay backdrop to close dropdown on click outside */}
              <div 
                onClick={() => setIsFilterDropdownOpen(false)}
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 999
                }}
              />
              
              {/* Dropdown Menu Option List */}
              <div style={{
                position: 'absolute',
                top: '38px',
                left: 0,
                right: 0,
                backgroundColor: 'rgba(30, 41, 59, 0.95)', // dark glass color
                backdropFilter: 'blur(12px)',
                border: '1px solid var(--glass-border)',
                borderRadius: '8px',
                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.4)',
                zIndex: 1000,
                overflow: 'hidden',
                padding: '4px'
              }}>
                {[
                  { id: 'ALL', label: 'All Operations' },
                  { id: 'CREATE_PROFILE', label: 'Created Profile' },
                  { id: 'EDIT_PROFILE', label: 'Modified Profile' },
                  { id: 'DELETE_PROFILE', label: 'Deleted Profile' },
                  { id: 'CREATE_BATCH', label: 'Created Batch' },
                  { id: 'DELETE_BATCH', label: 'Deleted Batch' }
                ].map((act) => {
                  const isSelected = selectedAction === act.id;
                  return (
                    <button
                      key={act.id}
                      onClick={() => {
                        setSelectedAction(act.id);
                        setIsFilterDropdownOpen(false);
                      }}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: 'none',
                        backgroundColor: isSelected ? 'rgba(var(--primary-rgb, 14, 165, 233), 0.12)' : 'transparent',
                        color: isSelected ? 'var(--primary)' : 'var(--text-muted)',
                        fontSize: '12px',
                        fontWeight: isSelected ? '700' : '500',
                        textAlign: 'left',
                        cursor: 'pointer',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        transition: 'background-color 0.15s ease, color 0.15s ease'
                      }}
                    >
                      <span>{act.label}</span>
                      {isSelected && (
                        <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--primary)' }} />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Records Listing */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {isLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
            <RefreshCw size={24} className="spinner" style={{ animation: 'spin 1.5s linear infinite', marginBottom: '10px', color: 'var(--primary)' }} />
            <span style={{ fontSize: '12px' }}>Loading audit records...</span>
          </div>
        ) : error ? (
          <div style={{ padding: '20px', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.15)', backgroundColor: 'rgba(239, 68, 68, 0.05)', color: '#ef4444', fontSize: '12px', textAlign: 'center' }}>
            Failed to load audit logs. Please try again.
          </div>
        ) : records.length === 0 ? (
          <div className="glass-card" style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <ClipboardList size={32} style={{ margin: '0 auto 10px', opacity: 0.3 }} />
            <p style={{ margin: 0, fontSize: '12px' }}>No matching audit logs found.</p>
          </div>
        ) : (
          records.map((rec: any) => {
            const isCreate = rec.action === 'CREATE_PROFILE';
            const isDelete = rec.action === 'DELETE_PROFILE';
            const isEdit = rec.action === 'EDIT_PROFILE';
            const isCreateBatch = rec.action === 'CREATE_BATCH';
            const isDeleteBatch = rec.action === 'DELETE_BATCH';
            
            let actionText = 'Operation';
            if (isCreate) actionText = 'Created Profile';
            if (isDelete) actionText = 'Deleted Profile';
            if (isEdit) actionText = 'Modified Profile';
            if (isCreateBatch) actionText = 'Created Voucher Batch';
            if (isDeleteBatch) actionText = 'Deleted Voucher Batch';

            let displayName = rec.details?.name || 'Unknown';
            if (isCreateBatch || isDeleteBatch) {
              displayName = `${rec.details?.count || 0} Vouchers`;
            }

            const timeFormatted = formatDate(rec.timestamp);

            let iconColor = '#0ea5e9';
            let iconBg = 'rgba(14, 165, 233, 0.08)';
            let ActionIcon = PlusCircle;

            if (isCreate) {
              iconColor = '#22c55e';
              iconBg = 'rgba(34, 197, 94, 0.08)';
              ActionIcon = PlusCircle;
            } else if (isDelete) {
              iconColor = '#ef4444';
              iconBg = 'rgba(239, 68, 68, 0.08)';
              ActionIcon = MinusCircle;
            } else if (isEdit) {
              iconColor = '#eab308';
              iconBg = 'rgba(234, 179, 8, 0.08)';
              ActionIcon = Edit3;
            } else if (isCreateBatch) {
              iconColor = '#8b5cf6';
              iconBg = 'rgba(139, 92, 246, 0.08)';
              ActionIcon = Layers;
            } else if (isDeleteBatch) {
              iconColor = '#ef4444';
              iconBg = 'rgba(239, 68, 68, 0.08)';
              ActionIcon = Layers;
            }

            const hasDetails = !!(
              (isCreate && rec.details && (rec.details.validity || rec.details.limitMB > 0 || rec.details.revenue > 0)) ||
              (isEdit && rec.details?.changes && Object.keys(rec.details.changes).length > 0) ||
              (isCreateBatch && rec.details) ||
              (isDeleteBatch && rec.details?.pins && rec.details.pins.length > 0)
            );

            const isExpanded = !!expandedIds[rec.id];

            return (
              <div 
                key={rec.id} 
                className="list-item-card" 
                onClick={hasDetails ? () => toggleExpand(rec.id) : undefined}
                style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  padding: '12px 14px',
                  cursor: hasDetails ? 'pointer' : 'default',
                  userSelect: 'none'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', width: '100%' }}>
                  {/* Icon Column */}
                  <div style={{ 
                    width: '32px', 
                    height: '32px', 
                    borderRadius: '6px', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    marginRight: '12px', 
                    backgroundColor: iconBg, 
                    display: 'flex',
                    flexShrink: 0,
                    marginTop: '2px'
                  }}>
                    <ActionIcon size={16} color={iconColor} />
                  </div>

                  {/* Details Column */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '4px' }}>
                      <span style={{ color: 'var(--foreground)', fontSize: '13px', fontWeight: '700' }}>
                        {actionText}: <span style={{ color: 'var(--primary)' }}>{displayName}</span>
                      </span>
                      
                      {/* Timestamp */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--text-muted)', fontSize: '10px', fontFamily: 'monospace' }}>
                        <Clock size={10} />
                        <span>{timeFormatted}</span>
                      </div>
                    </div>

                    {/* Operator Info */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)', fontSize: '10px' }}>
                      <User size={10} />
                      <span>Operator: <strong style={{ color: 'var(--foreground)', fontWeight: '500' }}>{rec.operator || 'System'}</strong></span>
                    </div>
                  </div>

                  {/* Chevron Right Side Toggle Indicator */}
                  <div style={{ 
                    alignSelf: 'center', 
                    marginLeft: '12px', 
                    color: isExpanded ? 'var(--primary)' : 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'transform 0.2s ease',
                    transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                    flexShrink: 0,
                    width: '16px',
                    visibility: hasDetails ? 'visible' : 'hidden'
                  }}>
                    <ChevronDown size={16} />
                  </div>
                </div>

                {/* Collapsible Panel */}
                {hasDetails && isExpanded && (
                  <div 
                    onClick={(e) => e.stopPropagation()} // prevent clicking child details toggling the card
                    style={{ 
                      marginTop: '10px',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid var(--glass-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      width: '100%'
                    }}
                  >
                    {/* Create Profile Config Details */}
                    {isCreate && rec.details && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {rec.details.validity && (
                          <div style={{ display: 'flex', alignItems: 'center', padding: '1px 5px', borderRadius: '4px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'var(--secondary)', borderColor: 'var(--glass-border)' }}>
                            <Calendar size={8} color="var(--text-muted)" style={{ marginRight: '2px' }} />
                            <span style={{ color: 'var(--text-muted)', fontSize: '8px', fontWeight: '600' }}>{rec.details.validity}</span>
                          </div>
                        )}

                        {rec.details.limitMB > 0 && (
                          <div style={{ display: 'flex', alignItems: 'center', padding: '1px 5px', borderRadius: '4px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'var(--secondary)', borderColor: 'var(--glass-border)' }}>
                            <Tag size={8} color="var(--text-muted)" style={{ marginRight: '2px' }} />
                            <span style={{ color: 'var(--text-muted)', fontSize: '8px', fontWeight: '600' }}>{rec.details.limitMB} MB</span>
                          </div>
                        )}

                        {rec.details.revenue > 0 && (
                          <div style={{ display: 'flex', alignItems: 'center', padding: '1px 5px', borderRadius: '4px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'rgba(34,197,94,0.06)', borderColor: 'rgba(34,197,94,0.12)' }}>
                            <DollarSign size={8} color="#22c55e" style={{ marginRight: '1px' }} />
                            <span style={{ color: '#22c55e', fontSize: '8px', fontWeight: '700' }}>{rec.details.revenue} Price</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Edit Profile Configuration Changes */}
                    {isEdit && rec.details?.changes && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '10px', color: 'var(--text-muted)' }}>
                        {Object.entries(rec.details.changes).map(([field, val]: any) => {
                          let fieldName = field;
                          if (field === 'printLabel') fieldName = 'Print Label';
                          if (field === 'revenue') fieldName = 'Price';
                          
                          return (
                            <div key={field} style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: '600', textTransform: 'capitalize' }}>{fieldName}:</span>
                              <span style={{ textDecoration: 'line-through', opacity: 0.6 }}>{val.from || 'none'}</span>
                              <span style={{ color: 'var(--primary)', fontWeight: '600' }}>→</span>
                              <span style={{ color: 'var(--foreground)', fontWeight: '600' }}>{val.to || 'none'}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Create Batch configuration details */}
                    {(isCreateBatch || isDeleteBatch) && rec.details && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {rec.details.count && (
                          <div style={{ display: 'flex', alignItems: 'center', padding: '1px 5px', borderRadius: '4px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'var(--secondary)', borderColor: 'var(--glass-border)' }}>
                            <span style={{ color: 'var(--text-muted)', fontSize: '8px', fontWeight: '600' }}>Count: {rec.details.count}</span>
                          </div>
                        )}
                        
                        {isCreateBatch && rec.details.profile && (
                          <div style={{ display: 'flex', alignItems: 'center', padding: '1px 5px', borderRadius: '4px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'rgba(139,92,246,0.06)', borderColor: 'rgba(139,92,246,0.12)' }}>
                            <span style={{ color: '#8b5cf6', fontSize: '8px', fontWeight: '700' }}>Profile: {rec.details.profile}</span>
                          </div>
                        )}

                        {isCreateBatch && rec.details.limitBytesTotal > 0 && (
                          <div style={{ display: 'flex', alignItems: 'center', padding: '1px 5px', borderRadius: '4px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'var(--secondary)', borderColor: 'var(--glass-border)' }}>
                            <span style={{ color: 'var(--text-muted)', fontSize: '8px', fontWeight: '600' }}>
                              Limit: {Math.round(rec.details.limitBytesTotal / (1024 * 1024))} MB
                            </span>
                          </div>
                        )}

                        {isCreateBatch && rec.details.comment && (
                          <div style={{ display: 'flex', alignItems: 'center', padding: '1px 5px', borderRadius: '4px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'var(--secondary)', borderColor: 'var(--glass-border)' }}>
                            <span style={{ color: 'var(--text-muted)', fontSize: '8px', fontWeight: '600' }}>Comment: {rec.details.comment}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Batch Pins List */}
                    {isDeleteBatch && rec.details?.pins && (
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                        <strong style={{ color: 'var(--foreground)' }}>Deleted PINs:</strong>{' '}
                        {rec.details.pins.slice(0, 16).join(', ')}
                        {rec.details.pins.length > 16 ? `... (+${rec.details.pins.length - 16} more)` : ''}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ==========================================
// 4. MAIN PAGE CONTAINER
// ==========================================
export default function RecordsPage() {
  const presenter = useRecordsPresenter();
  return <RecordsView presenter={presenter} />;
}
