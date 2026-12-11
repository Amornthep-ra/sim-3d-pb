import { Canvas } from '@react-three/fiber'
import { ContactShadows, Grid, OrbitControls } from '@react-three/drei'
import type { CircuitComponent } from '../types'

function BoardModel() {
  return (
    <group>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[7, 0.18, 5]} />
        <meshStandardMaterial color="#168b78" roughness={0.45} />
      </mesh>
      {[-2.8, -1.4, 0, 1.4, 2.8].flatMap((x) =>
        [-1.8, -0.9, 0, 0.9, 1.8].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.14, z]}>
            <cylinderGeometry args={[0.09, 0.09, 0.05, 16]} />
            <meshStandardMaterial color="#d4b86b" metalness={0.7} />
          </mesh>
        )),
      )}
    </group>
  )
}

function ComponentModel({ component }: { component: CircuitComponent }) {
  const color = component.selected ? '#52dfca' : '#294567'
  return (
    <mesh position={component.position} castShadow>
      <boxGeometry args={[1.2, 0.18, 0.8]} />
      <meshStandardMaterial color={color} roughness={0.35} />
    </mesh>
  )
}

interface SceneCanvasProps {
  components: CircuitComponent[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function SceneCanvas({ components, selectedId, onSelect }: SceneCanvasProps) {
  return (
    <Canvas shadows camera={{ position: [8, 7, 9], fov: 38 }} gl={{ antialias: true }}>
      <color attach="background" args={['#0b1425']} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[6, 10, 5]} intensity={2} castShadow />
      <group position={[0, 0.2, 0]}>
        <BoardModel />
        {components.map((component) => (
          <group key={component.id} onClick={(event) => { event.stopPropagation(); onSelect(component.id) }}>
            <ComponentModel component={{ ...component, selected: component.id === selectedId }} />
          </group>
        ))}
      </group>
      <Grid position={[0, -0.05, 0]} args={[30, 30]} cellSize={1} cellThickness={0.5} sectionThickness={1} fadeDistance={24} cellColor="#1c2a43" sectionColor="#30486b" />
      <ContactShadows position={[0, -0.02, 0]} opacity={0.35} scale={20} blur={2.5} />
      <OrbitControls makeDefault enableDamping minDistance={7} maxDistance={18} />
    </Canvas>
  )
}
