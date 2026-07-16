"use client";

import React, { useState, useEffect } from 'react';
import UnapprovedScreen from '@/components/UnapprovedScreen';
import { useLanguage } from '@/context/LanguageContext';
import { supabase } from '@/lib/supabase';

export default function UnapprovedPage() {
  const { t } = useLanguage();
  const [user, setUser] = useState<any>(null);
  const [userData, setUserData] = useState<any>(null);
  const [selectedQuota, setSelectedQuota] = useState<string>('free');
  const [selectedDuration, setSelectedDuration] = useState<string>('1m');

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
      }
      const stored = localStorage.getItem('@user_data');
      if (stored) {
        try {
          setUserData(JSON.parse(stored));
        } catch (e) {}
      }
    };
    fetchUser();
  }, []);

  return (
    <UnapprovedScreen
      user={user}
      userData={userData}
      selectedQuota={selectedQuota}
      setSelectedQuota={setSelectedQuota}
      selectedDuration={selectedDuration}
      setSelectedDuration={setSelectedDuration}
      setIsApproved={() => {}}
      t={t}
    />
  );
}
