import { loadConfig } from '../store';


export let SERVER_URL = '/api/vps';
export const setServerUrl = (url: string) => {
  SERVER_URL = url;
};

const getSelectedRouterId = async () => {
  const config = await loadConfig();
  return config?.id;
};







export const fetchRouterProfilesAPI = async (): Promise<Array<{ id: string; name: string; user: string; pass: string; isCloudManaged: boolean; vpnIp?: string; wifiName?: string }>> => {
  try {
    const url = `${SERVER_URL}/api/routers/profiles`;
    console.log("Fetching routers from:", url);
    const res = await fetch(url, { cache: 'no-store' });
    console.log("Fetch response status:", res.status);
    if (!res.ok) {
      console.error("Fetch failed with text:", await res.text());
      return [];
    }
    const data = await res.json();
    console.log("Fetched data:", data);
    return data;
  } catch (e) {
    console.error("Fetch error:", e);
    return [];
  }
};

export const fetchProfilesAPI = async () => {
  console.log("hit");

  const proxyUrl = '/api/vps/api';
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");

  const res = await fetch(`${proxyUrl}/routers/${routerId}/profiles`, {
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store'
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to fetch profiles (${res.status}): ${txt.substring(0, 100)}`);
  }
  const data = await res.json();
  console.log("Fetched profiles:", data);
  return data;
};

export const deleteProfileAPI = async (id: string) => {
  const proxyUrl = '/api/vps/api';
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");

  const res = await fetch(`${proxyUrl}/routers/${routerId}/profiles/remove`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to delete profile (${res.status}): ${txt.substring(0, 100)}`);
  }
};

export const renameProfileAPI = async (id: string, newName: string) => {
  const proxyUrl = '/api/vps/api';
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");

  const res = await fetch(`${proxyUrl}/routers/${routerId}/profiles/set`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, name: newName }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to rename profile (${res.status}): ${txt.substring(0, 100)}`);
  }
};

export const createProfileAPI = async (name: string, validity: string, limitMB?: number, isUnlimited?: boolean, printLabel?: string) => {
  const proxyUrl = '/api/vps/api';
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");

  const res = await fetch(`${proxyUrl}/routers/${routerId}/profiles/add`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      validity,
      limitMB,
      isUnlimited,
      printLabel
    })
  });

  if (!res.ok) {
    const txt = await res.text();
    console.error("CREATE_PROFILE_ERROR_BODY:", txt);
    throw new Error(`Failed to create profile (${res.status}): ${txt}`);
  }

  return await res.json();
};

export const createVouchersAPI = async (profile: string, count: number, length: number, comment?: string, limitBytesTotal?: number) => {
  const proxyUrl = '/api/vps/api';
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");

  const res = await fetch(`${proxyUrl}/routers/${routerId}/vouchers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      count,
      length,
      profile,
      comment,
      limitBytesTotal
    })
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to create vouchers (${res.status}): ${txt.substring(0, 100)}`);
  }

  const data = await res.json();
  return data.pins;
};



export const deleteVouchersAPI = async (ids: string[]) => {
  if (!ids || ids.length === 0) return;

  const proxyUrl = '/api/vps/api';
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");

  const res = await fetch(`${proxyUrl}/routers/${routerId}/vouchers/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to delete vouchers (${res.status}): ${txt.substring(0, 100)}`);
  }
};






export const fetchNetworkClientsAPI = async () => {
  const proxyUrl = '/api/vps/api';
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");

  const res = await fetch(`${proxyUrl}/routers/${routerId}/network-clients`, {
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store'
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to fetch network clients (${res.status}): ${txt.substring(0, 100)}`);
  }
  return await res.json();
};

export const fetchVoucherBatchesAPI = async () => {
  const proxyUrl = '/api/vps/api';
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");

  const res = await fetch(`${proxyUrl}/routers/${routerId}/vouchers/batches`, {
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store'
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to fetch voucher batches (${res.status}): ${txt.substring(0, 100)}`);
  }
  return await res.json();
};

export const removeActiveSessionAPI = async (id: string) => {
  const proxyUrl = '/api/vps/api';
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");

  const res = await fetch(`${proxyUrl}/routers/${routerId}/sessions/active/remove`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id })
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to kick user (${res.status}): ${txt.substring(0, 100)}`);
  }
};




