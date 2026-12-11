import type { CircuitComponent } from '../types'

interface PropertiesPanelProps {
  component: CircuitComponent | null
  onDelete: () => void
}

export function PropertiesPanel({ component, onDelete }: PropertiesPanelProps) {
  return (
    <aside className="properties panel">
      <div className="panel-heading">Inspector</div>
      {component ? (
        <div className="inspector-content">
          <label>
            Name
            <input value={component.name} readOnly />
          </label>
          <label>
            Type
            <input value={component.type} readOnly />
          </label>
          <div className="position-grid">
            {component.position.map((value, index) => (
              <label key={index}>
                {['X', 'Y', 'Z'][index]}
                <input value={value.toFixed(1)} readOnly />
              </label>
            ))}
          </div>
          <button className="delete-button" onClick={onDelete}>Remove component</button>
        </div>
      ) : (
        <div className="empty-inspector">Select a component to inspect it.</div>
      )}
    </aside>
  )
}
