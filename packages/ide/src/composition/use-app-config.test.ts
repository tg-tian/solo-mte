import axios from 'axios';
import request from '../utils/metamodel-request';
import { useAppConfig } from './use-app-config';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('../utils/metamodel-request', () => ({ get: jest.fn() }));

beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { search: '?sceneId=99' } } });
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { getItem: jest.fn().mockReturnValue('88') } });
    (axios.get as jest.Mock).mockResolvedValue({ data: { appDataSourceUri: '/apps' } });
});

test('uses only the server-selected published scene, ignoring URL and cached scene', async () => {
    (request.get as jest.Mock).mockResolvedValue({ data: { sceneId: 28, sceneName: '科技园', status: '1' } });
    const options = await useAppConfig().initialize();
    expect(request.get).toHaveBeenCalledTimes(1);
    expect(request.get).toHaveBeenCalledWith('/active-scene');
    expect(options).toMatchObject({ sceneId: 28, appTitle: '科技园', appDataSourceUri: '/apps' });
    expect(sessionStorage.getItem).not.toHaveBeenCalled();
});

test('no active scene keeps application management available', async () => {
    (request.get as jest.Mock).mockResolvedValue({ status: 204, data: '' });
    const options = await useAppConfig().initialize();
    expect(options.sceneId).toBeUndefined();
    expect(options.appDataSourceUri).toBe('/apps');
});

test('refreshes a renamed scene without reloading static configuration', async () => {
    (request.get as jest.Mock)
        .mockResolvedValueOnce({ data: { sceneId: 28, sceneName: '旧园区', status: '1' } })
        .mockResolvedValueOnce({ data: { sceneId: 28, sceneName: '新园区', status: '1' } });
    const config = useAppConfig();
    await config.initialize();
    expect(await config.refreshScene()).toMatchObject({ sceneId: 28, appTitle: '新园区', appDataSourceUri: '/apps' });
    expect(axios.get).toHaveBeenCalledTimes(1);
});

test('transient failures keep the last title, unpublishing clears it and republishing selects the new scene', async () => {
    (request.get as jest.Mock)
        .mockResolvedValueOnce({ data: { sceneId: 28, sceneName: '科技园', status: '1' } })
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce({ status: 204, data: '' })
        .mockResolvedValueOnce({ data: { sceneId: 29, sceneName: '农业园', status: '1' } });
    const config = useAppConfig();
    await config.initialize();
    await expect(config.refreshScene()).rejects.toThrow('timeout');
    expect(config.options.appTitle).toBe('科技园');
    expect((await config.refreshScene()).sceneId).toBeUndefined();
    expect(config.options.appTitle).not.toContain('科技园');
    expect(await config.refreshScene()).toMatchObject({ sceneId: 29, appTitle: '农业园' });
});

test.each([{ sceneId: 7, status: '0' }, { sceneId: 0, status: '1' }, [{ sceneId: 7 }]])
('never selects a draft or a fallback from a list', async (data) => {
    (request.get as jest.Mock).mockResolvedValue({ data });
    await expect(useAppConfig().initialize()).rejects.toThrow('租户生效场景数据无效');
});

test('reloading after the active scene is removed clears the previous scene', async () => {
    (request.get as jest.Mock)
        .mockResolvedValueOnce({ data: { sceneId: 28, sceneName: '科技园', status: '1' } })
        .mockResolvedValueOnce({ status: 204, data: '' });
    const config = useAppConfig();
    await config.initialize();
    const options = await config.initialize();
    expect(options.sceneId).toBeUndefined();
    expect(options.appTitle).not.toContain('科技园');
});
