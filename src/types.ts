export type ComponentType =
  | 'esp32'
  | 'arduino'
  | 'led'
  | 'sensor'
  | 'servo'
  | 'oled'

export interface CircuitComponent {
  id: string
  type: ComponentType
  name: string
  position: [number, number, number]
  selected?: boolean
}
