import { notifySceneChange } from './scene-change';

const original = globalThis.BroadcastChannel;
afterEach(() => {
  globalThis.BroadcastChannel = original;
  jest.restoreAllMocks();
});

test('notifies only the tenant channel and sends no scene data', () => {
  const postMessage = jest.fn();
  const close = jest.fn();
  const channel = jest.fn(() => ({ postMessage, close }));
  globalThis.BroadcastChannel = channel as any;
  notifySceneChange('');
  notifySceneChange('110000');
  expect(channel).toHaveBeenCalledTimes(1);
  expect(channel).toHaveBeenCalledWith('solo:tenant:110000:active-scene');
  expect(postMessage).toHaveBeenCalledWith('refresh');
  expect(close).toHaveBeenCalledTimes(1);
});

test('a disabled channel cannot turn a successful save into a failure', () => {
  globalThis.BroadcastChannel = undefined as any;
  expect(() => notifySceneChange('10000')).not.toThrow();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  globalThis.BroadcastChannel = jest.fn(() => { throw new Error('unavailable'); }) as any;
  expect(() => notifySceneChange('10000')).not.toThrow();
});
