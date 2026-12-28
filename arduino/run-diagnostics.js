import { compile } from './compiler.js'
import { checkPbide } from './pbide.js'

// Inspect only saved revisions. The interpreter still owns all hardware effects.
export function inspectSketch(source, board) {
  const stripped = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').trim()
  try {
    const program = stripped ? compile(source, board) : null
    const circuitOnlyMode = !stripped.replace(/^\s*#include[^\n]*/gm, '')
      .replace(/\bvoid\s+(setup|loop)\s*\(\s*\)\s*\{\s*(NKP_ONE\s*\(\s*\)\s*;)?\s*\}/g, '').trim()
    // PBIDE has no NKP_V2 board.
    const pbide = circuitOnlyMode || board?.id === 'nkp_v2' ? [] : checkPbide(program)
    return { program, circuitOnlyMode, error: null, pbide }
  } catch (error) {
    return { program: null, circuitOnlyMode: false, error, pbide: [] }
  }
}

export function runReadiness({ usbConnected, powerOn, hasPower, needsUpload, issues, dirty, running, compileError, runtimeError }) {
  const shorts = issues.filter(issue => issue.severity === 'error').length
  if (shorts) return { blocked: true, tone: 'error', label: '✕ ลัดวงจร (' + shorts + ')' }
  if (!dirty && compileError) return { blocked: true, tone: 'error', label: '✕ โค้ดผิดพลาด' }
  if (!hasPower || !powerOn) return { blocked: true, tone: 'warn', label: !hasPower ? '⚠ บอร์ดไม่มีไฟ' : '⚠ ปิด Power อยู่' }
  if (dirty) return { blocked: true, tone: 'warn', label: '⚠ ยังไม่บันทึก' }
  if (needsUpload && !usbConnected && !running) return { blocked: true, tone: 'warn', label: '⚠ เสียบ USB เพื่ออัปโหลด' }
  // Runtime failures can depend on inputs. Allow a retry with the same saved code.
  if (runtimeError) return { blocked: false, tone: 'error', label: '✕ รันครั้งล่าสุดผิดพลาด' }
  if (issues.length) return { blocked: false, tone: 'warn', label: '⚠ คำเตือน (' + issues.length + ')' }
  return { blocked: false, tone: 'ok', label: running ? '✓ กำลังรัน' : '✓ พร้อมรัน' }
}
