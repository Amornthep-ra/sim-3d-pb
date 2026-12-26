// Real Blockly Jigsaw Block Code Editor for Circuit By Prince Bot (NKP_ONE & Smart_Farm)
// Compiles visual jigsaw blocks directly into Arduino-style code in #code

import * as Blockly from 'blockly'
import { SKETCH_PRESETS } from './arduino/presets.js'
import {
  EMPTY_SKETCH,
  LEGACY_EMPTY_SKETCH,
  BLOCK_TEMPLATES,
  EMPTY_BLOCKLY_STATE,
  TOOLBOX,
  registerNkpBlocks,
  createDarkBlocklyTheme,
  compileWorkspaceToCode,
  compileBlocklyStateToCode,
} from './arduino/blockly-defs.js'

export { EMPTY_SKETCH, BLOCK_TEMPLATES }

// PBIDE builds for NKP_ONE only. NKP_V2 keeps the commands of this web app.
export const emptySketch = board => board?.id === 'nkp_v2' ? LEGACY_EMPTY_SKETCH : EMPTY_SKETCH
export const isEmptySketch = code => code === EMPTY_SKETCH || code === LEGACY_EMPTY_SKETCH

export function compileBlocksToCode(state, options) {
  return compileBlocklyStateToCode(state?.blockly ?? (state?.blocks ? state : null), options)
}

function isValidBlocklyState(obj) {
  if (!obj || typeof obj !== 'object') return false
  if (!obj.blocks || typeof obj.blocks !== 'object') return false
  if (!Array.isArray(obj.blocks.blocks)) return false
  return obj.blocks.blocks.length <= 500
}

function cloneState(obj) {
  return structuredClone(obj)
}

