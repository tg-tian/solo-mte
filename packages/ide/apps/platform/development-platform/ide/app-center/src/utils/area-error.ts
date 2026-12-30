/** Preserve actionable API validation messages without showing proxy HTML or raw server errors. */
export function areaErrorMessage(error: any, fallback: string): string {
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return '请求超时，请刷新区域列表确认是否已保存，再重试'
  }
  const status = error?.response?.status
  if (!status && (error?.request || error?.code === 'ERR_NETWORK')) {
    return '网络连接失败，请检查网络并刷新区域列表后重试'
  }
  if (status >= 500) return `${fallback}，服务暂时异常，请稍后重试`
  const data = error?.response?.data
  for (const value of [typeof data === 'string' ? data : null, data?.message, data?.detail]) {
    if (typeof value === 'string' && value.trim() && !value.trim().startsWith('<')) return value.trim()
  }
  if (status === 400) return `${fallback}，请检查区域ID、名称、场景及父区域是否有效`
  if (status === 404) return '区域、场景或父区域不存在，请刷新后重新选择'
  if (status === 409) return `${fallback}，数据发生冲突，请检查区域ID是否重复并刷新列表`
  return fallback
}
