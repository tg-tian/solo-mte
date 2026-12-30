import { defineStore } from 'pinia'
import type { Device, ProviderConfig, DeviceCommand, WsMessage } from '../types/device'
import { getDevices, createDevice, updateDevice, deleteDevice, discoverDevices, sendCommand } from '../api/device'
import { getProviders, createProvider, updateProvider, deleteProvider } from '../api/provider'
import { getMapperLoaderUrl, updateMapperLoaderUrl } from '../api/system'
import { getCurrentTenantId } from '../../../../../../../src/utils/current-user'

let wsInstance: WebSocket | null = null
let streamVersion = 0
let connecting = false

function normalizeDevice(device: Device): Device {
  return {
    ...device,
    state: {
      reported: device?.state?.reported || {},
      desired: device?.state?.desired || {},
    },
    metadata: {
      lastUpdated: device?.metadata?.lastUpdated ?? Date.now(),
      isOnline: device?.metadata?.isOnline ?? false,
      version: device?.metadata?.version ?? 1,
    },
  }
}

export const useDeviceStore = defineStore('device', {
  state: () => ({
    devices: [] as Device[],
    providers: [] as ProviderConfig[],
    discoveredDevices: [] as Device[],
    recentEvents: [] as any[],
    mapperLoaderUrl: '',
    loading: false,
  }),

  actions: {
    async fetchDevices() {
      this.loading = true
      try {
        const res: any = await getDevices()
        this.devices = Array.isArray(res?.data) ? res.data.map(normalizeDevice) : []
      } finally {
        this.loading = false
      }
    },

    async discoverDevices() {
      const res: any = await discoverDevices()
      this.discoveredDevices = Array.isArray(res?.data) ? res.data.map(normalizeDevice) : []
    },

    handleDiscovery(device: Device) {
      const normalized = normalizeDevice(device)
      const index = this.discoveredDevices.findIndex((item) => item.deviceId === normalized.deviceId)
      if (index >= 0) {
        this.discoveredDevices[index] = normalized
      } else {
        this.discoveredDevices.push(normalized)
      }
    },

    applyShadow(payload: Device) {
      const discovered = this.discoveredDevices.find(item => item.deviceId === payload.deviceId)
      if (discovered && discovered.isAccessible !== false) {
        discovered.state = payload.state
        discovered.metadata = payload.metadata
        discovered.isAccessible = payload.isAccessible
      }
      const index = this.devices.findIndex((item) => item.deviceId === payload.deviceId)
      if (index < 0) return

      const target = this.devices[index]
      if (!target) return

      // 名称、点位和所属区域来自当前租户的场景绑定，设备上报只更新运行状态。
      const location = target.state?.reported?.location
      if (payload.provider !== undefined) target.provider = payload.provider
      if (payload.category !== undefined) target.category = payload.category
      if (payload.metaModel !== undefined) target.metaModel = payload.metaModel
      if (payload.isAccessible !== undefined) target.isAccessible = payload.isAccessible

      target.state = {
        reported: {
          ...(target.state?.reported || {}),
          ...(payload.state?.reported || {}),
          ...(location === undefined ? {} : { location }),
        },
        desired: {
          ...(target.state?.desired || {}),
          ...(payload.state?.desired || {}),
        },
      }

      target.metadata = {
        ...(target.metadata || {}),
        ...(payload.metadata || {}),
        lastUpdated: payload?.metadata?.lastUpdated ?? target.metadata?.lastUpdated ?? Date.now(),
        isOnline: payload?.metadata?.isOnline ?? target.metadata?.isOnline ?? false,
        version: payload?.metadata?.version ?? target.metadata?.version ?? 1,
      }
    },

    async connectShadowStream() {
      if (wsInstance || connecting) return
      const version = ++streamVersion
      connecting = true
      let tenantId: string
      try {
        tenantId = await getCurrentTenantId()
      } finally {
        if (version === streamVersion) connecting = false
      }
      if (version !== streamVersion) return
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const socket = new WebSocket(`${protocol}//${window.location.host}/ws?tenantId=${encodeURIComponent(tenantId)}`)
      wsInstance = socket
      socket.onmessage = (event) => {
        if (socket !== wsInstance) return
        let raw: any = event.data
        try {
          raw = JSON.parse(raw)
        } catch {}
        const message = raw as WsMessage<Device>
        if (!message?.topic) return
        if (message.topic === 'device.updated') this.applyShadow(message.data)
        if (message.topic === 'device.discovery') this.handleDiscovery(message.data)
        if (message.topic === 'device.event') {
          const eventData = {
            ...(message.data as any),
            receivedAt: Date.now(),
          }
          this.recentEvents = [eventData, ...this.recentEvents].slice(0, 50)
        }
      }
      socket.onclose = () => {
        if (socket === wsInstance) wsInstance = null
      }
    },

    disconnectShadowStream() {
      streamVersion++
      connecting = false
      try { wsInstance?.close() } catch {}
      wsInstance = null
    },

    async createDevice(deviceData: Device) {
      const res: any = await createDevice(deviceData)
      if (res?.data?.ok) await this.fetchDevices()
      return res?.data
    },

    async updateDevice(id: string | number, deviceData: Partial<Device>) {
      const res: any = await updateDevice(id, deviceData)
      if (res?.data?.ok) await this.fetchDevices()
      return res?.data
    },

    async deleteDevice(id: string | number) {
      const res: any = await deleteDevice(id)
      if (res?.data?.ok) await this.fetchDevices()
      return !!res?.data?.ok
    },

    async sendCommand(command: DeviceCommand) {
      const res: any = await sendCommand(command)
      return res.status === 200 || res.data?.ok === true
    },

    async fetchProviders() {
      const res: any = await getProviders()
      this.providers = Array.isArray(res?.data) ? res.data : []
    },

    async fetchMapperLoaderUrl() {
      const res: any = await getMapperLoaderUrl()
      this.mapperLoaderUrl = res?.data?.url || ''
      return this.mapperLoaderUrl
    },

    async updateMapperLoaderUrl(url: string) {
      const res: any = await updateMapperLoaderUrl(url)
      if (res?.data?.ok) {
        this.mapperLoaderUrl = res.data.url || url
        return true
      }
      return false
    },

    async createProvider(data: ProviderConfig) {
      const res: any = await createProvider(data)
      if (res.status === 201 || res.data?.ok === true) await this.fetchProviders()
      return res.status === 201 || res.data?.ok === true
    },

    async updateProvider(provider: string, data: Partial<ProviderConfig>) {
      const res: any = await updateProvider(provider, data)
      if (res.status === 200 || res.data?.ok === true) await this.fetchProviders()
      return res.status === 200 || res.data?.ok === true
    },

    async deleteProvider(provider: string) {
      const res: any = await deleteProvider(provider)
      if (res.status === 200 || res.data?.ok === true) await this.fetchProviders()
      return res.status === 200 || res.data?.ok === true
    },
  },
})
