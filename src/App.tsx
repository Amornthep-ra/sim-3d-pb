import { useState } from 'react'
import { BoardPalette } from './components/BoardPalette'
import { PropertiesPanel } from './components/PropertiesPanel'
import { SceneCanvas } from './components/SceneCanvas'
import type { CircuitComponent, ComponentType } from './types'

const initialComponents: CircuitComponent[] = [
  { id: 'esp32-1', type: 'esp32', name: 'ESP32 DevKit', position: [-1.8, 0.35, 0] },
]

const componentNames: Record<ComponentType, string> = {
  esp32: 'ESP32 DevKit',
  arduino: 'Arduino Uno',
  led: 'LED',
  sensor: 'Sensor',
  servo: 'Servo Motor',
  oled: 'OLED Display',
  ldr01: 'LDR01 Light Module',
  soil01: 'Soil01 Moisture Module',
  water_pump: 'Mini Water Pump 3-6V',
  usb_c_cable: 'USB Type-C Cable',
  jst_cable: 'JST 2.0 3-Pin Cable',
  dht11: 'DHT11 Module',
  ds18b20: 'DS18B20 Water Temp (WT02)',
  ir_sensor: 'IR Infrared Sensor',
}

export default function App() {
  const [components, setComponents] = useState(initialComponents)
  const [selectedId, setSelectedId] = useState<string | null>('esp32-1')
  const [running, setRunning] = useState(false)

  const addComponent = (type: ComponentType) => {
    const count = components.filter((item) => item.type === type).length + 1
    const id = `${type}-${count}`
    setComponents((current) => [
      ...current,
      { id, type, name: `${componentNames[type]} ${count}`, position: [count * 0.8 - 2, 0.35, 1.5] },
    ])
    setSelectedId(id)
  }

  const removeSelected = () => {
    if (!selectedId) return
    setComponents((current) => current.filter((item) => item.id !== selectedId))
    setSelectedId(null)
  }

  const selected = components.find((item) => item.id === selectedId) ?? null

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">3D</span>
          <strong>PrinceBot</strong>
        </div>
        <div className="project-name">
          <span className="status-dot" />
          Untitled 3D Project
        </div>
        <div className="top-actions">
          <button className={running ? 'stop-button' : 'run-button'} onClick={() => setRunning((value) => !value)}>
            <span>{running ? '■' : '▶'}</span>
            {running ? 'Stop' : 'Run'}
          </button>
          <button className="icon-button" aria-label="More options">•••</button>
        </div>
      </header>

      <section className="workspace">
        <BoardPalette onAdd={addComponent} />
        <div className="viewport">
          <div className="viewport-tools" aria-label="Canvas tools">
            <button title="Select">↖</button>
            <button title="Pan">✥</button>
            <button title="Zoom">⌕</button>
          </div>
          <SceneCanvas components={components} selectedId={selectedId} onSelect={setSelectedId} />
        </div>
        <PropertiesPanel component={selected} onDelete={removeSelected} />
      </section>

      <footer className="console">
        <div className="console-tabs">
          <button className="active">Serial Monitor</button>
          <button>Terminal</button>
        </div>
        <div className="console-output">
          <span className="console-time">READY</span>
          <span>{running ? 'Board simulation started.' : 'Board simulation stopped.'}</span>
        </div>
      </footer>
    </main>
  )
}
