import request from '../utils/request'
import type { Area } from '../types/scene'

export async function uploadAreaImage(file: File): Promise<string> {
  const data = new FormData()
  data.append('file', file)
  const response = await request.post<string>('/upload', data)
  if (typeof response.data !== 'string' || !/^\/file\/image\/\d+$/.test(response.data)) {
    throw new Error('上传图片失败，服务器未返回图片地址')
  }
  return response.data
}

export function getAreas(sceneId?: number) {
  return request({
    url: '/areas',
    method: 'get',
    params: { sceneId },
  })
}

export function createArea(data: Partial<Area> & { sceneId: number }) {
  return request({
    url: '/areas',
    method: 'post',
    data,
  })
}

export function updateArea(id: number, data: Partial<Area> & { sceneId?: number }) {
  return request({
    url: `/areas/${id}`,
    method: 'put',
    data,
  })
}

export function deleteArea(id: number) {
  return request({
    url: `/areas/${id}`,
    method: 'delete',
  })
}
