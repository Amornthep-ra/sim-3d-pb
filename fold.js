export function initFold(drawWires) {
  const layout = document.querySelector('.lab-columns')
  const editor = layout.querySelector('.editor')
  const toggle = document.createElement('button')
  editor.id = 'code-panel'
  toggle.id = 'toggle-editor'
  toggle.type = 'button'
  toggle.className = 'outline'
  toggle.setAttribute('aria-controls', editor.id)
  toggle.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="3"/>
      <path d="M15 4v16M8 9l3 3-3 3"/>
    </svg>
    <span></span>`
  document.getElementById('run-state').before(toggle)

  function showEditor(visible) {
    editor.hidden = !visible
    layout.classList.toggle('editor-folded', !visible)
    toggle.setAttribute('aria-expanded', String(visible))
    toggle.title = visible ? 'พับแผงโค้ด' : 'เปิดแผงโค้ด'
    toggle.querySelector('span').textContent = toggle.title
  }

  showEditor(true)
  toggle.addEventListener('click', () => {
    showEditor(editor.hidden)
    if (!editor.hidden && window.matchMedia('(max-width: 700px)').matches) {
      editor.scrollIntoView({block: 'nearest'})
    }
  })

  // The board changes size with its container even when the window stays the same size.
  new ResizeObserver(drawWires).observe(document.getElementById('world'))
}