export const formatUptimeAPI = (uptime: string): string => {
  if (!uptime || uptime === '0s' || uptime === '00:00:00' || uptime === 'Offline') return uptime === 'Offline' ? 'Offline' : '0m';

  // MikroTik formats: "1d02:03:04", "02:03:04", "05:10", "1w2d..."
  // We want to extract Days, Hours, Minutes and ignore Seconds.

  let totalMins = 0;

  // Weeks
  const weekMatch = uptime.match(/(\d+)w/);
  if (weekMatch) totalMins += parseInt(weekMatch[1]) * 7 * 24 * 60;

  // Days
  const dayMatch = uptime.match(/(\d+)d/);
  if (dayMatch) totalMins += parseInt(dayMatch[1]) * 24 * 60;

  // Time part (HH:MM:SS or MM:SS)
  const timePart = uptime.match(/(\d{1,2}:){1,2}\d{1,2}/);
  if (timePart) {
    const parts = timePart[0].split(':').map(p => parseInt(p));
    if (parts.length === 3) { // HH:MM:SS
      totalMins += parts[0] * 60 + parts[1];
    } else if (parts.length === 2) { // MM:SS
      totalMins += parts[0];
    }
  } else {
    // Check for "5m2s" style
    const minMatch = uptime.match(/(\d+)m/);
    if (minMatch) totalMins += parseInt(minMatch[1]);
    const hourMatch = uptime.match(/(\d+)h/);
    if (hourMatch) totalMins += parseInt(hourMatch[1]) * 60;
  }

  if (totalMins === 0) return '0m';

  const d = Math.floor(totalMins / (24 * 60));
  const h = Math.floor((totalMins % (24 * 60)) / 60);
  const m = totalMins % 60;

  let res = '';
  if (d > 0) res += `${d}d `;
  if (h > 0) res += `${h}h `;
  if (m > 0 || res === '') res += `${m}m`;

  return res.trim();
};

const getAuthHeaders = async () => {
  const config = await loadConfig();
  if (!config) throw new Error("Router not configured. Please select a router.");
  const auth = btoa(`${config.user}:${config.pass}`);
  return {
    'Authorization': `Basic ${auth}`,
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  };
};

const getBaseUrl = async () => {
  const config = await loadConfig();
  if (!config) throw new Error("Router not configured.");
  let rawIp = (config.useVpn && config.vpnIp) ? config.vpnIp : (config.ip || '');
  let ip = rawIp.trim();
  if (!ip.startsWith('http://') && !ip.startsWith('https://')) {
    ip = `http://${ip}`;
  }
  return ip;
};

export const callRouterREST = async (path: string, options: any = {}) => {
  const baseUrl = await getBaseUrl();
  const headers = await getAuthHeaders();

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Router REST error (${response.status}): ${text}`);
  }

  if (response.status === 204) {
    return null;
  }
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch (e) {
    return text;
  }
};

export const executeRouterScriptAPI = async (script: string) => {
  const scriptName = "provisioning_tmp";

  // 1. Try to clean up any existing script with the same name
  try {
    await callRouterREST('/rest/system/script/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numbers: scriptName }),
    });
  } catch (e) {
    // Ignore error if it doesn't exist
  }

  // 2. Add the script
  await callRouterREST('/rest/system/script', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: scriptName,
      source: script,
    }),
  });

  // 3. Run the script
  let runError: any = null;
  try {
    await callRouterREST('/rest/system/script/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number: scriptName }),
    });
  } catch (e: any) {
    runError = e;
  }

  // 4. Delete the script (cleanup)
  try {
    await callRouterREST('/rest/system/script/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numbers: scriptName }),
    });
  } catch (e) {
    // Ignore error on cleanup
  }

  if (runError) {
    throw new Error(`Failed to execute script on router: ${runError.message}`);
  }
};

export const provisionRestOfConfigAPI = async (routerId: string): Promise<{ success: boolean; message: string }> => {
  const proxyUrl = '/api/vps/api';
  const res = await fetch(`${proxyUrl}/routers/${routerId}/provision-rest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to provision router config: ${txt}`);
  }
  return await res.json();
};

export const updateRouterProfileAPI = async (id: string, data: { name?: string; wifiName?: string; user?: string; pass?: string; model?: string }): Promise<{ success: boolean; message: string }> => {
  const proxyUrl = '/api/vps/api';
  const res = await fetch(`${proxyUrl}/routers/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to update router profile: ${txt}`);
  }
  return await res.json();
};

export const deleteRouterProfileAPI = async (id: string): Promise<{ success: boolean; message: string }> => {
  const proxyUrl = '/api/vps/api';
  const res = await fetch(`${proxyUrl}/routers/${id}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to delete router profile: ${txt}`);
  }
  return await res.json();
};


