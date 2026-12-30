import { getCurrentTenantId } from '../../../../../../src/utils/current-user';
import { createApp } from 'vue';
import ElementPlus, { ElMessage } from 'element-plus';
import 'element-plus/dist/index.css';
import { createPinia } from 'pinia';
import { createPersistedState } from 'pinia-plugin-persistedstate';
import ScenarioList from './views/ScenarioList.vue';

getCurrentTenantId().then((tenantId) => {
  const app = createApp(ScenarioList);
  app.provide('tenantId', tenantId);
  const pinia = createPinia();
  pinia.use(createPersistedState({
    key: (storeKey) => `workbench:tenant:${encodeURIComponent(tenantId)}:${storeKey}`
  }));

  app.use(pinia);
  app.use(ElementPlus);

  app.mount('#app');
}).catch((error) => {
  ElMessage.error(error.message);
});
