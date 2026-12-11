import type { ComponentType } from '../types'

const parts: Array<{ type: ComponentType; name: string; icon: string }> = [
  { type: 'esp32', name: 'ESP32', icon: 'ESP' },
  { type: 'arduino', name: 'Arduino Uno', icon: 'A+' },
  { type: 'led', name: 'LED', icon: 'LED' },
  { type: 'sensor', name: 'Sensor', icon: 'S' },
  { type: 'servo', name: 'Servo Motor', icon: 'SV' },
  { type: 'oled', name: 'OLED Display', icon: 'OLED' },
]

interface BoardPaletteProps {
  onAdd: (type: ComponentType) => void
}

export function BoardPalette({ onAdd }: BoardPaletteProps) {
  return (
    <aside className="palette panel">
      <div className="panel-heading">
        <span>Components</span>
        <button className="icon-button" aria-label="Search components">⌕</button>
      </div>
      <div className="parts-list">
        {parts.map((part) => (
          <button className="part-card" key={part.type} onClick={() => onAdd(part.type)}>
            <span className="part-icon">{part.icon}</span>
            <span>{part.name}</span>
            <span className="part-add">+</span>
          </button>
        ))}
      </div>
    </aside>
  )
}
