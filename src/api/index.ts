import { loadConfig, RouterConfig } from '../store';

const isServer = typeof window === 'undefined';
export let SERVER_URL = isServer 
  ? 'https://2a02-4780-7-43e7--1.sslip.io'
  : '';

export const setServerUrl = (url: string) => {
  if (url === 'https://2a02-4780-7-43e7--1.sslip.io') {
    SERVER_URL = isServer ? 'https://2a02-4780-7-43e7--1.sslip.io' : '';
  } else {
    SERVER_URL = url;
  }
};

let firebaseIdToken: string | null = null;

export const setFirebaseIdToken = (token: string | null) => {
  firebaseIdToken = token;
};

export const getAuthHeadersClient = () => {
  const headers: Record<string, string> = {
    'x-api-key': process.env.NEXT_PUBLIC_API_SECRET_KEY || 'mk-voucher-secret-2026'
  };
  if (firebaseIdToken) {
    headers['Authorization'] = `Bearer ${firebaseIdToken}`;
  }
  return headers;
};

const getSelectedRouterId = async () => {
  const config = await loadConfig();
  return config?.id;
};

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: any;
  requireRouterId?: boolean;
  routerIdOverride?: string;
  cache?: RequestCache;
  /** Timeout in milliseconds. Defaults to 30s for normal calls. */
  timeoutMs?: number;
}

