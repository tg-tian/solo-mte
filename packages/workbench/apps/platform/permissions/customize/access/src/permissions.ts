import axios from 'axios';
import { notifySceneChange } from '../../../../../../src/utils/scene-change';

export type Tenant = { id: string; name: string };
export type Device = { id: string; name: string; modelId: string };
export type Item = { id: number; name: string; code: string; domainId?: number; status?: string };
export type Selection = {
  activeSceneId: number | null; domains: number[]; scenes: number[]; models: number[]; inherit: boolean; devices: string[];
};
export type Group = 'domains' | 'scenes' | 'models';
const api = axios.create({ baseURL: '/solo-mte-8080', timeout: 20000 });

export async function searchTenants(keyword: string) {
  return (await api.get<Tenant[]>('/tenant-resources/tenants', { params: { keyword } })).data;
}

export async function loadPermissions(tenantId: string) {
  return (await api.get<{ selection: Selection; devices: Device[]; items: Record<Group, Item[]> }>(
    '/tenant-resources/permissions', { params: { tenantId } })).data;
}

export async function savePermissions(tenantId: string, before: Selection, selection: Selection) {
  const result = await api.put<Selection>('/tenant-resources/permissions', { before, selection }, { params: { tenantId } });
  if (before.activeSceneId !== result.data.activeSceneId) notifySceneChange(tenantId);
  return result.data;
}

export function message(error: unknown) {
  const status = axios.isAxiosError(error) ? error.response?.status : null;
  switch (status) {
    case 401: case 403: return '仅管理员可操作，请确认当前登录账号';
    case 404: return '租户不存在，请重新搜索租户';
    case 409: return '该租户的权限已变更，请重新加载后再编辑';
    case 400: return '所选资源已变化或设备模型不匹配，请重新加载';
    default: return '无法完成请求，请检查租户服务和设备接入平台后重试';
  }
}
