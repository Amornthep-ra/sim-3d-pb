export type ComponentType =
  | 'esp32'
  | 'arduino'
  | 'led'
  | 'sensor'
  | 'servo'
  | 'oled'
  | 'ldr01'
  | 'soil01'
  | 'water_pump'
  | 'usb_c_cable'
  | 'jst_cable'
  | 'dht11'
  | 'ds18b20'
  | 'ir_sensor'

export interface CircuitComponent {
  id: string
  type: ComponentType
  name: string
  position: [number, number, number]
  selected?: boolean
}
