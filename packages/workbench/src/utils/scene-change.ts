// 只通知同一浏览器中的场景平台重新查询，不在页面间传递配置数据。
export function notifySceneChange(tenantId: string) {
  if (!tenantId || typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(`solo:tenant:${tenantId}:active-scene`);
    channel.postMessage('refresh');
    channel.close();
  } catch (error) {
    // 浏览器禁用跨页面消息时，场景平台仍会定时检查。
    console.warn('场景变更通知失败', error);
  }
}
