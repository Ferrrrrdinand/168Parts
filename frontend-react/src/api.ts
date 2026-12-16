import { Product, Promo, BannerConfig, Order } from './types';
import { fallbackProducts, fallbackBanners, fallbackPromos } from './fallbackData';

const API_BASE = (() => {
  if (typeof window === 'undefined') return '/api';
  const { protocol, hostname, port } = window.location;
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  if (protocol === 'file:' || (isLocal && port !== '3000')) {
    return 'http://localhost:3000/api';
  }
  return '/api';
})();

/**
 * BUGFIX: sebagian besar fungsi admin (createPromo, updateBanners, fetchAllOrders, dst.)
 * dipanggil TANPA header Authorization padahal endpoint-nya dilindungi requireAdmin/requireAuth,
 * sehingga selalu berbalas 401 "Akses ditolak". Token sekarang dilampirkan otomatis.
 */
export function getToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem('pasarin_react_token') || localStorage.getItem('pasarin_token') || null;
}

function authHeaders(token?: string | null): Record<string, string> {
  const t = token !== undefined ? token : getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function postJson(url: string, body?: any, token?: string | null, method = 'POST') {
  const res = await fetch(url, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...authHeaders(token)
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  try {
    return await res.json();
  } catch {
    return { success: false, message: `Respons server tidak valid (HTTP ${res.status}).` };
  }
}

export async function fetchProducts(query = ''): Promise<Product[]> {
  try {
    const url = query ? `${API_BASE}/products${query}` : `${API_BASE}/products`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.success && Array.isArray(data.data) && data.data.length > 0) {
      return data.data;
    }
    return fallbackProducts;
  } catch (err) {
    console.warn('[API] fetchProducts fallback to local 168 Parts products:', err);
    return fallbackProducts;
  }
}

export async function createProduct(payload: Partial<Product>, token?: string): Promise<any> {
  return await postJson(`${API_BASE}/products`, payload, token);
}

export async function updateProduct(id: string, payload: Partial<Product>, token?: string): Promise<any> {
  return await postJson(`${API_BASE}/products/${id}`, payload, token, 'PUT');
}

export async function deleteProduct(id: string, token?: string): Promise<any> {
  return await postJson(`${API_BASE}/products/${id}`, undefined, token, 'DELETE');
}

export async function importShopeeProducts(payload: any, token?: string): Promise<any> {
  return await postJson(`${API_BASE}/products/import-shopee`, payload, token);
}

export async function fetchBanners(): Promise<BannerConfig | null> {
  try {
    const res = await fetch(`${API_BASE}/banners`);
    const data = await res.json();
    return data.success && data.data ? data.data : fallbackBanners;
  } catch (e) {
    return fallbackBanners;
  }
}

export async function updateBanners(banners: BannerConfig): Promise<any> {
  return await postJson(`${API_BASE}/banners`, banners, undefined, 'PUT');
}

export async function resetBanners(): Promise<any> {
  return await postJson(`${API_BASE}/banners/reset`);
}

export async function fetchActivePromos(): Promise<Promo[]> {
  try {
    const res = await fetch(`${API_BASE}/promos`);
    const data = await res.json();
    if (data.success && Array.isArray(data.data) && data.data.length > 0) {
      return data.data;
    }
    return fallbackPromos;
  } catch (e) {
    return fallbackPromos;
  }
}

export async function fetchAllPromos(): Promise<Promo[]> {
  try {
    const res = await fetch(`${API_BASE}/promos/all`, { headers: authHeaders() });
    const data = await res.json();
    return data.success && data.data ? data.data : [];
  } catch (e) {
    return [];
  }
}

export async function validatePromo(code: string, amount: number): Promise<any> {
  // Backend membaca field `subtotal`; `totalAmount` ikut dikirim utk kompatibilitas.
  return await postJson(`${API_BASE}/promos/validate`, {
    code,
    subtotal: amount,
    totalAmount: amount
  });
}

export async function createPromo(payload: any): Promise<any> {
  return await postJson(`${API_BASE}/promos`, payload);
}

export async function updatePromo(code: string, payload: any): Promise<any> {
  return await postJson(`${API_BASE}/promos/${code}`, payload, undefined, 'PUT');
}

export async function togglePromoStatus(code: string, isActive: boolean): Promise<any> {
  // Backend menerima `isActive` maupun `is_active`; kirim keduanya.
  return await postJson(`${API_BASE}/promos/${code}/status`, { isActive, is_active: isActive }, undefined, 'PUT');
}

export async function deletePromo(code: string): Promise<any> {
  return await postJson(`${API_BASE}/promos/${code}`, undefined, undefined, 'DELETE');
}

export async function fetchAllOrders(): Promise<Order[]> {
  try {
    const res = await fetch(`${API_BASE}/orders/all`, { headers: authHeaders() });
    const data = await res.json();
    return data.success && data.data ? data.data : [];
  } catch (e) {
    return [];
  }
}

export async function updateOrderStatus(id: string, status: string): Promise<any> {
  return await postJson(`${API_BASE}/orders/${id}/status`, { status }, undefined, 'PUT');
}

export function formatRupiah(num: number): string {
  return 'Rp' + Number(num || 0).toLocaleString('id-ID');
}

