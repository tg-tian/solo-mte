import request from '../utils/request';
import type { AxiosResponse } from 'axios';
import { notifySceneChange } from '../../../../../../../src/utils/scene-change';
import type { AreaRecord, AreaPolygonInfo, DomainOption, PolygonPoint, ScenarioRecord } from '../types/models';

// HTTPS 走 nginx 代理，HTTP 直连 8080（兼容 dev 模式）
const host = typeof location !== 'undefined' && location.protocol === 'https:'
  ? '/solo-mte-8080'
  : ((import.meta as any).env?.VITE_BASE_PATH || '/solo-mte-8080');
const statusMap: Record<string, string> = {
  '0': '0',
  '1': '1',
  '2': '0',
  testing: '0',
  published: '1',
  editing: '0',
  developing: '0',
  development: '0'
};

function normalizeScenario(scenario: Record<string, any>): ScenarioRecord {
  const rawStatus = `${scenario.status ?? ''}`.trim().toLowerCase();
  const status = rawStatus in statusMap ? statusMap[rawStatus] : '0';
  let polygon: PolygonPoint[] | null = null;
  if (scenario.polygon) {
    try {
      const parsed = typeof scenario.polygon === 'string' ? JSON.parse(scenario.polygon) : scenario.polygon;
      if (Array.isArray(parsed) && parsed.length >= 3) {
        polygon = parsed;
      }
    } catch { polygon = null; }
  }
  return {
    sceneId: `${scenario.sceneId ?? ''}`,
    sceneName: scenario.sceneName ?? scenario.title ?? '',
    sceneCode: scenario.sceneCode ?? scenario.code ?? '',
    sceneDescription: scenario.sceneDescription ?? scenario.description ?? '',
    status,
    domainId: `${scenario.domainId ?? ''}`,
    longitude: scenario.longitude ?? null,
    latitude: scenario.latitude ?? null,
    imageUrl: scenario.imageUrl ?? '',
    url: scenario.url,
    polygon
  };
}

function normalizeDomain(domain: Record<string, any>): DomainOption {
  return {
    domainId: `${domain.domainId ?? domain.id ?? ''}`,
    domainName: domain.domainName ?? domain.name ?? '',
    domainCode: domain.domainCode ?? domain.code ?? ''
  };
}

function normalizeArea(area: Record<string, any>): AreaRecord {
  const polygonRaw = area.polygon ?? '';
  let polygon: PolygonPoint[] | null = null;
  if (polygonRaw) {
    try {
      const parsed = typeof polygonRaw === 'string' ? JSON.parse(polygonRaw) : polygonRaw;
      if (Array.isArray(parsed) && parsed.length >= 3) {
        polygon = parsed;
      }
    } catch { polygon = null; }
  }
  return {
    id: `${area.id ?? ''}`,
    name: area.name ?? '',
    sceneId: `${area.sceneId ?? ''}`,
    description: area.description ?? '',
    image: area.image ?? '',
    parentId: `${area.parentId ?? '-1'}`,
    polygon
  };
}

export interface SaveScenarioPayload {
  sceneId: number;
  code: string;
  name: string;
  description: string;
  status: '0' | '1';
  url?: string;
  domainId: number;
  location?: {
    lng: number;
    lat: number;
  } | null;
  imageUrl?: string;
  polygon?: string | null;
}

export interface PublishScenarioPayload {
  sceneId: number;
  status: '0' | '1';
  url?: string;
  dslData?: {
    sceneData: {
      code: string;
      name: string;
      description: string;
      status: '0' | '1';
      url?: string;
      domainId: number;
      location?: {
        lng: number;
        lat: number;
      } | null;
      imageUrl?: string;
    };
    devices: Array<Record<string, any>>;
  } | null;
}

export interface SaveAreaPayload {
  id: number;
  name: string;
  sceneId: number;
  description?: string;
  image?: string;
  polygon?: string;
  parentId?: number;
}

export async function getActiveSceneId(): Promise<string> {
  try {
    const response = await request.get(`${host}/active-scene`);
    return String(response.data?.sceneId ?? '');
  } catch (error) {
    return '';
  }
}

export async function getScenarioList(domainId?: string) {
  const uri = domainId ? `${host}/scenes?domainId=${domainId}` : `${host}/all-scenes`;
  try {
    const response = await request.get(uri);
    if (!Array.isArray(response.data)) {
      return [];
    }
    return response.data.map((item: Record<string, any>) => normalizeScenario(item));
  } catch (error) {
    return [];
  }
}

export async function uploadImage(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  return request.post(`${host}/upload`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}

function sceneSaved(response: AxiosResponse) {
  notifySceneChange(response.config.params?.tenantId);
  return response;
}

export async function createScenario(payload: SaveScenarioPayload) {
  return request.post(`${host}/scenes`, payload).then(sceneSaved);
}

export async function updateScenario(sceneId: string, payload: SaveScenarioPayload) {
  return request.put(`${host}/scenes/${sceneId}`, payload).then(sceneSaved);
}

export async function deleteScenario(sceneId: string) {
  return request.delete(`${host}/scenes/${sceneId}`).then(sceneSaved);
}

export async function publishScenario(payload: PublishScenarioPayload) {
  return request.post(`${host}/scenes/publish`, payload).then(sceneSaved);
}

export async function downloadScenarioConfig(sceneId: string) {
  return request.get(`${host}/scenes/download/${sceneId}`, {
    responseType: 'blob'
  });
}

export async function getDomainOptions() {
  try {
    const response = await request.get(`${host}/domains`);
    if (!Array.isArray(response.data)) {
      return [];
    }
    return response.data.map((item: Record<string, any>) => normalizeDomain(item));
  } catch (error) {
    return [];
  }
}

export async function getAreaList(sceneId: string) {
  try {
    const response = await request.get(`${host}/areas`, { params: { sceneId } });
    if (!Array.isArray(response.data)) {
      return [];
    }
    return response.data.map((item: Record<string, any>) => normalizeArea(item));
  } catch (error) {
    return [];
  }
}

export async function createArea(payload: SaveAreaPayload) {
  return request.post(`${host}/areas`, payload);
}

export async function updateArea(id: string, payload: SaveAreaPayload) {
  return request.put(`${host}/areas/${id}`, payload);
}

export async function deleteArea(id: string) {
  return request.delete(`${host}/areas/${id}`);
}
