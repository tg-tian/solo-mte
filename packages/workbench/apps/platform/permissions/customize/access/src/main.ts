import { createApp } from 'vue';
import axios from 'axios';
import ElementPlus from 'element-plus';
import 'element-plus/dist/index.css';
import Permissions from './Permissions.vue';
import { canManageTenants } from '../../../../../../src/utils/current-user';

async function start() {
  const root = document.getElementById('app')!;
  try {
    if (!await canManageTenants()) {
      root.textContent = '仅管理员可以使用权限管理';
      return;
    }
    createApp(Permissions).use(ElementPlus).mount(root);
  } catch (error) {
    root.textContent = axios.isAxiosError(error) && error.response?.status === 403
      ? '仅管理员可以使用权限管理'
      : '无法确认登录身份，请重新登录后刷新页面';
  }
}
start();
