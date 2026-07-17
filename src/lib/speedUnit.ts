"use client";

import { useState, useEffect } from 'react';

export function useSpeedUnit() {
  const [unit, setUnitState] = useState<'bits' | 'bytes'>('bits');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('speed_unit');
      if (stored === 'bytes' || stored === 'bits') {
        setUnitState(stored);
      }
    }

    const handleUpdate = () => {
      if (typeof window !== 'undefined') {
        const current = localStorage.getItem('speed_unit');
        if (current === 'bytes' || current === 'bits') {
          setUnitState(current);
        }
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('speedUnitChanged', handleUpdate);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('speedUnitChanged', handleUpdate);
      }
    };
  }, []);

  const setUnit = (newUnit: 'bits' | 'bytes') => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('speed_unit', newUnit);
      setUnitState(newUnit);
      window.dispatchEvent(new Event('speedUnitChanged'));
    }
  };

  return [unit, setUnit] as const;
}
