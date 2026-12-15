export function initFold(drawWires, initialExpanded = true, onChange = () => {}) {
  const layout = document.querySelector('.lab-columns')
  const editor = layout.querySelector('.editor')
  const editorContent = editor.querySelector('.editor-content')
  const toggle = document.createElement('button')
  editor.id = 'code-panel'
  toggle.id = 'toggle-editor'
  toggle.type = 'button'
  toggle.className = 'outline'
  toggle.setAttribute('aria-controls', editor.id)
  toggle.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m9 5 7 7-7 7"/>
    </svg>
    <span></span>`
  layout.insertBefore(toggle, editor)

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

  showEditor(initialExpanded)
  toggle.addEventListener('click', () => {
    const visible = layout.classList.contains('editor-folded')
    setExpanded(visible)
    if (visible && window.matchMedia('(max-width: 700px)').matches) {
      editor.scrollIntoView({block: 'nearest'})
    }
  })

  window.addEventListener('resize', () => {
    if (!editor.inert) measureEditor()
  })
  const editorResizeObserver = new ResizeObserver(() => {
    if (!editor.inert) measureEditor()
  })
  editorResizeObserver.observe(editorContent)

  // The board changes size with its container even when the window stays the same size.
  new ResizeObserver(drawWires).observe(document.getElementById('world'))
}
