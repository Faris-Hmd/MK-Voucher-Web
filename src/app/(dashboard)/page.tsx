"use client";

import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';

import RouterSelection from '@/components/RouterSelection';
import { fetchRouterProfilesAPI, fetchAllRoutersStatusAPI, getLastUserData } from '@/api';
import { useDashboard } from '@/context/DashboardContext';
import { useLanguage } from '@/context/LanguageContext';
import { RouterConfig } from '@/store';

export default function DashboardLandingPage() {
  const { t } = useLanguage();
  const nextRouter = useRouter();
  const accountInfo = useDashboard();
  const [userData, setUserData] = useState<any>(null);

  // Fetch router profiles list (shares SWR cache with global layout)
  const { data: routersList, mutate: mutateRouters } = useSWR(
    'router-profiles',
    fetchRouterProfilesAPI,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
    }
  );

  // Fetch router statuses (shares SWR cache)
  const { data: routerStatusesData } = useSWR(
    'router-statuses',
    fetchAllRoutersStatusAPI,
    {
      refreshInterval: 30000,
    }
  );

  const savedRouters = routersList || [];
  const routerStatuses = routerStatusesData || [];

  useEffect(() => {
    // Attempt to read user data from cache
    const stored = localStorage.getItem('@user_data');
    if (stored) {
      try {
        setUserData(JSON.parse(stored));
      } catch (e) { }
    } else {
      const serverData = getLastUserData();
      if (serverData) setUserData(serverData);
    }
  }, [routersList]);

  const connectRouter = async (router: RouterConfig): Promise<boolean> => {
    const targetRouterId = router.id || '';
    if (typeof window !== 'undefined') {
      localStorage.setItem('selectedRouterId', targetRouterId);
    }
    nextRouter.push(`/${targetRouterId}`);
    return true;
  };

  const updateSavedRouters = (updated: RouterConfig[]) => {
    mutateRouters(updated, false);
  };




  return (
    <div style={{ padding: '24px 0', width: '100%' }}>


      {/* Router Selection List */}
      <RouterSelection
        savedRouters={savedRouters}
        routerStatuses={routerStatuses}
        onConnectRouter={connectRouter}
        onUpdateSavedRouters={updateSavedRouters}
        userData={userData}
      />
    </div>
  );
}