const apiCall = async <T = any>(
  path: string,
  options: RequestOptions = {}
): Promise<T> => {
  const {
    method = 'GET',
    body,
    requireRouterId = false,
    routerIdOverride,
    cache,
    timeoutMs = 30_000
  } = options;

  let urlPath = path;

  if (requireRouterId) {
    const routerId = routerIdOverride || await getSelectedRouterId();
    if (!routerId) {
      throw new Error("No router selected");
    }
    urlPath = `/routers/${routerId}${path.startsWith('/') ? path : '/' + path}`;
  }

  const url = `${SERVER_URL}/api${urlPath.startsWith('/') ? urlPath : '/' + urlPath}`;

  const headers: HeadersInit = {
    ...getAuthHeadersClient()
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache,
      signal: controller.signal
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s. The server may still be processing — check back shortly.`);
    }
    throw new Error(`Network error: Unable to reach server. Check your connection.`);
  } finally {
    clearTimeout(timeoutId);
  }

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    let errorMessage = `API error (${res.status}): ${res.statusText}`;
    try {
      const parsed = JSON.parse(errorText);
      if (parsed.error || parsed.message) {
        errorMessage = parsed.error || parsed.message;
      }
    } catch {
      if (errorText) {
        errorMessage = errorText.substring(0, 200);
      }
    }
    throw new Error(errorMessage);
  }

  return res.json();
};

export const fetchRouterProfilesAPI = async (): Promise<RouterConfig[]> => {
  try {
    return await apiCall('/routers/profiles', { cache: 'no-store' });
  } catch (e) {
    console.error("Fetch router profiles error:", e);
    return [];
  }
};

export const fetchProfilesAPI = async () => {
  return apiCall('/profiles', { requireRouterId: true, cache: 'no-store' });
};

export const deleteProfileAPI = async (id: string) => {
  await apiCall('/profiles/remove', {
    method: 'POST',
    body: { id },
    requireRouterId: true
  });
};

export const renameProfileAPI = async (id: string, newName: string, printLabel?: string) => {
  await apiCall('/profiles/set', {
    method: 'POST',
    body: { id, name: newName, printLabel },
    requireRouterId: true
  });
};

export const createProfileAPI = async (name: string, validity: string, limitMB?: number, isUnlimited?: boolean, printLabel?: string) => {
  return apiCall('/profiles/add', {
    method: 'POST',
    body: { name, validity, limitMB, isUnlimited, printLabel },
    requireRouterId: true
  });
};

export const createVouchersAPI = async (profile: string, count: number, length: number, comment?: string, limitBytesTotal?: number) => {
  const data = await apiCall<{ pins: string[] }>('/vouchers', {
    method: 'POST',
    body: { count, length, profile, comment, limitBytesTotal },
    requireRouterId: true
  });
  return data.pins;
};

export const deleteVouchersAPI = async (ids: string[]) => {
  if (!ids || ids.length === 0) return;
  await apiCall('/vouchers/delete', {
    method: 'POST',
    body: { ids },
    requireRouterId: true
  });
};

export const fetchNetworkClientsAPI = async () => {
  return apiCall('/network-clients', { requireRouterId: true, cache: 'no-store' });
};

export const fetchVoucherBatchesAPI = async () => {
  return apiCall('/vouchers/batches', { requireRouterId: true, cache: 'no-store' });
};

export const removeActiveSessionAPI = async (id: string) => {
  await apiCall('/sessions/active/remove', {
    method: 'POST',
    body: { id },
    requireRouterId: true
  });
};

export const formatUptimeAPI = (uptime: string): string => {
  if (!uptime || uptime === '0s' || uptime === '00:00:00' || uptime === 'Offline') return uptime === 'Offline' ? 'Offline' : '0m';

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

export const setupWireguardTunnelAPI = async (routerId: string, routerData: any): Promise<any> => {
  return apiCall(`/wireguard/setup`, {
    method: 'POST',
    body: routerData,
    requireRouterId: true,
    routerIdOverride: routerId
  });
};

export const provisionRestOfConfigAPI = async (routerId: string, wifiName?: string, options?: string[]): Promise<{ success: boolean; message: string }> => {
  return apiCall(`/provision-rest`, {
    method: 'POST',
    body: { wifiName, options },
    requireRouterId: true,
    routerIdOverride: routerId,
    timeoutMs: 270_000 // 4.5 minutes — provisioning includes SCP file uploads
  });
};

export const updateRouterProfileAPI = async (id: string, data: { name?: string; wifiName?: string; user?: string; pass?: string; model?: string; supportName?: string; supportPhone?: string; owners?: string[] }): Promise<{ success: boolean; message: string }> => {
  return apiCall(`/routers/${id}`, {
    method: 'PUT',
    body: data
  });
};

export const deleteRouterProfileAPI = async (id: string): Promise<{ success: boolean; message: string }> => {
  return apiCall(`/routers/${id}`, {
    method: 'DELETE'
  });
};

export const fetchIpBindingsAPI = async (): Promise<any[]> => {
  return apiCall('/ip-bindings', { requireRouterId: true, cache: 'no-store' });
};

export const addIpBindingAPI = async (macAddress: string, ipAddress: string, comment: string, type = 'bypassed'): Promise<{ success: boolean }> => {
  return apiCall('/ip-bindings/add', {
    method: 'POST',
    body: { macAddress, ipAddress, comment, type },
    requireRouterId: true
  });
};

export const removeIpBindingAPI = async (id: string): Promise<{ success: boolean }> => {
  return apiCall('/ip-bindings/remove', {
    method: 'POST',
    body: { id },
    requireRouterId: true
  });
};

export const fetchMyClientInfoAPI = async (): Promise<{ mac: string; ip: string; hostName?: string }> => {
  return apiCall('/my-client-info', { requireRouterId: true, cache: 'no-store' });
};

interface GenerateScriptParams {
  id: string;
  name: string;
  model: string;
  wifiName: string;
  user: string;
  pass: string;
  supportName?: string;
  supportPhone?: string;
  owners?: string[];
}

export const generateCloudScriptAPI = async (params: GenerateScriptParams): Promise<{ script: string; router: any }> => {
  return apiCall('/routers/generate-script', {
    method: 'POST',
    body: params
  });
};

export const fetchAllRoutersStatusAPI = async (): Promise<any[]> => {
  try {
    return await apiCall('/routers', { cache: 'no-store' });
  } catch (e) {
    console.error("Fetch all routers status error:", e);
    return [];
  }
};
