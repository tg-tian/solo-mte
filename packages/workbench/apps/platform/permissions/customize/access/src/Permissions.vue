<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Search, Refresh, Check, UserFilled } from '@element-plus/icons-vue';
import { loadPermissions, message, savePermissions, searchTenants } from './permissions';
import type { Device, Group, Item, Selection, Tenant } from './permissions';

const tenants = ref<Tenant[]>([]);
const keyword = ref('');
const active = ref<Tenant>();
const searching = ref(false);
const busy = ref(false);
const saving = ref(false);
const listError = ref('');
const error = ref('');
const filter = ref('');
const current = ref<Group | 'devices'>('domains');
const labels = { domains: '领域', scenes: '场景', models: '设备模型', devices: '可见物理设备' };
const items = ref<Record<Group, Item[]>>({ domains: [], scenes: [], models: [] });
const devices = ref<Device[]>([]);
const before = ref<Selection>();
const draft = ref<Selection>();
const clone = (s: Selection): Selection => JSON.parse(JSON.stringify(s));
const signature = (s: Selection) => JSON.stringify([s.activeSceneId, s.inherit, ...[s.domains,s.scenes,s.models,s.devices].map(a => [...a].sort())]);
const dirty = computed(() => !!draft.value && !!before.value && signature(draft.value) !== signature(before.value));
const allowedModels = computed(() => new Set(items.value.models.filter(m => draft.value?.models.includes(m.id)).map(m => m.code)));
const published = computed(() => items.value.scenes.filter(s =>
  String(s.status) === '1' && draft.value?.scenes.includes(s.id)));
const eligible = computed(() => devices.value.filter(d => allowedModels.value.has(d.modelId)));
const visible = computed(() => eligible.value.filter(d => draft.value?.inherit || draft.value?.devices.includes(d.id)));
// 接入平台重启后，部分设备要等下一次上报才会出现，保存场景时保留它们的原授权。
const unavailable = computed(() => (draft.value?.devices || []).filter(id => !devices.value.some(d => d.id === id)));
const selectedDevices = () => [...visible.value.map(d => d.id), ...unavailable.value];
const rows = computed(() => {
  const group = current.value;
  const data = group === 'devices' ? devices.value : items.value[group];
  const query = filter.value.trim().toLowerCase();
  return data.map(item => {
    const device = 'modelId' in item;
    const code = device ? item.id : item.code;
    const info = device ? items.value.models.find(m => m.code === item.modelId)?.name || item.modelId || '模型已失效'
      : group === 'scenes' ? items.value.domains.find(d => d.id === item.domainId)?.name : '';
    const missing = device && !allowedModels.value.has(item.modelId);
    return { id: item.id, name: item.name, code, info, missing,
      disabled: missing || (device && !!draft.value?.inherit),
      checked: device ? visible.value.some(d => d.id === item.id) : draft.value?.[group as Group].includes(item.id) };
  }).filter(r => [r.name, r.code, r.info, r.id].join(' ').toLowerCase().includes(query));
});
const editable = computed(() => rows.value.filter(r => !r.disabled));
const checked = computed(() => editable.value.filter(r => r.checked).length);
let request = 0;
async function search() {
  const id = ++request;
  searching.value = true;
  listError.value = '';
  try {
    const result = await searchTenants(keyword.value.trim());
    if (id === request) tenants.value = result;
  } catch (e) {
    if (id === request) { listError.value = message(e); tenants.value = []; }
  } finally { if (id === request) searching.value = false; }
}
let timer: ReturnType<typeof setTimeout>;
watch(keyword, () => { clearTimeout(timer); timer = setTimeout(search, 300); });
onMounted(search);
watch(current, () => { filter.value = ''; });

