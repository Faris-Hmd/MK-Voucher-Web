"use client";

import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { fetchRecordsAPI } from '@/api';
import { 
  Search, RefreshCw, User, Clock, Plus, Trash2, Edit2, 
  Tag, DollarSign, Calendar, Layers, ChevronDown, 
  XCircle, Download, ArrowRight, ClipboardList
} from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useLanguage } from '@/context/LanguageContext';

// ==========================================
// 1. PRESENTER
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
    onRefresh,
    routerId
  };
}

// ==========================================
// 2. VIEW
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

  const { t, isRtl } = useLanguage();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  if (isLoading && records.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <LoadingSpinner message={isRtl ? 'جاري تحميل سجل العمليات...' : 'Loading audit records...'} />
      </div>
    );
  }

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
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      
      {/* Non-blocking top loading spinner to align with other screens */}


      {/* Header section - Unified with other views */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          AUDIT LOGS ({records.length})
        </h2>
        <button 
          onClick={onRefresh} 
          disabled={isLoading || isValidating} 
          style={{ padding: '4px', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
        >
          {isValidating ? (
            <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} />
          ) : (
            <RefreshCw size={16} color="var(--primary)" />
          )}
        </button>
      </div>

      {/* Search Bar & Dropdown - Placed side-by-side with no extra container wrapper */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
        {/* Search Field */}
        <div style={{ flex: 2, minWidth: '240px', display: 'flex', alignItems: 'center', backgroundColor: 'var(--card-bg)', borderRadius: '10px', borderWidth: '1.2px', borderStyle: 'solid', borderColor: 'var(--glass-border)', padding: '0 10px', height: '38px' }}>
          <Search size={16} color="var(--text-muted)" style={{ marginRight: '6px' }} />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by profile, operator, action..."
            style={{ flex: 1, fontSize: '12px', color: 'var(--foreground)', background: 'transparent', border: 'none', outline: 'none' }}
          />
          {searchTerm.length > 0 && (
            <button onClick={() => setSearchTerm('')} style={{ display: 'flex', background: 'none', border: 'none', cursor: 'pointer' }}>
              <XCircle size={16} color="var(--text-muted)" />
            </button>
          )}
        </div>

        {/* Dropdown Action Filter */}
        <div style={{ flex: 1, minWidth: '180px', position: 'relative' }}>
          <button
            onClick={() => setIsFilterDropdownOpen(!isFilterDropdownOpen)}
            style={{
              width: '100%',
              height: '38px',
              padding: '0 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--card-bg)',
              border: '1.2px solid var(--glass-border)',
              color: 'var(--foreground)',
              fontSize: '12px',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              outline: 'none'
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
              <div 
                onClick={() => setIsFilterDropdownOpen(false)}
                style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999 }}
              />
              <div style={{
                position: 'absolute',
                top: '42px',
                left: 0,
                right: 0,
                backgroundColor: 'rgba(30, 41, 59, 0.95)',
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
                  { id: 'CREATE_PROFILE', label: 'Created Profiles' },
                  { id: 'EDIT_PROFILE', label: 'Modified Profiles' },
                  { id: 'DELETE_PROFILE', label: 'Deleted Profiles' },
                  { id: 'CREATE_BATCH', label: 'Created Batches' },
                  { id: 'DELETE_BATCH', label: 'Deleted Batches' }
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
                        backgroundColor: isSelected ? 'rgba(14, 165, 233, 0.12)' : 'transparent',
                        color: isSelected ? 'var(--primary)' : 'var(--text-muted)',
                        fontSize: '12px',
                        fontWeight: isSelected ? '700' : '500',
                        textAlign: 'left',
                        cursor: 'pointer',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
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

      {/* Audit Log Cards List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {isLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
            <div className="spinner" style={{ width: '20px', height: '20px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent', marginBottom: '10px' }} />
            <span style={{ fontSize: '12px' }}>Loading audit records...</span>
          </div>
        ) : error ? (
          <div style={{ padding: '20px', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.15)', backgroundColor: 'rgba(239, 68, 68, 0.05)', color: '#ef4444', fontSize: '12px', textAlign: 'center' }}>
            Failed to load audit logs. Please try again.
          </div>
        ) : records.length === 0 ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', borderRadius: '12px', border: '1.2px dashed var(--glass-border)', backgroundColor: 'var(--card-bg)' }}>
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
            if (isCreateBatch) actionText = 'Created Batch';
            if (isDeleteBatch) actionText = 'Deleted Batch';

            let displayName = rec.details?.name || 'Unknown';
            if (isCreateBatch || isDeleteBatch) {
              displayName = `${rec.details?.count || 0} Vouchers`;
            }

            const timeFormatted = formatDate(rec.timestamp);

            let iconColor = '#0ea5e9';
            let iconBg = 'rgba(14, 165, 233, 0.08)';
            let ActionIcon = Plus;

            if (isCreate) {
              iconColor = '#22c55e';
              iconBg = 'rgba(34, 197, 94, 0.08)';
              ActionIcon = Plus;
            } else if (isDelete) {
              iconColor = '#ef4444';
              iconBg = 'rgba(239, 68, 68, 0.08)';
              ActionIcon = Trash2;
            } else if (isEdit) {
              iconColor = '#eab308';
              iconBg = 'rgba(234, 179, 8, 0.08)';
              ActionIcon = Edit2;
            } else if (isCreateBatch) {
              iconColor = '#8b5cf6';
              iconBg = 'rgba(139, 92, 246, 0.08)';
              ActionIcon = Layers;
            } else if (isDeleteBatch) {
              iconColor = '#ef4444';
              iconBg = 'rgba(239, 68, 68, 0.08)';
              ActionIcon = Trash2;
            }

            const hasDetails = !!(
              (isCreate && rec.details && (rec.details.validity || rec.details.limitMB > 0 || rec.details.revenue > 0)) ||
              (isEdit && rec.details?.changes && Object.keys(rec.details.changes).length > 0) ||
              (isCreateBatch && rec.details) ||
              (isDeleteBatch && rec.details?.pins && rec.details.pins.length > 0)
            );

            const isExpanded = !!expandedIds[rec.id];

            return (
              <div key={rec.id} style={{ display: 'flex', flexDirection: 'column' }}>
                <div 
                  className="user-card-compact" 
                  onClick={hasDetails ? () => toggleExpand(rec.id) : undefined}
                  style={{ 
                    cursor: hasDetails ? 'pointer' : 'default',
                    minHeight: '58px',
                    marginBottom: (hasDetails && isExpanded) ? '0' : '6px',
                    borderBottomLeftRadius: (hasDetails && isExpanded) ? '0' : '8px',
                    borderBottomRightRadius: (hasDetails && isExpanded) ? '0' : '8px'
                  }}
                >
                  {/* Column 1: Icon */}
                  <div className="user-col-icon" style={{ backgroundColor: iconBg }}>
                    <ActionIcon size={14} color={iconColor} />
                  </div>

                  {/* Column 2: Operation & Target */}
                  <div className="user-col-info user-col-info-expanded">
                    <span className="user-name" style={{ fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>
                      {actionText}: <span style={{ color: 'var(--primary)' }}>{displayName}</span>
                    </span>
                  </div>

                  {/* Column 3: Operator (Actor) */}
                  <div className="user-col-profile">
                    <span className="audit-badge-profile" style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      whiteSpace: 'nowrap',
                      backgroundColor: 'var(--badge-purple-bg)',
                      color: 'var(--badge-purple-text)',
                      border: '1px solid var(--badge-purple-border)',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontSize: '10px',
                      fontWeight: '700'
                    }}>
                      <User size={10} color="var(--badge-purple-text)" />
                      {rec.operator || 'System'}
                    </span>
                  </div>

                  {/* Column 4: Timestamp */}
                  <div className="user-col-time">
                    <span className="audit-badge-time" style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      whiteSpace: 'nowrap',
                      backgroundColor: 'var(--badge-grey-bg)',
                      color: 'var(--badge-grey-text)',
                      border: '1px solid var(--badge-grey-border)',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontSize: '10px',
                      fontWeight: '700'
                    }}>
                      <Clock size={10} color="var(--badge-grey-text)" />
                      {timeFormatted}
                    </span>
                  </div>

                  {/* Column 5: Expand chevron indicator */}
                  <div className="user-col-action">
                    {hasDetails && (
                      <button 
                        className="info-btn"
                        style={{ 
                          transform: isExpanded ? 'rotate(180deg)' : 'none', 
                          transition: 'transform 0.25s',
                          cursor: 'pointer'
                        }}
                      >
                        <ChevronDown size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Collapsible Panel - Clean Drawer alignment under the card */}
                {hasDetails && isExpanded && (
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    style={{ 
                      padding: '12px 16px',
                      borderBottomLeftRadius: '8px',
                      borderBottomRightRadius: '8px',
                      backgroundColor: 'rgba(255, 255, 255, 0.01)',
                      borderLeft: '1.2px solid var(--glass-border)',
                      borderRight: '1.2px solid var(--glass-border)',
                      borderBottom: '1.2px solid var(--glass-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      width: '100%',
                      marginBottom: '8px'
                    }}
                  >
                    {/* Create Profile Details */}
                    {isCreate && rec.details && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {rec.details.validity && (
                          <span className="audit-badge-time" style={{ backgroundColor: 'rgba(59,130,246,0.06)', color: 'var(--primary)', borderColor: 'rgba(59,130,246,0.12)', display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '9px', padding: '2px 6px', borderRadius: '4px' }}>
                            <Clock size={10} color="var(--primary)" />
                            {rec.details.validity} Validity
                          </span>
                        )}
                        {rec.details.limitMB > 0 && (
                          <span className="audit-badge-time" style={{ backgroundColor: 'rgba(34,197,94,0.06)', color: '#22c55e', borderColor: 'rgba(34,197,94,0.12)', display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '9px', padding: '2px 6px', borderRadius: '4px' }}>
                            <Download size={10} color="#22c55e" />
                            {rec.details.limitMB} MB Limit
                          </span>
                        )}
                        {rec.details.revenue > 0 && (
                          <span style={{ fontSize: '9px', fontWeight: '700', backgroundColor: 'rgba(34,197,94,0.12)', color: '#22c55e', padding: '2px 6px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap' }}>
                            ${rec.details.revenue} Revenue
                          </span>
                        )}
                      </div>
                    )}

                    {/* Edit Profile Configuration Changes */}
                    {isEdit && rec.details?.changes && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: 'var(--text-muted)' }}>
                        {Object.entries(rec.details.changes).map(([field, val]: any) => {
                          let fieldName = field;
                          if (field === 'printLabel') fieldName = 'Print Label';
                          if (field === 'revenue') fieldName = 'Price';
                          
                          return (
                            <div key={field} style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: '700', textTransform: 'capitalize', color: 'var(--foreground)' }}>{fieldName}:</span>
                              <span style={{ textDecoration: 'line-through', opacity: 0.5 }}>{val.from || 'none'}</span>
                              <ArrowRight size={10} color="var(--primary)" />
                              <span style={{ color: 'var(--primary)', fontWeight: '700' }}>{val.to || 'none'}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Create Batch details */}
                    {(isCreateBatch || isDeleteBatch) && rec.details && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {rec.details.count && (
                          <span className="audit-badge-profile" style={{
                            fontSize: '9px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--badge-purple-bg)',
                            color: 'var(--badge-purple-text)',
                            border: '1px solid var(--badge-purple-border)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            fontWeight: '700'
                          }}>
                            Count: {rec.details.count}
                          </span>
                        )}
                        {isCreateBatch && rec.details.profile && (
                          <span style={{ fontSize: '9px', fontWeight: '700', backgroundColor: 'rgba(139,92,246,0.12)', color: '#8b5cf6', padding: '2px 6px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center' }}>
                            Profile: {rec.details.profile}
                          </span>
                        )}
                        {isCreateBatch && rec.details.limitBytesTotal > 0 && (
                          <span className="audit-badge-time" style={{ backgroundColor: 'rgba(34,197,94,0.06)', color: '#22c55e', borderColor: 'rgba(34,197,94,0.12)', display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '9px', padding: '2px 6px', borderRadius: '4px' }}>
                            <Download size={10} color="#22c55e" />
                            Limit: {Math.round(rec.details.limitBytesTotal / (1024 * 1024))} MB
                          </span>
                        )}
                        {rec.details.comment && (
                          <span className="audit-badge-profile" style={{
                            fontSize: '9px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--badge-purple-bg)',
                            color: 'var(--badge-purple-text)',
                            border: '1px solid var(--badge-purple-border)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            fontWeight: '700'
                          }}>
                            Comment: {rec.details.comment}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Batch Pins List */}
                    {isDeleteBatch && rec.details?.pins && (
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.4 }}>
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
// 3. MAIN PAGE CONTAINER
// ==========================================
export default function RecordsPage() {
  const presenter = useRecordsPresenter();
  if (!presenter.routerId) return null;
  return <RecordsView presenter={presenter} />;
}
