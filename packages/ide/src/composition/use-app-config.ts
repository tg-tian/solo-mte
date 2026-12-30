import axios from 'axios';
import request from '../utils/metamodel-request';

export function useAppConfig() {
    const defaultTitle = 'SOLO - 场景低代码开发平台';
    const options = {
        appDataSourceUri: '',
        appTitle: defaultTitle,
        sceneId: undefined as number | undefined
    };

    async function initialize() {
        options.sceneId = undefined;
        options.appTitle = defaultTitle;
        try {
            const { data } = await axios.get('/assets/app-config-default.json');
            options.appDataSourceUri = data.appDataSourceUri || '';
        } catch {
            // 场景数据仍从后端读取，静态菜单配置缺失时不影响租户过滤。
        }

        return refreshScene();
    }

    async function refreshScene() {
        const { data, status } = await request.get('/active-scene');
        if (status === 204 || data == null) {
            options.sceneId = undefined;
            options.appTitle = defaultTitle;
            return options;
        }
        const sceneId = Number(data.sceneId);
        if (!Number.isSafeInteger(sceneId) || sceneId <= 0 || String(data.status) !== '1') {
            throw new Error('租户生效场景数据无效');
        }
        options.sceneId = sceneId;
        options.appTitle = data.sceneName || data.name || String(sceneId);
        return options;
    }

    return { options, initialize, refreshScene };
}