async function select(tenant: Tenant) {
  if (busy.value || saving.value) return;
  if (dirty.value) {
    try { await ElMessageBox.confirm('未保存的修改将丢失，是否继续？', '放弃修改', { confirmButtonText: '继续', cancelButtonText: '取消' }); }
    catch { return; }
  }
  active.value = tenant;
  error.value = '';
  before.value = draft.value = undefined;
  busy.value = true;
  filter.value = '';
  try {
    const res = await loadPermissions(tenant.id);
    items.value = res.items;
    devices.value = res.devices;
    before.value = res.selection;
    draft.value = clone(res.selection);
  } catch (e) { error.value = message(e); }
  finally { busy.value = false; }
}
function toggle(ids: (number|string)[], enabled: boolean) {
  const s = draft.value!;
  const selected = new Set<number|string>(s[current.value]);
  ids.forEach(id => enabled ? selected.add(id) : selected.delete(id));
  if (current.value === 'scenes' && s.activeSceneId != null && !selected.has(s.activeSceneId)) {
    s.activeSceneId = null;
  }
  if (current.value === 'devices') s.devices = [...selected] as string[];
  else s[current.value] = [...selected] as number[];
  if (current.value === 'models' && !s.inherit) s.devices = selectedDevices();
}
function setMode(inherit: boolean) {
  const s = draft.value!;
  s.devices = inherit ? [] : eligible.value.map(d => d.id);
  s.inherit = inherit;
}
function reset() {
  if (before.value) draft.value = clone(before.value);
  error.value = '';
}
async function save() {
  if (!draft.value || !before.value || !active.value || !dirty.value || saving.value) return;
  saving.value = true;
  error.value = '';
  try {
    const selection = clone(draft.value);
    selection.devices = selection.inherit ? [] : selectedDevices();
    before.value = await savePermissions(active.value.id, before.value, selection);
    reset();
    ElMessage.success('已保存 ' + active.value.name + ' 的权限');
  } catch (e) { error.value = message(e); }
  finally { saving.value = false; }
}
</script>

<template>
  <main>
    <h1>权限管理</h1>
    <div class="workspace">
      <aside>
        <h2>选择租户</h2>
        <el-input v-model="keyword" clearable placeholder="搜索租户名称或 ID" :prefix-icon="Search" />
        <div v-loading="searching" class="people">
          <div class="notice" v-if="listError">{{ listError }} <el-button link type="primary" @click="search">重试</el-button></div>
          <el-empty v-else-if="!tenants.length && !searching" description="未找到租户" :image-size="60" />
          <button v-for="u in tenants" :key="u.id" class="person" :class="{active:active?.id===u.id}"
            :disabled="saving || busy" :title="u.id" @click="select(u)">
            <span class="avatar">{{ (u.name || u.id).slice(0,1) }}</span>
            <span class="identity"><b>{{ u.name || u.id }}</b><small>{{ u.id }}</small></span>
            <el-icon v-if="active?.id===u.id"><Check /></el-icon>
          </button>
          <small v-if="tenants.length>=50">最多显示 50 条，请输入更完整的租户名称或 ID</small>
        </div>
      </aside>
      <section v-loading="busy">
        <div v-if="!active" class="start">
          <el-icon :size="38"><UserFilled /></el-icon>
          <h2>请先选择租户</h2><p>从左侧选择租户，查看或修改可见资源。</p>
        </div>
        <template v-else>
          <header>
            <div><h2>{{ active.name || active.id }}</h2><small>租户 ID　{{ active.id }}</small></div>
            <el-button :icon="Refresh" :disabled="saving || busy" @click="select(active)">重新加载</el-button>
          </header>
          <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" />
          <template v-if="draft">
            <el-tabs v-model="current">
              <el-tab-pane v-for="(label, key) in labels" :key="key" :name="key">
                <template #label>{{ label }} <span class="count">{{ key==='devices' ? visible.length : draft[key].length }}</span></template>
              </el-tab-pane>
            </el-tabs>
            <div class="mode" v-if="current==='scenes'">
              <span>生效场景</span>
              <el-select v-model="draft.activeSceneId" clearable :value-on-clear="null" filterable
                :disabled="saving" style="width: 240px" placeholder="未设置生效场景">
                <el-option v-for="scene in published" :key="scene.id" :label="scene.name" :value="scene.id" />
              </el-select>
              <small>只能选择已勾选且已发布的场景，租户下所有用户共用。</small>
            </div>
            <div class="mode" v-if="current==='devices'">
              <el-radio-group :model-value="draft.inherit" :disabled="saving" @change="v=>setMode(Boolean(v))">
                <el-radio :value="true">按设备模型自动可见</el-radio>
                <el-radio :value="false">仅显示指定设备</el-radio>
              </el-radio-group>
              <small>{{ draft.inherit ? '包含已选模型下的现有和后续接入设备。' : '只可勾选已授权模型下的设备，不勾选则全部隐藏。' }}</small>
            </div>
            <div v-if="current==='devices' && unavailable.length" class="mode">
              <small>以下已授权设备暂未发现，保存时仍会保留。点击 × 可移除授权。</small>
              <el-tag v-for="id in unavailable" :key="id" :closable="!saving" @close="toggle([id], false)">{{ id }}</el-tag>
            </div>
            <div class="tools">
              <el-input v-model="filter" clearable :prefix-icon="Search" placeholder="搜索名称或编号" />
              <el-checkbox v-if="current!=='devices'||!draft.inherit" :disabled="!editable.length || saving"
                :model-value="checked>0 && checked===editable.length" :indeterminate="checked>0 && checked<editable.length"
                @change="v=>toggle(editable.map(r=>r.id),!!v)">全选当前结果</el-checkbox>
            </div>
            <div class="resources">
              <el-empty v-if="!rows.length" :description="filter ? '没有匹配的资源' : '暂无可配置的资源'" :image-size="70"/>
              <label v-for="r in rows" :key="r.id" class="resource" :class="{locked:r.disabled}">
                <el-checkbox :model-value="r.checked" :disabled="saving || r.disabled"
                  :aria-label="r.name" @change="v=>toggle([r.id],!!v)"/>
                <span class="identity"><b>{{ r.name }}</b><small>{{ r.code }}</small></span>
                <el-tag v-if="current==='scenes' && draft.activeSceneId===r.id" type="success" size="small">生效中</el-tag>
                <span class="details">{{ r.info }}</span>
                <el-tag v-if="r.missing" type="info" size="small">未关联模型</el-tag>
              </label>
            </div>
            <footer>
              <small>{{ dirty ? '有未保存的修改' : '保存后对该租户下所有用户生效' }}</small>
              <el-button :disabled="!dirty || saving" @click="reset">撤销修改</el-button>
              <el-button type="primary" :disabled="!dirty" :loading="saving" @click="save">保存权限</el-button>
            </footer>
          </template>
        </template>
      </section>
    </div>
  </main>
