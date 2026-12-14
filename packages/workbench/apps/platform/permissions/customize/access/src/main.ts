import { createApp } from 'vue';
import ElementPlus from 'element-plus';
import 'element-plus/dist/index.css';
import Permissions from './Permissions.vue';
import { getCurrentUserId } from '../../../../../../src/utils/current-user';

async function start() {
  const root = document.getElementById('app')!;
  try {
    if (await getCurrentUserId() !== 'admin') {
      root.textContent = '仅管理员可以使用权限管理';
      return;
    }
    createApp(Permissions).use(ElementPlus).mount(root);
  } catch {
    root.textContent = '无法确认登录身份，请重新登录后刷新页面';
  }
}
start();
