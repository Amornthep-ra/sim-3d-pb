import { compile } from './compiler.js'

// Inspect only saved revisions. The interpreter still owns all hardware effects.
export function inspectSketch(source, board) {
  const stripped = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').trim()
  try {
    const program = stripped ? compile(source, board) : null
    const circuitOnlyMode = !stripped.replace(/\bvoid\s+(setup|loop)\s*\(\s*\)\s*\{\s*\}/g, '').trim()
    return { program, circuitOnlyMode, error: null }
  } catch (error) {
    return { program: null, circuitOnlyMode: false, error }
  }
}

export function runReadiness({ usbConnected, powerOn, issues, dirty, running, compileError, runtimeError }) {
  const shorts = issues.filter(issue => issue.severity === 'error').length
  if (shorts) return { blocked: true, tone: 'error', label: '✕ ลัดวงจร (' + shorts + ')' }
  if (!dirty && compileError) return { blocked: true, tone: 'error', label: '✕ โค้ดผิดพลาด' }
  if (!usbConnected || !powerOn) return { blocked: true, tone: 'warn', label: !usbConnected ? '⚠ ยังไม่เสียบ USB' : '⚠ ปิด Power อยู่' }
  if (dirty) return { blocked: true, tone: 'warn', label: '⚠ ยังไม่บันทึก' }
  // Runtime failures can depend on inputs. Allow a retry with the same saved code.
  if (runtimeError) return { blocked: false, tone: 'error', label: '✕ รันครั้งล่าสุดผิดพลาด' }
  if (issues.length) return { blocked: false, tone: 'warn', label: '⚠ คำเตือน (' + issues.length + ')' }
  return { blocked: false, tone: 'ok', label: running ? '✓ กำลังรัน' : '✓ พร้อมรัน' }
}
