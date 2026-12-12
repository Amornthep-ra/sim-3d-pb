const code = document.getElementById('code')
const colors = document.getElementById('sketch-colors')

// Scan whole comments and strings before identifiers so text inside them keeps its color.
const tokenPattern = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[^\n]|[^"\\\n])*"?|'(?:\\[^\n]|[^'\\\n])*'?|\b(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)[uUlLfF]*\b|\b[A-Za-z_]\w*\b/g
const types = new Set(['void', 'bool', 'boolean', 'byte', 'char', 'double', 'float', 'int', 'long', 'short', 'signed', 'unsigned', 'const', 'static', 'auto', 'Servo'])
const keywords = new Set(['if', 'else', 'switch', 'case', 'break', 'continue', 'return', 'for', 'while', 'do', 'default'])
const constants = new Set(['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'true', 'false'])

function tokenKind(token, source, end) {
  if (token.startsWith('/')) return 'comment'
  if (token.startsWith('"') || token.startsWith("'")) return 'string'
  if (/^\d/.test(token)) return 'number'
  if (types.has(token)) return 'type'
  if (keywords.has(token)) return 'keyword'
  if (constants.has(token)) return 'constant'
  if (token === 'Serial') return 'object'
  let next = end
  while (next < source.length && /\s/.test(source[next])) next++
  if (source[next] === '(') return 'call'
}

function synchronizeScroll() {
  colors.scrollLeft = code.scrollLeft
  colors.scrollTop = code.scrollTop
}

function highlight() {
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
  synchronizeScroll()
}

code.addEventListener('input', highlight)
code.addEventListener('scroll', synchronizeScroll)
new ResizeObserver(() => {
  colors.style.width = code.clientWidth + 'px'
  colors.style.height = code.clientHeight + 'px'
  synchronizeScroll()
}).observe(code)
highlight()
code.parentElement.classList.add('highlighted')
