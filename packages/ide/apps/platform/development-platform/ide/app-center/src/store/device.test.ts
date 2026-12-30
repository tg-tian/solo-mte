import { createPinia, setActivePinia } from 'pinia'
import { useDeviceStore } from './device'

jest.mock('../api/device', () => ({}))
jest.mock('../api/provider', () => ({}))
jest.mock('../api/system', () => ({}))
jest.mock('../../../../../../../src/utils/current-user', () => ({}))

test('设备发现使用上报名，实时更新保留已保存的设备名称', () => {
  setActivePinia(createPinia())
  const store = useDeviceStore()
  const device = {
    deviceId: 'coffee-1',
    deviceName: '前台咖啡机',
    provider: 'mqtt',
    category: 'coffee',
    isAccessible: true,
    state: { reported: { waterLevel: 20 } },
    metadata: { isOnline: false, lastUpdated: 1, version: 1 },
  }
  store.devices = [device]
  const report = {
    ...device,
    deviceName: '出厂名称',
    state: { reported: { waterLevel: 80 } },
    metadata: { isOnline: true, lastUpdated: 2, version: 2 },
  }
  store.handleDiscovery(report)
  store.applyShadow(report)

  expect(store.discoveredDevices[0].deviceName).toBe('出厂名称')
  expect(store.devices[0].deviceName).toBe('前台咖啡机')
  expect(store.devices[0].state.reported.waterLevel).toBe(80)
  expect(store.devices[0].metadata.isOnline).toBe(true)
})

test('同一物理设备的上报不改变当前租户的区域、名称和点位', () => {
  setActivePinia(createPinia())
  const store = useDeviceStore()
  const pump = {
    deviceId: 'pump-1',
    deviceName: '工业园水泵',
    provider: 'mqtt',
    category: 'pump',
    pointX: 0,
    pointY: 24,
    state: { reported: { location: { name: 'A1' }, pressure: 1 } },
    metadata: { isOnline: true, lastUpdated: 1, version: 1 },
  }
  store.devices = [pump]
  store.applyShadow({
    ...pump, deviceName: '出厂名称', pointX: 98, pointY: 45,
    state: { reported: { location: { name: 'B2' }, pressure: 2 } },
  })
  expect(store.devices[0]).toMatchObject({
    deviceName: '工业园水泵', pointX: 0, pointY: 24,
    state: { reported: { location: { name: 'A1' }, pressure: 2 } },
  })
})
