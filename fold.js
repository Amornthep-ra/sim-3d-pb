const EDITOR_WIDTH_KEY = 'nkp-editor-width'
const OUTPUT_HEIGHT_KEY = 'nkp-output-height'
const MOBILE_HEIGHT_KEY = 'nkp-editor-mobile-height'
const DEFAULT_WIDTH = 400
const MIN_WIDTH = 280
const MIN_OUTPUT_HEIGHT = 96
const MIN_CODE_HEIGHT = 120

export function initFold(drawWires, initialExpanded = true, onChange = () => {}) {
  const layout = document.querySelector('.lab-columns')
  const editor = layout.querySelector('.editor')
  const editorContent = editor.querySelector('.editor-content')
  const outputPanel = editorContent.querySelector('.output-panel')
  const toggle = document.createElement('button')
  editor.id = 'code-panel'
  toggle.id = 'toggle-editor'
  toggle.type = 'button'
  toggle.className = 'outline'
  toggle.setAttribute('aria-controls', editor.id)
  toggle.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m15 5-7 7 7 7"/>
    </svg>
    <span></span>`
  layout.insertBefore(toggle, editor)

  // Left-edge horizontal resize handle (desktop) / top-edge vertical handle (mobile)
  const resizeX = document.createElement('div')
  resizeX.className = 'editor-resize-x'
  resizeX.setAttribute('role', 'separator')
  resizeX.setAttribute('aria-orientation', 'vertical')
  resizeX.setAttribute('aria-label', 'ลากเพื่อยืดหรือย่อความกว้างแผงเขียนโค้ด (ดับเบิลคลิกเพื่อรีเซ็ต)')
  resizeX.title = 'ลากซ้าย-ขวาเพื่อยืด/ย่อช่องเขียนโค้ด · ดับเบิลคลิกเพื่อรีเซ็ต'
  resizeX.tabIndex = 0
  editor.prepend(resizeX)

  // Horizontal splitter between code area and Serial/OLED/Plotter output panel
  let resizeY = null
  if (outputPanel) {
    resizeY = document.createElement('div')
    resizeY.className = 'editor-resize-y'
    resizeY.setAttribute('role', 'separator')
    resizeY.setAttribute('aria-orientation', 'horizontal')
    resizeY.setAttribute('aria-label', 'ลากขึ้น-ลงเพื่อปรับสัดส่วนช่องเขียนโค้ดกับช่องผลลัพธ์ (ดับเบิลคลิกเพื่อรีเซ็ต)')
    resizeY.title = 'ลากขึ้น-ลงเพื่อยืด/ย่อความสูงช่องเขียนโค้ด · ดับเบิลคลิกเพื่อรีเซ็ต'
    resizeY.tabIndex = 0
    editorContent.insertBefore(resizeY, outputPanel)
  }

  const isMobile = () => window.matchMedia('(max-width: 700px)').matches

  function clampWidth(width) {
    const layoutW = layout.clientWidth || window.innerWidth
    const maxW = Math.max(MIN_WIDTH + 60, Math.floor(layoutW * 0.84))
    return Math.round(Math.max(MIN_WIDTH, Math.min(maxW, width)))
  }

  function applyWidth(width, persist = false) {
    const clamped = clampWidth(width)
    layout.style.setProperty('--editor-width', `${clamped}px`)
    if (persist) {
      try { localStorage.setItem(EDITOR_WIDTH_KEY, String(clamped)) } catch {}
    }
    return clamped
  }

  function clampOutputHeight(height) {
    const contentH = editorContent.clientHeight || editor.clientHeight || 600
    const maxH = Math.max(MIN_OUTPUT_HEIGHT + 40, Math.floor(contentH - MIN_CODE_HEIGHT - 120))
    return Math.round(Math.max(MIN_OUTPUT_HEIGHT, Math.min(maxH, height)))
  }

  function applyOutputHeight(height, persist = false) {
    if (!outputPanel) return
    if (height == null) {
      editorContent.style.removeProperty('--output-height')
      outputPanel.classList.remove('has-custom-height')
      if (persist) {
        try { localStorage.removeItem(OUTPUT_HEIGHT_KEY) } catch {}
      }
      return
    }
    const clamped = clampOutputHeight(height)
    editorContent.style.setProperty('--output-height', `${clamped}px`)
    outputPanel.classList.add('has-custom-height')
    if (persist) {
      try { localStorage.setItem(OUTPUT_HEIGHT_KEY, String(clamped)) } catch {}
    }
  }

  function applyMobileHeight(height, persist = false) {
    if (height == null) {
      editor.style.removeProperty('--editor-mobile-height')
      if (persist) {
        try { localStorage.removeItem(MOBILE_HEIGHT_KEY) } catch {}
      }
      return
    }
    const minH = 220
    const maxH = Math.max(minH + 80, Math.floor(window.innerHeight * 0.85))
    const clamped = Math.round(Math.max(minH, Math.min(maxH, height)))
    editor.style.setProperty('--editor-mobile-height', `${clamped}px`)
    if (persist) {
      try { localStorage.setItem(MOBILE_HEIGHT_KEY, String(clamped)) } catch {}
    }
  }

  // Restore saved sizes if present
  try {
    const savedW = Number(localStorage.getItem(EDITOR_WIDTH_KEY))
    if (Number.isFinite(savedW) && savedW >= MIN_WIDTH) applyWidth(savedW, false)
    else applyWidth(DEFAULT_WIDTH, false)

    const savedOutH = Number(localStorage.getItem(OUTPUT_HEIGHT_KEY))
    if (Number.isFinite(savedOutH) && savedOutH >= MIN_OUTPUT_HEIGHT) {
      requestAnimationFrame(() => applyOutputHeight(savedOutH, false))
    }

    const savedMobH = Number(localStorage.getItem(MOBILE_HEIGHT_KEY))
    if (Number.isFinite(savedMobH) && savedMobH >= 220) applyMobileHeight(savedMobH, false)
  } catch {
    applyWidth(DEFAULT_WIDTH, false)
  }

  function measureEditor() {
    const styles = getComputedStyle(editor)
    const borders = parseFloat(styles.borderTopWidth) + parseFloat(styles.borderBottomWidth)
    editor.style.setProperty('--editor-height', `${editorContent.scrollHeight + borders}px`)
  }

  function showEditor(visible) {
    const wasFolded = layout.classList.contains('editor-folded')
    if (!wasFolded) measureEditor()
    layout.classList.toggle('editor-folded', !visible)
    editor.inert = !visible
    editor.setAttribute('aria-hidden', String(!visible))
    toggle.setAttribute('aria-expanded', String(visible))
    toggle.title = visible ? 'พับแผงโค้ด' : 'เปิดแผงโค้ด'
    toggle.setAttribute('aria-label', toggle.title)
    toggle.querySelector('span').textContent = toggle.title
    if (visible && wasFolded) {
      requestAnimationFrame(() => {
        if (!editor.inert) measureEditor()
      })
    }
  }

  function setExpanded(visible) {
    showEditor(visible)
    onChange(visible)
    let fallbackTimer = null
    const finish = () => {
      if (fallbackTimer) clearTimeout(fallbackTimer)
      window.dispatchEvent(new Event('lab-panels-transitionend'))
      layout.removeEventListener('transitionend', finish)
    }
    layout.addEventListener('transitionend', finish)
    fallbackTimer = setTimeout(finish, 320)
  }

  // Drag handler for panel width (desktop) or panel height (mobile)
  resizeX.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    event.preventDefault()
    resizeX.setPointerCapture?.(event.pointerId)
    layout.classList.add('resizing-editor')
    resizeX.classList.add('active')
    const startX = event.clientX
    const startY = event.clientY
    const startW = editor.getBoundingClientRect().width
    const startH = editor.getBoundingClientRect().height
    const mobile = isMobile()

    const onMove = move => {
      if (move.pointerId !== event.pointerId) return
      if (mobile) {
        applyMobileHeight(startH + (startY - move.clientY), false)
      } else {
        applyWidth(startW + (startX - move.clientX), false)
      }
    }
    const onEnd = end => {
      if (end.type !== 'blur' && end.pointerId !== event.pointerId) return
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      window.removeEventListener('blur', onEnd)
      layout.classList.remove('resizing-editor')
      resizeX.classList.remove('active')
      if (mobile) {
        applyMobileHeight(editor.getBoundingClientRect().height, true)
      } else {
        applyWidth(editor.getBoundingClientRect().width, true)
      }
      measureEditor()
      drawWires()
      window.dispatchEvent(new Event('lab-panels-transitionend'))
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    window.addEventListener('blur', onEnd)
  })

  resizeX.addEventListener('dblclick', () => {
    if (isMobile()) applyMobileHeight(null, true)
    else applyWidth(DEFAULT_WIDTH, true)
    measureEditor()
    drawWires()
    window.dispatchEvent(new Event('lab-panels-transitionend'))
  })

  resizeX.addEventListener('keydown', event => {
    if (isMobile()) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const step = event.shiftKey ? 48 : 20
    const current = editor.getBoundingClientRect().width
    applyWidth(current + (event.key === 'ArrowLeft' ? step : -step), true)
    drawWires()
  })

  // Drag handler for vertical code-vs-output split
  if (resizeY && outputPanel) {
    resizeY.addEventListener('pointerdown', event => {
      if (event.button !== 0 && event.pointerType === 'mouse') return
      event.preventDefault()
      resizeY.setPointerCapture?.(event.pointerId)
      layout.classList.add('resizing-editor')
      resizeY.classList.add('active')
      const startY = event.clientY
      const startOutH = outputPanel.getBoundingClientRect().height

      const onMove = move => {
        if (move.pointerId !== event.pointerId) return
        applyOutputHeight(startOutH + (startY - move.clientY), false)
      }
      const onEnd = end => {
        if (end.type !== 'blur' && end.pointerId !== event.pointerId) return
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onEnd)
        window.removeEventListener('pointercancel', onEnd)
        window.removeEventListener('blur', onEnd)
        layout.classList.remove('resizing-editor')
        resizeY.classList.remove('active')
        applyOutputHeight(outputPanel.getBoundingClientRect().height, true)
        measureEditor()
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onEnd)
      window.addEventListener('pointercancel', onEnd)
      window.addEventListener('blur', onEnd)
    })

    resizeY.addEventListener('dblclick', () => {
      applyOutputHeight(null, true)
      measureEditor()
    })

    resizeY.addEventListener('keydown', event => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
      event.preventDefault()
      const step = event.shiftKey ? 40 : 16
      const current = outputPanel.getBoundingClientRect().height
      applyOutputHeight(current + (event.key === 'ArrowUp' ? step : -step), true)
    })
  }

  showEditor(initialExpanded)
  toggle.addEventListener('click', () => {
    const visible = layout.classList.contains('editor-folded')
    setExpanded(visible)
    if (visible && isMobile()) {
      editor.scrollIntoView({ block: 'nearest' })
    }
  })

  window.addEventListener('resize', () => {
    if (!isMobile()) {
      const curW = parseFloat(layout.style.getPropertyValue('--editor-width')) || DEFAULT_WIDTH
      applyWidth(curW, false)
    }
    if (outputPanel?.classList.contains('has-custom-height')) {
      const curOut = parseFloat(editorContent.style.getPropertyValue('--output-height'))
      if (Number.isFinite(curOut)) applyOutputHeight(curOut, false)
    }
    if (!editor.inert) measureEditor()
  })
  const editorResizeObserver = new ResizeObserver(() => {
    if (!editor.inert) measureEditor()
  })
  editorResizeObserver.observe(editorContent)

  // The board changes size with its container even when the window stays the same size.
  new ResizeObserver(drawWires).observe(document.getElementById('world'))
}