export function initBlocksEditor({
  container,
  codeEl,
  modeCodeBtn,
  modeBlockBtn,
  sketchEditorEl,
  noticeEl,
  onCodeGenerated,
  isDevMode = () => false,
  getBoard = () => null,
}) {
  if (!container || !codeEl) return null

  registerNkpBlocks()

  const hasDom = typeof document !== 'undefined' && typeof container.appendChild === 'function'
  let mode = 'code'
  let manualCodeDirty = false
  let suppressCodeInput = false
  let suppressWorkspaceEvents = false
  let blocklyState = cloneState(EMPTY_BLOCKLY_STATE)

  let workspace = null
  let mountEl = null
  let resizeObserver = null
  let darkTheme = null
  let expandedWide = false
  let prevEditorWidth = ''

  function ensureWorkspace() {
    if (!hasDom || workspace) return
    container.replaceChildren()

    const bar = document.createElement('div')
    bar.className = 'blocks-jigsaw-bar'

    const title = document.createElement('span')
    title.className = 'blocks-jigsaw-title'
    title.textContent = '🧩 ลากบล็อกจิ๊กซอว์มาต่อใน Setup / Loop'

    const actions = document.createElement('div')
    actions.className = 'blocks-jigsaw-actions'

    const cleanBtn = document.createElement('button')
    cleanBtn.type = 'button'
    cleanBtn.className = 'blocks-bar-btn'
    cleanBtn.textContent = 'จัดเรียง'
    cleanBtn.title = 'จัดเรียงบล็อกให้เป็นระเบียบ'
    cleanBtn.addEventListener('click', () => {
      if (!workspace) return
      workspace.cleanUp()
      workspace.zoomToFit?.()
    })

    const clearBtn = document.createElement('button')
    clearBtn.type = 'button'
    clearBtn.className = 'blocks-bar-btn'
    clearBtn.textContent = 'เริ่มใหม่'
    clearBtn.title = 'ล้างบล็อกทั้งหมด เหลือเฉพาะ Setup และ Loop'
    clearBtn.addEventListener('click', () => {
      if (!workspace) return
      loadBlocklyState(EMPTY_BLOCKLY_STATE, { syncCode: true })
    })

    const wideBtn = document.createElement('button')
    wideBtn.type = 'button'
    wideBtn.className = 'blocks-bar-btn is-accent'
    wideBtn.textContent = 'ขยายกว้าง'
    wideBtn.title = 'ขยายหรือย่อความกว้างพื้นที่ต่อบล็อก'
    wideBtn.addEventListener('click', () => {
      const layout = document.querySelector('.lab-columns')
      if (!layout) return
      expandedWide = !expandedWide
      if (expandedWide) {
        prevEditorWidth = layout.style.getPropertyValue('--editor-width')
        const targetW = Math.min(Math.floor(window.innerWidth * 0.72), 920)
        layout.style.setProperty('--editor-width', `${Math.max(520, targetW)}px`)
        wideBtn.textContent = 'ย่อขนาด'
      } else {
        layout.style.setProperty('--editor-width', prevEditorWidth || '400px')
        wideBtn.textContent = 'ขยายกว้าง'
      }
      requestAnimationFrame(() => {
        if (workspace) Blockly.svgResize(workspace)
        window.dispatchEvent(new Event('lab-panels-transitionend'))
      })
    })

    actions.append(cleanBtn, clearBtn, wideBtn)
    bar.append(title, actions)

    mountEl = document.createElement('div')
    mountEl.className = 'blocks-canvas-host'
    container.append(bar, mountEl)

    darkTheme ??= createDarkBlocklyTheme()
    workspace = Blockly.inject(mountEl, {
      renderer: 'zelos',
      theme: darkTheme,
      toolbox: TOOLBOX,
      sounds: false,
      trashcan: true,
      grid: {
        spacing: 24,
        length: 2,
        colour: '#1e293b',
        snap: true,
      },
      zoom: {
        controls: true,
        wheel: true,
        startScale: 0.82,
        maxScale: 1.8,
        minScale: 0.45,
        scaleSpeed: 1.15,
      },
      move: {
        scrollbars: { horizontal: true, vertical: true },
        drag: true,
        wheel: true,
      },
    })

    // Paint colored pill backgrounds on each toolbox category row to match the reference UI.
    styleToolboxCategories(mountEl)

    workspace.addChangeListener(event => {
      if (suppressWorkspaceEvents) return
      if (event.isUiEvent) return
      if (
        event.type === Blockly.Events.BLOCK_MOVE ||
        event.type === Blockly.Events.BLOCK_CHANGE ||
        event.type === Blockly.Events.BLOCK_CREATE ||
        event.type === Blockly.Events.BLOCK_DELETE
      ) {
        blocklyState = Blockly.serialization.workspaces.save(workspace)
        syncCodeFromBlocks()
      }
    })

    loadBlocklyState(blocklyState, { syncCode: false })

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (workspace && !container.hidden) {
          Blockly.svgResize(workspace)
        }
      })
      resizeObserver.observe(container)
      resizeObserver.observe(mountEl)
    }
  }

  function styleToolboxCategories(root) {
    const rows = root.querySelectorAll('.blocklyToolboxCategory, .blocklyTreeRow')
    rows.forEach((row, idx) => {
      const cat = TOOLBOX.contents[idx]
      if (!cat?.colour) return
      row.style.setProperty('--cat-pill-bg', cat.colour)
      row.style.backgroundColor = cat.colour
      row.style.borderLeft = '0'
    })
  }

  function loadBlocklyState(nextState, { syncCode = false } = {}) {
    const safe = isValidBlocklyState(nextState) ? cloneState(nextState) : cloneState(EMPTY_BLOCKLY_STATE)
    blocklyState = safe
    if (workspace) {
      // Blockly queues events. A restored project must not replay the previous
      // workspace's deletes or let Undo resurrect its blocks.
      suppressWorkspaceEvents = true
      Blockly.Events.disable()
      try {
        workspace.clear()
        Blockly.serialization.workspaces.load(safe, workspace)
        // Ensure Setup and Loop hats always exist
        const tops = workspace.getTopBlocks(false)
        if (!tops.some(b => b.type === 'nkp_setup')) {
          const s = workspace.newBlock('nkp_setup')
          s.initSvg()
          s.render()
          s.moveBy(24, 24)
        }
        if (!tops.some(b => b.type === 'nkp_loop')) {
          const l = workspace.newBlock('nkp_loop')
          l.initSvg()
          l.render()
          l.moveBy(24, 150)
        }
        blocklyState = Blockly.serialization.workspaces.save(workspace)
      } finally {
        Blockly.Events.enable()
        workspace.clearUndo()
        suppressWorkspaceEvents = false
      }
      requestAnimationFrame(() => {
        if (workspace && !container.hidden) Blockly.svgResize(workspace)
      })
    }
    if (syncCode) syncCodeFromBlocks()
  }

  function getCompiledCode(legacy = getBoard()?.id === 'nkp_v2') {
    if (workspace) return compileWorkspaceToCode(workspace, { legacy })
    return compileBlocklyStateToCode(blocklyState, { legacy })
  }

  function writeCode(code) {
    suppressCodeInput = true
    codeEl.value = code
    codeEl.dispatchEvent(new Event('input', { bubbles: true }))
    suppressCodeInput = false
  }

  function syncCodeFromBlocks(force = false) {
    if (manualCodeDirty && !force) {
      const ok = window.confirm('คุณได้แก้ไขโค้ดด้วยตนเองไว้ในโหมด Code ต้องการเขียนทับด้วยโค้ดจากบล็อกหรือไม่?')
      if (!ok) return false
    }
    const generated = getCompiledCode()
    writeCode(generated)
    manualCodeDirty = false
    showNotice('')
    if (typeof onCodeGenerated === 'function') onCodeGenerated(generated)
    return true
  }

  function showNotice(msg, isWarn = false) {
    if (!noticeEl) return
    noticeEl.textContent = msg
    noticeEl.hidden = !msg
    noticeEl.classList.toggle('is-warn', Boolean(isWarn))
  }

  function setMode(nextMode, { restoring = false } = {}) {
    if (nextMode !== 'code' && nextMode !== 'blocks') return
    if (nextMode === 'blocks' && !restoring && manualCodeDirty &&
        typeof window !== 'undefined' && typeof window.confirm === 'function') {
      const ok = window.confirm('คุณได้แก้ไขโค้ดด้วยตนเองไว้ในโหมด Code ต้องการสลับไปโหมด Block Code หรือไม่?')
      if (!ok) return
    }
    mode = nextMode
    const isBlocks = mode === 'blocks'
    if (modeCodeBtn) modeCodeBtn.setAttribute('aria-pressed', String(!isBlocks))
    if (modeBlockBtn) modeBlockBtn.setAttribute('aria-pressed', String(isBlocks))
    if (sketchEditorEl) sketchEditorEl.hidden = isBlocks
    const codeLabel = typeof document !== 'undefined' ? document.getElementById('code-label') : null
    if (codeLabel) codeLabel.hidden = isBlocks
    container.hidden = !isBlocks

    if (isBlocks) {
      ensureWorkspace()
      if (manualCodeDirty) {
        showNotice('กำลังดู Block Code — โค้ดที่แก้เองในโหมด Code ยังคงอยู่จนกว่าจะแก้ไขบล็อกหรือเลือกเทมเพลต', true)
      } else {
        showNotice('')
      }
      if (!restoring && !manualCodeDirty) syncCodeFromBlocks()
      if (workspace) {
        requestAnimationFrame(() => {
          Blockly.svgResize(workspace)
          styleToolboxCategories(mountEl)
        })
      }
    } else {
      if (manualCodeDirty) {
        showNotice('โหมด Code: แก้ไขโค้ดด้วยตนเองได้อิสระ (อาจไม่ซิงก์กลับเป็นบล็อกอัตโนมัติ)', true)
      } else {
        showNotice('')
      }
    }
  }

  codeEl.addEventListener('input', () => {
    if (suppressCodeInput) return
    if (mode === 'code') {
      manualCodeDirty = true
      showNotice('แก้ไขโค้ดด้วยตนเองแล้ว — หากสลับไป Block Code โค้ดที่แก้เองอาจไม่ซิงก์กลับเป็นบล็อกอัตโนมัติ', true)
    }
  })

  if (modeCodeBtn) modeCodeBtn.addEventListener('click', () => setMode('code'))
  if (modeBlockBtn) modeBlockBtn.addEventListener('click', () => setMode('blocks'))

  function applyTemplate(templateId) {
    if (!isDevMode()) return
    const tpl = BLOCK_TEMPLATES.find(t => t.id === templateId)
    if (!tpl) return
    if (manualCodeDirty && !window.confirm('คุณได้แก้ไขโค้ดด้วยตนเองไว้ ต้องการแทนที่ด้วยเทมเพลตบล็อกนี้หรือไม่?')) {
      return
    }
    loadBlocklyState(tpl.blockly, { syncCode: false })
    manualCodeDirty = false
    showNotice('')
    if (mode === 'blocks') syncCodeFromBlocks(true)
  }

  function serializeBlocks() {
    if (workspace) {
      blocklyState = Blockly.serialization.workspaces.save(workspace)
    }
    return { mode, blockly: cloneState(blocklyState) }
  }

  function restoreBlocks(snapshot) {
    if (!isValidBlocklyState(snapshot?.blockly)) {
      return restoreTemplate(codeEl.value)
    }
    loadBlocklyState(snapshot.blockly, { syncCode: false })
    // Projects saved before Block Code matched PBIDE: the blocks are intact, so write the new code.
    const current = getCompiledCode()
    if (codeEl.value !== current && codeEl.value === getCompiledCode(true)) writeCode(current)
    const matches = codeEl.value === current
    manualCodeDirty = !matches && !(isDevMode() && SKETCH_PRESETS.some(p => p.code === codeEl.value))
    setMode(snapshot.mode === 'blocks' && matches ? 'blocks' : 'code', { restoring: true })
  }

  // Legacy saved sketches have no block data. Only teachers can reconstruct
  // a template from a matching sketch.
  function restoreTemplate(code) {
    const preset = isDevMode() && SKETCH_PRESETS.find(p => p.code === code)
    const tpl = isDevMode() && BLOCK_TEMPLATES.find(t => t.id === preset?.id || compileBlocksToCode(t) === code)
    loadBlocklyState(tpl ? tpl.blockly : EMPTY_BLOCKLY_STATE, { syncCode: false })
    if (isEmptySketch(code) && code !== emptySketch(getBoard())) writeCode(emptySketch(getBoard()))
    manualCodeDirty = !tpl && Boolean(code) && !isEmptySketch(code)
    setMode('code')
    return tpl ? tpl.id : null
  }

  return {
    setMode,
    getMode: () => mode,
    syncCodeFromBlocks,
    applyTemplate,
    restoreTemplate,
    serializeBlocks,
    restoreBlocks,
  }
}