</template>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f5f7fa;color:#23344b;font:14px/1.5 "Microsoft YaHei",sans-serif;--el-color-primary:#1769d2}
main{padding:20px 24px;min-width:650px}
h1,h2,p{margin:0}
h1{font-size:20px;margin-bottom:16px}
h2{font-size:16px;font-weight:600}
.workspace{display:grid;grid-template-columns:clamp(210px,23%,320px) minmax(0,1fr);gap:16px;height:calc(100vh - 88px);min-height:490px}
aside,section{display:flex;flex-direction:column;min-height:0;background:white;border:1px solid #e3e8ef;border-radius:8px;padding:20px}
aside h2{margin-bottom:14px}
.people,.resources{overflow:auto;min-height:70px;flex:1}
.people{margin:14px -8px 0}
.person,.resource,header,footer,.tools,.mode{display:flex;align-items:center;gap:12px}
.person{background:white;border:0;border-radius:6px;color:inherit;text-align:left;width:100%;padding:11px 10px;cursor:pointer;font:inherit}
.person:hover,.resource:not(.locked):hover{background:#f5f9ff}
.person.active{background:#eaf3ff;color:var(--el-color-primary)}
.avatar{background:#e6edf7;color:#41628a;display:grid;place-items:center;width:34px;height:34px;border-radius:50%}
.active .avatar{background:#1769d2;color:white}
.identity{display:grid;flex:1;min-width:0}
b{font-weight:500;overflow-wrap:anywhere}
small,.details,.notice,.start{font-size:13px;font-weight:400;color:#697c91;overflow-wrap:anywhere}
header,footer,.tools{justify-content:space-between}
header{margin-bottom:14px}
header h2{margin-bottom:4px}
header h2 small{margin-left:6px}
.start{margin:auto;text-align:center;line-height:2}
.start h2{color:#334963}
.count{background:#eef3f8;border-radius:12px;padding:0 7px;font-size:12px;margin-left:6px}
.is-active .count{background:#e2efff}
.tools .el-input{max-width:320px}
.mode{flex-wrap:wrap;gap:4px 16px;margin-bottom:12px}
.resource{padding:10px 12px;border-bottom:1px solid #eef1f5;cursor:pointer}
.resources{margin-top:12px;border-top:1px solid #e4e9f1}
.locked{cursor:default}
footer{padding-top:16px;border-top:1px solid #e4e9f1}
footer small{margin-right:auto}
footer .el-button+.el-button{margin-left:0}
@media(max-width:850px){main{padding:12px}.workspace{gap:10px;grid-template-columns:190px minmax(0,1fr)}aside,section{padding:12px}.el-tabs__item{padding:0 9px}}
</style>
