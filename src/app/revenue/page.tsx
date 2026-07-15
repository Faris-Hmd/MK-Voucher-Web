"use client";

import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { fetchRevenueStatsAPI, RevenueStatsPayload } from '@/api';
import { useModal } from '@/context/ModalContext';
import { 
  TrendingUp, 
  Calendar, 
  BarChart2, 
  RefreshCcw, 
  Tag, 
  Ticket, 
  ChevronLeft, 
  ChevronRight, 
  DollarSign, 
  HelpCircle,
  Database,
  ArrowRight
} from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useLanguage } from '@/context/LanguageContext';

export default function RevenuePage() {
  const { t, isRtl } = useLanguage();
  const { showAlert } = useModal();
  const [routerId, setRouterId] = useState<string>('');
  const [groupPeriod, setGroupPeriod] = useState<'week' | 'month'>('week');
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(null);
  
  // Date filter states
  const [datePreset, setDatePreset] = useState<'all' | '7d' | '30d' | 'thisMonth' | 'custom'>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Chart hover states
  const [hoveredTrendIndex, setHoveredTrendIndex] = useState<number | null>(null);
  const [trendTooltipPos, setTrendTooltipPos] = useState({ x: 0, y: 0 });

  const [hoveredDailyIndex, setHoveredDailyIndex] = useState<number | null>(null);
  const [dailyTooltipPos, setDailyTooltipPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || 'default');
    }
  }, []);

  // Update dates on preset selection
  useEffect(() => {
    if (datePreset === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (datePreset === '7d') {
      const start = new Date();
      start.setDate(start.getDate() - 7);
      const end = new Date();
      setStartDate(start.toISOString().split('T')[0]);
      setEndDate(end.toISOString().split('T')[0]);
    } else if (datePreset === '30d') {
      const start = new Date();
      start.setDate(start.getDate() - 30);
      const end = new Date();
      setStartDate(start.toISOString().split('T')[0]);
      setEndDate(end.toISOString().split('T')[0]);
    } else if (datePreset === 'thisMonth') {
      const start = new Date();
      start.setDate(1);
      const end = new Date();
      setStartDate(start.toISOString().split('T')[0]);
      setEndDate(end.toISOString().split('T')[0]);
    }
  }, [datePreset]);

  // Reset selected day details index when range changes
  useEffect(() => {
    setSelectedDayIndex(null);
  }, [routerId, startDate, endDate]);

  const { data: stats, error, mutate, isValidating } = useSWR<RevenueStatsPayload>(
    routerId ? ['revenue-stats', routerId, startDate, endDate] : null,
    () => fetchRevenueStatsAPI(startDate, endDate),
    {
      revalidateOnFocus: true,
      dedupingInterval: 10000,
    }
  );

  const isLoading = !stats && !error;

  const trendData = stats ? (groupPeriod === 'week' ? stats.weekly : stats.monthly) : [];
  const dailyData = stats?.daily || [];
  const profileData = stats?.profiles || [];

  // Custom Bar Chart Render Function (Weekly / Monthly Grouping)
  const renderTrendBarChart = () => {
    if (trendData.length === 0) {
      return (
        <div style={{ height: '200px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', gap: '8px' }}>
          <BarChart2 size={32} style={{ opacity: 0.5 }} />
          <span style={{ fontSize: '12px' }}>{isRtl ? 'لم يتم العثور على سجلات اتجاه الإيرادات' : 'No revenue trend logs found'}</span>
        </div>
      );
    }

    const width = 600;
    const height = 220;
    const paddingLeft = 45;
    const paddingRight = 15;
    const paddingTop = 20;
    const paddingBottom = 40;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const maxVal = Math.max(...trendData.map(d => d.revenue), 10);
    const maxValRounded = Math.ceil(maxVal / 10) * 10;
    const stepWidth = chartWidth / trendData.length;
    const barWidth = Math.max(12, stepWidth * 0.55);
    const barSpacing = stepWidth * 0.45;

    return (
      <div style={{ position: 'relative', width: '100%' }}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="auto" style={{ overflow: 'visible' }}>
          <defs>
            <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" />
              <stop offset="100%" stopColor="rgba(var(--primary-rgb), 0.35)" />
            </linearGradient>
            <linearGradient id="trendHoverGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.85" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {Array.from({ length: 5 }).map((_, i) => {
            const ratio = i / 4;
            const y = chartHeight - ratio * chartHeight + paddingTop;
            const val = Math.round(ratio * maxValRounded);
            return (
              <g key={i}>
                <line 
                  x1={paddingLeft} 
                  y1={y} 
                  x2={width - paddingRight} 
                  y2={y} 
                  stroke="var(--glass-border)" 
                  strokeDasharray="4 4" 
                />
                <text 
                  x={paddingLeft - 8} 
                  y={y + 3} 
                  textAnchor="end" 
                  fontSize="9px" 
                  fill="var(--text-muted)"
                  fontFamily="monospace"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {trendData.map((d, idx) => {
            const ratio = d.revenue / maxValRounded;
            const barHeight = ratio * chartHeight;
            const x = paddingLeft + idx * stepWidth + barSpacing / 2;
            const y = chartHeight - barHeight + paddingTop;

            return (
              <g key={idx}>
                {/* Actual Bar */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={Math.max(3, barHeight)}
                  rx="3"
                  fill={hoveredTrendIndex === idx ? "url(#trendHoverGradient)" : "url(#trendGradient)"}
                  style={{ transition: 'all 0.15s ease', cursor: 'pointer' }}
                  onMouseEnter={() => {
                    setHoveredTrendIndex(idx);
                    setTrendTooltipPos({
                      x: x + barWidth / 2,
                      y: y - 8
                    });
                  }}
                  onMouseLeave={() => setHoveredTrendIndex(null)}
                />
                {/* X Labels */}
                {(trendData.length < 15 || idx % Math.ceil(trendData.length / 10) === 0) && (
                  <text
                    x={x + barWidth / 2}
                    y={height - paddingBottom + 16}
                    textAnchor="middle"
                    fontSize="9px"
                    fill="var(--text-muted)"
                    style={{ fontWeight: '500' }}
                  >
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
 
        {/* Floating Tooltip */}
        {hoveredTrendIndex !== null && trendData[hoveredTrendIndex] && (
          <div style={{
            position: 'absolute',
            left: `${(trendTooltipPos.x / width) * 100}%`,
            top: `${(trendTooltipPos.y / height) * 100}%`,
            transform: hoveredTrendIndex / (trendData.length - 1 || 1) < 0.2
              ? 'translate(0%, -100%)'
              : hoveredTrendIndex / (trendData.length - 1 || 1) > 0.8
                ? 'translate(-100%, -100%)'
                : 'translate(-50%, -100%)',
            backgroundColor: 'var(--glass-bg)',
            backdropFilter: 'blur(16px)',
            border: '1px solid var(--glass-border)',
            borderRadius: '10px',
            padding: '8px 12px',
            zIndex: 10,
            pointerEvents: 'none',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
            minWidth: '130px'
          }}>
            <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {trendData[hoveredTrendIndex].label}
            </span>
            <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--foreground)' }}>
              {trendData[hoveredTrendIndex].revenue.toLocaleString()} SDG
            </span>
            <span style={{ fontSize: '10px', color: 'var(--primary)', fontWeight: '600' }}>
              {trendData[hoveredTrendIndex].count} {isRtl ? 'كرت' : (trendData[hoveredTrendIndex].count !== 1 ? 'Vouchers' : 'Voucher')}
            </span>
          </div>
        )}
      </div>
    );
  };

  // Custom Line/Area Chart Render Function (Daily Stats - Last 30 Days)
  const renderDailyAreaChart = () => {
    if (dailyData.length === 0) {
      return (
        <div style={{ height: '180px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', gap: '8px' }}>
          <TrendingUp size={32} style={{ opacity: 0.5 }} />
          <span style={{ fontSize: '12px' }}>{isRtl ? 'لم يتم العثور على سجلات الدخل اليومي' : 'No daily income logs found'}</span>
        </div>
      );
    }

    const width = 600;
    const height = 180;
    const paddingLeft = 45;
    const paddingRight = 15;
    const paddingTop = 15;
    const paddingBottom = 30;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const maxVal = Math.max(...dailyData.map(d => d.revenue), 10);
    const maxValRounded = Math.ceil(maxVal / 5) * 5;

    const points = dailyData.map((d, idx) => {
      const ratioX = idx / (dailyData.length - 1 || 1);
      const ratioY = d.revenue / maxValRounded;
      const x = paddingLeft + ratioX * chartWidth;
      const y = chartHeight - ratioY * chartHeight + paddingTop;
      return { x, y, data: d, idx };
    });

    let linePath = '';
    if (points.length > 0) {
      linePath = `M ${points[0].x} ${points[0].y} ` + points.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ');
    }

    let areaPath = '';
    if (points.length > 0) {
      areaPath = `${linePath} L ${points[points.length - 1].x} ${chartHeight + paddingTop} L ${points[0].x} ${chartHeight + paddingTop} Z`;
    }

    return (
      <div style={{ position: 'relative', width: '100%' }}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="auto" style={{ overflow: 'visible' }}>
          <defs>
            <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.00" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {Array.from({ length: 4 }).map((_, i) => {
            const ratio = i / 3;
            const y = chartHeight - ratio * chartHeight + paddingTop;
            const val = Math.round(ratio * maxValRounded);
            return (
              <g key={i}>
                <line 
                  x1={paddingLeft} 
                  y1={y} 
                  x2={width - paddingRight} 
                  y2={y} 
                  stroke="var(--glass-border)" 
                  strokeDasharray="4 4" 
                />
                <text 
                  x={paddingLeft - 8} 
                  y={y + 3} 
                  textAnchor="end" 
                  fontSize="9px" 
                  fill="var(--text-muted)"
                  fontFamily="monospace"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Area fill */}
          {areaPath && (
            <path d={areaPath} fill="url(#areaGradient)" />
          )}

          {/* Line */}
          {linePath && (
            <path d={linePath} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          )}

          {/* Hover points & triggers */}
          {points.map((p, idx) => {
            const isHovered = hoveredDailyIndex === idx;
            const dateParts = p.data.date.split('-');
            let shortLabel = p.data.date;
            if (dateParts.length === 3) {
              const [y, m, d] = dateParts.map(Number);
              const date = new Date(y, m - 1, d);
              const dayName = date.toLocaleDateString(isRtl ? 'ar-EG' : 'en-US', { weekday: 'short' });
              shortLabel = `${dayName} ${dateParts[1]}/${dateParts[2]}`;
            }

            return (
              <g key={idx}>
                {/* Invisible hover trigger */}
                <rect
                  x={p.x - (chartWidth / (dailyData.length - 1 || 1)) / 2}
                  y={paddingTop}
                  width={chartWidth / (dailyData.length - 1 || 1)}
                  height={chartHeight}
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => {
                    setHoveredDailyIndex(idx);
                    setDailyTooltipPos({ x: p.x, y: p.y - 8 });
                  }}
                  onMouseLeave={() => setHoveredDailyIndex(null)}
                  onClick={() => setSelectedDayIndex(idx)}
                />

                {/* Highlight Dot */}
                {isHovered && (
                  <>
                    <circle cx={p.x} cy={p.y} r="6" fill="var(--primary)" opacity="0.3" />
                    <circle cx={p.x} cy={p.y} r="3" fill="var(--primary)" stroke="#fff" strokeWidth="1" />
                  </>
                )}

                {/* X labels (spaced) */}
                {(dailyData.length < 15 || idx % Math.ceil(dailyData.length / 7) === 0) && (
                  <text
                    x={p.x}
                    y={height - paddingBottom + 14}
                    textAnchor="middle"
                    fontSize="8.5px"
                    fill="var(--text-muted)"
                  >
                    {shortLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {hoveredDailyIndex !== null && dailyData[hoveredDailyIndex] && (
          <div style={{
            position: 'absolute',
            left: `${(dailyTooltipPos.x / width) * 100}%`,
            top: `${(dailyTooltipPos.y / height) * 100}%`,
            transform: hoveredDailyIndex / (dailyData.length - 1 || 1) < 0.15
              ? 'translate(0%, -100%)'
              : hoveredDailyIndex / (dailyData.length - 1 || 1) > 0.85
                ? 'translate(-100%, -100%)'
                : 'translate(-50%, -100%)',
            backgroundColor: 'var(--glass-bg)',
            backdropFilter: 'blur(16px)',
            border: '1px solid var(--glass-border)',
            borderRadius: '10px',
            padding: '8px 12px',
            zIndex: 10,
            pointerEvents: 'none',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
            minWidth: '130px'
          }}>
            <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: '700' }}>
              {(() => {
                const dateStr = dailyData[hoveredDailyIndex].date;
                const parts = dateStr.split('-');
                if (parts.length === 3) {
                  const [y, m, d] = parts.map(Number);
                  const date = new Date(y, m - 1, d);
                  const dayName = date.toLocaleDateString(isRtl ? 'ar-EG' : 'en-US', { weekday: 'long' });
                  return `${dayName}، ${dateStr}`;
                }
                return dateStr;
              })()}
            </span>
            <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--foreground)' }}>
              {dailyData[hoveredDailyIndex].revenue.toLocaleString()} SDG
            </span>
            <span style={{ fontSize: '10px', color: 'var(--primary)', fontWeight: '600' }}>
              {dailyData[hoveredDailyIndex].count} {isRtl ? 'كرت' : (dailyData[hoveredDailyIndex].count !== 1 ? 'Vouchers' : 'Voucher')}
            </span>
            {Object.keys(dailyData[hoveredDailyIndex].profiles).length > 0 && (
              <div style={{
                marginTop: '4px',
                paddingTop: '4px',
                borderTop: '1px dashed var(--glass-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '2px'
              }}>
                {Object.entries(dailyData[hoveredDailyIndex].profiles).map(([profile, details]) => {
                  const count = typeof details === 'object' && details !== null ? details.count : (details as unknown as number);
                  const revenue = typeof details === 'object' && details !== null ? details.revenue : 0;
                  return (
                    <span key={profile} style={{ fontSize: '9.5px', color: 'var(--text-muted)' }}>
                      <bdi style={{ color: 'var(--foreground)', fontWeight: '600' }}>{profile}</bdi>: <strong style={{ color: 'var(--foreground)' }}>{count}</strong>
                      {revenue > 0 && (
                        <span style={{ color: 'var(--primary)', fontWeight: '700', marginLeft: '4px' }}>
                          ({revenue.toLocaleString()} SDG)
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '32px' }}>
      {(isLoading || isValidating) && <LoadingSpinner overlay message={isRtl ? 'جاري حساب إحصائيات الإيرادات...' : 'Calculating revenue analytics...'} />}

      {/* Screen Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
          {isRtl ? 'لوحة الإيرادات' : 'Revenue Dashboard'}
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {stats && (
            <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--foreground)', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Calendar size={12} color="var(--primary)" />
              <span>
                {datePreset === 'all' ? (isRtl ? 'كل الوقت' : 'All Time') : `${startDate || '...'} ${isRtl ? 'إلى' : 'to'} ${endDate || '...'}`}
              </span>
            </span>
          )}
          <button 
            onClick={() => mutate()} 
            disabled={isLoading || isValidating} 
            title={isRtl ? 'تحديث البيانات' : 'Refresh Data'}
            style={{ 
              padding: '6px', 
              borderRadius: '8px', 
              backgroundColor: 'rgba(var(--primary-rgb), 0.05)', 
              border: '1px solid var(--glass-border)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background-color 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--secondary)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(var(--primary-rgb), 0.05)'}
          >
            {isValidating ? (
              <div className="spinner" style={{ width: '14px', height: '14px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} />
            ) : (
              <RefreshCcw size={14} color="var(--primary)" />
            )}
          </button>
        </div>
      </div>

      {/* Date Filter Bar */}
      <div className="glass-card" style={{ 
        padding: '12px 16px', 
        borderRadius: '12px', 
        marginBottom: '20px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Calendar size={13} color="var(--primary)" /> {isRtl ? 'تصفية الفترة:' : 'Filter Period:'}
          </span>
          <div style={{ 
            display: 'flex', 
            backgroundColor: 'rgba(var(--primary-rgb), 0.05)', 
            border: '1px solid var(--glass-border)',
            borderRadius: '8px', 
            padding: '2px' 
          }}>
            {(['all', '7d', '30d', 'thisMonth', 'custom'] as const).map((preset) => {
              const label = preset === 'all' ? (isRtl ? 'كل الوقت' : 'All Time') 
                          : preset === '7d' ? (isRtl ? '٧ أيام' : '7 Days') 
                          : preset === '30d' ? (isRtl ? '٣٠ يوماً' : '30 Days') 
                          : preset === 'thisMonth' ? (isRtl ? 'هذا الشهر' : 'This Month') 
                          : (isRtl ? 'مخصص' : 'Custom');
              const active = datePreset === preset;
              return (
                <button
                  key={preset}
                  onClick={() => setDatePreset(preset)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: '600',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: active ? 'var(--primary)' : 'transparent',
                    color: active ? '#fff' : 'var(--text-muted)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {datePreset === 'custom' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{isRtl ? 'من:' : 'From:'}</span>
              <input 
                type="date" 
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{
                  backgroundColor: 'var(--secondary)',
                  border: '1px solid var(--glass-border)',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  fontSize: '11px',
                  color: 'var(--foreground)',
                  outline: 'none'
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{isRtl ? 'إلى:' : 'To:'}</span>
              <input 
                type="date" 
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{
                  backgroundColor: 'var(--secondary)',
                  border: '1px solid var(--glass-border)',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  fontSize: '11px',
                  color: 'var(--foreground)',
                  outline: 'none'
                }}
              />
            </div>
          </div>
        )}
      </div>

      {error ? (
        <div style={{ padding: '24px', textAlign: 'center', backgroundColor: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '12px', marginTop: '20px' }}>
          <p style={{ color: '#ef4444', fontSize: '13px', margin: 0 }}>{isRtl ? 'فشل في مزامنة قاعدة بيانات الإيرادات. يرجى إعادة المحاولة.' : 'Failed to sync revenue database. Please retry.'}</p>
        </div>
      ) : stats ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Key Metrics Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
            
            {/* Metric 1: Total Revenue */}
            <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', borderRadius: '12px' }}>
              <span style={{ fontSize: '10px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                {isRtl ? 'إجمالي الإيرادات' : 'Total Revenue'}
              </span>
              <span style={{ fontSize: '20px', fontWeight: '800', color: 'var(--foreground)', fontFamily: 'monospace' }}>
                {stats.totalRevenue.toLocaleString()} <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>SDG</span>
              </span>
              <span style={{ fontSize: '10px', color: '#22c55e', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '2px', marginTop: '2px' }}>
                <TrendingUp size={12} />
                <span>{isRtl ? 'تراكمي لجميع الأوقات' : 'All time accumulated'}</span>
              </span>
            </div>

            {/* Metric 2: Total Vouchers */}
            <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', borderRadius: '12px' }}>
              <span style={{ fontSize: '10px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                {isRtl ? 'الكروت المسجلة' : 'Vouchers Logged'}
              </span>
              <span style={{ fontSize: '20px', fontWeight: '800', color: 'var(--foreground)', fontFamily: 'monospace' }}>
                {stats.totalVouchers}
              </span>
              <span style={{ fontSize: '10px', color: 'var(--primary)', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '2px', marginTop: '2px' }}>
                <Ticket size={12} />
                <span>{isRtl ? 'عمليات الربط النشطة' : 'Active integrations'}</span>
              </span>
            </div>

          </div>

          {/* Charts Row: Side-by-side on large screens, stacked on small screens */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
            
            {/* Section 1: Revenue Trends (Weekly/Monthly) */}
            <div className="glass-card" style={{ padding: '16px', borderRadius: '12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
                  {isRtl ? 'اتجاهات الإيرادات' : 'Income Trends'}
                </h3>
                
                {/* Tab Selector */}
                <div style={{ 
                  display: 'flex', 
                  backgroundColor: 'rgba(var(--primary-rgb), 0.05)', 
                  border: '1px solid var(--glass-border)',
                  borderRadius: '8px', 
                  padding: '2px' 
                }}>
                  <button
                    onClick={() => setGroupPeriod('week')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: '600',
                      border: 'none',
                      cursor: 'pointer',
                      backgroundColor: groupPeriod === 'week' ? 'var(--primary)' : 'transparent',
                      color: groupPeriod === 'week' ? '#fff' : 'var(--text-muted)',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {isRtl ? 'أسبوعي' : 'Weekly'}
                  </button>
                  <button
                    onClick={() => setGroupPeriod('month')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: '600',
                      border: 'none',
                      cursor: 'pointer',
                      backgroundColor: groupPeriod === 'month' ? 'var(--primary)' : 'transparent',
                      color: groupPeriod === 'month' ? '#fff' : 'var(--text-muted)',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {isRtl ? 'شهري' : 'Monthly'}
                  </button>
                </div>
              </div>

              {renderTrendBarChart()}
            </div>

            {/* Section 2: Daily Revenue Trend (Last 30 Days) */}
            <div className="glass-card" style={{ padding: '16px', borderRadius: '12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '16px' }}>
                {isRtl ? 'الأداء اليومي' : 'Daily Performance'} <span style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'none', fontWeight: 'normal' }}>{isRtl ? '(آخر ٣٠ يوماً)' : '(Last 30 days)'}</span>
              </h3>
              {renderDailyAreaChart()}
            </div>

          </div>

          {/* Section 3: Profile Comparison (Income Split) */}
          <div className="glass-card" style={{ padding: '16px', borderRadius: '12px' }}>
            <h3 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '16px' }}>
              {isRtl ? 'توزيع إيرادات الباقات' : 'Profile Revenue Split'}
            </h3>
            {profileData.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '12px', textAlign: 'center', padding: '16px' }}>{isRtl ? 'لا توجد تفاصيل للباقات المتاحة' : 'No profile details available'}</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
                {profileData.map((item, idx) => (
                  <div key={idx} className="list-item-card" style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '12px', minHeight: '58px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Tag size={12} color="var(--primary)" />
                        <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>
                          <bdi>{item.profile}</bdi>
                        </span>
                      </div>
                      <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-muted)' }}>
                        {item.count} {isRtl ? 'كرت' : (item.count !== 1 ? 'vouchers' : 'voucher')}
                      </span>
                    </div>
                    
                    {/* Bar indicator */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ flex: 1, height: '6px', backgroundColor: 'rgba(var(--primary-rgb), 0.05)', borderRadius: '3px', overflow: 'hidden', border: '1px solid var(--glass-border)' }}>
                        <div style={{ width: `${item.percentage}%`, height: '100%', backgroundColor: 'var(--primary)', borderRadius: '3px' }} />
                      </div>
                      <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--foreground)', width: '68px', textAlign: 'right', fontFamily: 'monospace' }}>
                        {item.revenue.toLocaleString()} <span style={{ fontSize: '9px', fontWeight: 'normal', color: 'var(--text-muted)' }}>SDG</span>
                      </span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', color: 'var(--text-muted)' }}>
                      <span>{isRtl ? 'حصة الدخل:' : 'Income Share:'} {item.percentage}%</span>
                      <span>{isRtl ? 'المعدل:' : 'Avg:'} {(Math.round((item.revenue / item.count) * 100) / 100).toLocaleString()} {isRtl ? 'ج.س/كرت' : 'SDG/voucher'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: '40px', marginTop: '40px', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--card-bg)', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
          <TrendingUp size={44} color="var(--text-muted)" style={{ opacity: 0.5 }} />
          <p style={{ marginTop: '12px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '13.5px', fontWeight: '500' }}>
            {isRtl ? 'قم بتوصيل راوتر لعرض إحصائيات الإيرادات.' : 'Connect a router to view revenue statistics.'}
          </p>
        </div>
      )}
    </div>
  );
}
