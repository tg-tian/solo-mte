import type { Device as BaseDevice } from '@tgapk/lowcode-common/device'
import type { ProviderConfig } from '@tgapk/lowcode-common/provider-config'
import type { DeviceCommand } from '@tgapk/lowcode-common/device-command'
import type { WsMessage } from '@tgapk/lowcode-common/ws-message'
import type { Area } from './scene'

export type Device = BaseDevice & {
  deviceModel?: string
  area?: Area | null
  inaccessibleReason?: 'missing_library_url' | 'missing_mapper' | 'missing_model' | 'mapper_error' | 'missing_tenant_model' | 'device_not_granted'
  inaccessibleMessage?: string
}

export type { ProviderConfig, DeviceCommand, WsMessage }
