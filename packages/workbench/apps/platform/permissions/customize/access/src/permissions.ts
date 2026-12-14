import axios from 'axios';

export type User = { id: string; code: string; name: string };
export type Device = { id: string; name: string; modelId: string };
export type Item = { id: number; name: string; code: string; domainId?: number };
export type Selection = {
  domains: number[]; scenes: number[]; models: number[]; inherit: boolean; devices: string[];
};
export type Group = 'domains' | 'scenes' | 'models';
const api = axios.create({ baseURL: '/solo-mte-8080', timeout: 20000 });

export async function searchUsers(keyword: string) {
  return (await api.get<User[]>('/user-resources/users', { params: { keyword } })).data;
}

export async function loadPermissions(userId: string) {
  const { data } = await api.get<{ selection: Selection; devices: Device[] }>(
    '/user-resources/permissions', { params: { userId } });
  const [domains, scenes, models] = await Promise.all([
    api.get('/domains'), api.get('/all-scenes'), api.get('/meta/device-models')
  ]);
  const items: Record<Group, Item[]> = {
    domains: domains.data.map(d => ({ id: d.domainId, name: d.domainName, code: d.domainCode })),
    scenes: scenes.data.map(s => ({ id: s.sceneId, name: s.sceneName, code: s.sceneCode, domainId: s.domainId })),
    models: models.data.map(m => ({ id: m.id, name: m.modelName, code: m.modelId }))
  };
  return { ...data, items };
}

export async function savePermissions(userId: string, before: Selection, selection: Selection) {
  return (await api.put<Selection>('/user-resources/permissions', { before, selection }, { params: { userId } })).data;
}

export function message(error: unknown) {
  const status = axios.isAxiosError(error) ? error.response?.status : null;
  switch (status) {
    case 401: case 403: return '仅管理员可操作，请确认当前登录账号';
    case 404: return '用户不存在，请重新搜索用户';
    case 409: return '该用户的权限已变更，请重新加载后再编辑';
    case 400: return '所选资源已变化或设备模型不匹配，请重新加载';
    default: return '无法完成请求，请检查用户服务和设备接入平台后重试';
  }
}
