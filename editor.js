const code = document.getElementById('code')
const colors = document.getElementById('sketch-colors')
const lines = document.getElementById('sketch-lines')

// Scan whole comments and strings before identifiers so text inside them keeps its color.
const tokenPattern = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[^\n]|[^"\\\n])*"?|'(?:\\[^\n]|[^'\\\n])*'?|\b(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)[uUlLfF]*\b|\b[A-Za-z_]\w*\b/g
const types = new Set(['void', 'bool', 'boolean', 'byte', 'char', 'double', 'float', 'int', 'long', 'short', 'signed', 'unsigned', 'const', 'static', 'auto', 'Servo', 'String', 'DHT', 'OneWire', 'DallasTemperature', 'BH1750FVI', 'Adafruit_SHT31'])
const keywords = new Set(['if', 'else', 'switch', 'case', 'break', 'continue', 'return', 'for', 'while', 'do', 'default'])
const constants = new Set(['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'true', 'false'])

function tokenKind(token, source, end) {
  if (token.startsWith('/')) return 'comment'
  if (token.startsWith('"') || token.startsWith("'")) return 'string'
  if (/^\d/.test(token)) return 'number'
  if (types.has(token)) return 'type'
  if (keywords.has(token)) return 'keyword'
  if (constants.has(token)) return 'constant'
  if (token === 'Serial' || token === 'display' || token === 'oled' || token === 'OLED') return 'object'
  let next = end
  while (next < source.length && /\s/.test(source[next])) next++
  if (source[next] === '(') return 'call'
}

function synchronizeScroll() {
  colors.scrollLeft = code.scrollLeft
  colors.scrollTop = code.scrollTop
  lines.scrollTop = code.scrollTop
}

function highlight() {
  code.removeAttribute('aria-invalid')
  const source = code.value
  const output = document.createDocumentFragment()
  let offset = 0
  for (const match of source.matchAll(tokenPattern)) {
    const end = match.index + match[0].length
    const kind = tokenKind(match[0], source, end)
    if (!kind) continue
    output.append(source.slice(offset, match.index))
    const span = document.createElement('span')
    span.className = 'token-' + kind
    span.textContent = match[0]
    output.append(span)
    offset = end
  }
  // A final marker preserves the height of an empty line after a trailing newline.
  output.append(source.slice(offset), '\u200b')
  colors.replaceChildren(output)
  const lineCount = source.split('\n').length
  lines.textContent = Array.from({ length: lineCount }, (_, index) => index + 1).join('\n')
  synchronizeScroll()
}

// Mark only the line number. The user's source and selection stay intact.
export function markSketchError(line) {
  const marker = lines.querySelector('mark')
  if (marker) marker.replaceWith(marker.textContent)
  code.removeAttribute('aria-invalid')
  if (!Number.isInteger(line) || line < 1) return
  const numbers = lines.textContent.split('\n')
  if (line > numbers.length) return
  const tag = document.createElement('mark')
  tag.textContent = String(line)
  lines.replaceChildren(numbers.slice(0, line - 1).join('\n') + (line > 1 ? '\n' : ''),
    tag, (line < numbers.length ? '\n' : '') + numbers.slice(line).join('\n'))
  code.setAttribute('aria-invalid', 'true')
  const height = parseFloat(getComputedStyle(code).lineHeight)
  code.scrollTop = Math.max(0, (line - 0.5) * height - code.clientHeight / 2)
  synchronizeScroll()
}

code.addEventListener('input', highlight)
code.addEventListener('scroll', synchronizeScroll)
code.addEventListener('keydown', event => {
  if (event.key === 'Tab') {
    event.preventDefault()
    const start = code.selectionStart
    const end = code.selectionEnd

    if (start === end) {
      if (event.shiftKey) {
        const lineStart = code.value.lastIndexOf('\n', start - 1) + 1
        const line = code.value.slice(lineStart, start)
        const removeCount = Math.min(2, (code.value.slice(lineStart).match(/^ */) || [''])[0].length)
        if (removeCount) {
          code.setRangeText('', lineStart, lineStart + removeCount)
          code.selectionStart = code.selectionEnd = Math.max(lineStart, start - removeCount)
        }
      } else {
        code.setRangeText('  ', start, end)
        code.selectionStart = code.selectionEnd = start + 2
      }
    } else {
      const lineStart = code.value.lastIndexOf('\n', start - 1) + 1
      const selectionEnd = end > start && code.value[end - 1] === '\n' ? end - 1 : end
      const blockEnd = code.value.indexOf('\n', selectionEnd)
      const lineEnd = blockEnd === -1 ? code.value.length : blockEnd
      const block = code.value.slice(lineStart, lineEnd)

      if (event.shiftKey) {
        const lines = block.split('\n')
        let removedBeforeStart = 0
        let removedBeforeSelection = 0
        let removedTotal = 0
        const shifted = lines.map((line, index) => {
          const removeCount = Math.min(2, (line.match(/^ */) || [''])[0].length)
          if (index === 0) removedBeforeStart = removeCount
          if (lineStart + lines.slice(0, index).reduce((length, item, i) => length + item.length + (i < lines.length - 1 ? 1 : 0), 0) < start) {
            removedBeforeSelection += removeCount
          }
          removedTotal += removeCount
          return line.slice(removeCount)
        }).join('\n')
        code.setRangeText(shifted, lineStart, lineEnd)
        code.selectionStart = Math.max(lineStart, start - removedBeforeStart)
        code.selectionEnd = Math.max(code.selectionStart, end - removedTotal)
      } else {
        const shifted = block.split('\n').map(line => '  ' + line).join('\n')
        code.setRangeText(shifted, lineStart, lineEnd)
        code.selectionStart = start + 2
        code.selectionEnd = end + 2 * block.split('\n').length
      }
    }
    highlight()
    code.dispatchEvent(new Event('input', { bubbles: true }))
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    const start = code.selectionStart
    const end = code.selectionEnd
    const lineStart = code.value.lastIndexOf('\n', start - 1) + 1
    const beforeCursor = code.value.slice(lineStart, start)
    const leading = (beforeCursor.match(/^ */) || [''])[0]
    const beforeIndentEnd = beforeCursor.replace(/[ \t]+$/, '')
    const extra = beforeIndentEnd.endsWith('{') ? '  ' : ''
    const insertion = '\n' + leading + extra
    code.setRangeText(insertion, start, end)
    code.selectionStart = code.selectionEnd = start + insertion.length
    highlight()
    code.dispatchEvent(new Event('input', { bubbles: true }))
  }
})
new ResizeObserver(() => {
  colors.style.width = code.clientWidth + 'px'
  colors.style.height = code.clientHeight + 'px'
  lines.style.height = code.clientHeight + 'px'
  synchronizeScroll()
}).observe(code)
highlight()
code.parentElement.classList.add('highlighted')
