import axios from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';

export interface RuntimeUser {
  userId: string;
  tenantId: string;
  [key: string]: any;
}

let currentUser: Promise<RuntimeUser> | undefined;

export function getCurrentUser(): Promise<RuntimeUser> {
  if (!currentUser) {
    currentUser = axios.get('/api/runtime/sys/v1.0/userinfos/data', {
      timeout: 15000,
      withCredentials: true
    }).then(({ data }) => {
      const userId = data?.userInfo?.userId;
      if (typeof userId !== 'string' || !userId.trim() || userId.trim().length > 128) {
        throw new Error('Invalid userId');
      }
      const value = data.userInfo.tenantId;
      const tenantId = typeof value === 'string' || Number.isSafeInteger(value) ? String(value) : '';
      if (!/^[1-9][0-9]{0,18}$/.test(tenantId) || (tenantId.length === 19 && tenantId > '9223372036854775807')) {
        throw new Error('Invalid tenantId');
      }
      return { ...data.userInfo, userId: userId.trim(), tenantId };
    }).catch(() => {
      currentUser = undefined;
      throw new Error('获取当前用户或租户失败，请登录运行环境后刷新页面');
    });
  }
  return currentUser;
}

export async function getCurrentUserId(): Promise<string> {
  return (await getCurrentUser()).userId;
}

export async function canManageTenants(): Promise<boolean> {
  if (await getCurrentUserId() !== 'admin') return false;
  const response = await axios.get('/solo-mte-8080/tenant-resources/admin', { timeout: 8000 });
  return response.data === true;
}

export async function getCurrentTenantId(): Promise<string> {
  return (await getCurrentUser()).tenantId;
}

export async function withCurrentTenant(config: InternalAxiosRequestConfig): Promise<InternalAxiosRequestConfig> {
  const params = { ...config.params, tenantId: await getCurrentTenantId() };
  delete params.userId;
  config.params = params;
  return config;
}
