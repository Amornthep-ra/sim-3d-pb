import type * as THREE from 'three'

export interface PrinceBotPartInfo {
  label: string
  shortLabel: string
  category: string
  connector?: 'jst' | 'header' | 'wires'
  pins: string[]
  pinDetails?: Array<[string, string]>
  description: string
}

export const PRINCEBOT_PARTS: Record<string, PrinceBotPartInfo>
export const PRINCEBOT_CABLES: Record<string, PrinceBotPartInfo>
export function isPrinceBotPart(type: string): boolean
export function isInspectablePart(type: string): boolean
export function getPartMeta(type: string): PrinceBotPartInfo | null
export function buildPartGroup(type: string): THREE.Group
export function createPart3d(
  element: HTMLElement,
  overlay: HTMLElement,
  type: string,
): {
  hitsBoard: (event: Event) => boolean
  setRotation: (pitch: number, yaw: number, roll?: number) => void
  setSimState: (state: Record<string, unknown>) => void
  zoomBy: (deltaY: number) => void
  projectPoint: (point: { name?: string; x?: number; y?: number; z?: number }) => { x: number; y: number }
  getProjectedBounds: () => { left: number; right: number; top: number; bottom: number } | null
  setOnUpdate: (callback: () => void) => void
  dispose: () => void
}
