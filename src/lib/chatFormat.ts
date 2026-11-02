function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatInline(value: string) {
  return escapeHtml(value)
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, '$1<em>$2</em>')
}

function inline(value: string) {
  const parts: string[] = []
  const pattern = /`([^`\n]+)`/g
  let last = 0
  for (const match of value.matchAll(pattern)) {
    const index = match.index ?? 0
    const code = match[1] ?? ''
    parts.push(formatInline(value.slice(last, index)))
    parts.push(`<code>${escapeHtml(code)}</code>`)
    last = index + match[0].length
  }
  parts.push(formatInline(value.slice(last)))
  return parts.join('')
}

function splitRow(line: string) {
  const trimmed = line.trim()
  if (!trimmed.includes('|')) return null
  let body = trimmed
  if (body.startsWith('|')) body = body.slice(1)
  if (body.endsWith('|')) body = body.slice(0, -1)
  const cells = body.split('|').map((cell) => cell.trim())
  return cells.length >= 2 ? cells : null
}

function isSeparator(line: string) {
  const cells = splitRow(line)
  return !!cells && cells.every((cell) => /^:?-{3,}:?$/.test(cell))
}

function isTableStart(lines: string[], index: number) {
  const current = lines[index]
  const next = lines[index + 1]
  return !!current && !!next && splitRow(current) !== null && isSeparator(next)
}

function pad(cells: string[], width: number) {
  const next = cells.slice(0, width)
  while (next.length < width) next.push('')
  return next
}

function readTable(lines: string[], start: number) {
  const headerLine = lines[start] ?? ''
  const header = splitRow(headerLine) ?? []
  let index = start + 2
  const rows: string[][] = []
  while (index < lines.length) {
    const rowLine = lines[index]
    if (!rowLine?.trim() || isSeparator(rowLine)) break
    const cells = splitRow(rowLine)
    if (!cells) break
    rows.push(cells)
    index += 1
  }
  const head = header
    .map((cell, cellIndex) => `<th class="${cellIndex === 0 ? '' : 'num'}">${inline(cell)}</th>`)
    .join('')
  const body = rows
    .map((row) => {
      const cells = pad(row, header.length)
        .map((cell, cellIndex) => `<td class="${cellIndex === 0 ? '' : 'num'}">${inline(cell)}</td>`)
        .join('')
      return `<tr>${cells}</tr>`
    })
    .join('')
  return {
    html: `<div class="md-table"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`,
    next: index,
  }
}

export function renderAssistant(source: string) {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const blocks: string[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]
    if (!line?.trim()) {
      index += 1
      continue
    }
    if (isTableStart(lines, index)) {
      const table = readTable(lines, index)
      blocks.push(table.html)
      index = table.next
      continue
    }
    if (/^#{1,3}\s+/.test(line)) {
      blocks.push(`<p class="md-title">${inline(line.replace(/^#{1,3}\s+/, ''))}</p>`)
      index += 1
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length) {
        const item = lines[index]
        if (!item || !/^[-*]\s+/.test(item)) break
        items.push(`<li>${inline(item.replace(/^[-*]\s+/, ''))}</li>`)
        index += 1
      }
      blocks.push(`<ul>${items.join('')}</ul>`)
      continue
    }
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length) {
        const item = lines[index]
        if (!item || !/^\d+\.\s+/.test(item)) break
        items.push(`<li>${inline(item.replace(/^\d+\.\s+/, ''))}</li>`)
        index += 1
      }
      blocks.push(`<ol>${items.join('')}</ol>`)
      continue
    }
    const paragraph: string[] = []
    while (index < lines.length) {
      const current = lines[index]
      if (
        !current?.trim() ||
        isTableStart(lines, index) ||
        /^#{1,3}\s+/.test(current) ||
        /^[-*]\s+/.test(current) ||
        /^\d+\.\s+/.test(current)
      ) {
        break
      }
      paragraph.push(inline(current.trim()))
      index += 1
    }
    blocks.push(`<p>${paragraph.join('<br>')}</p>`)
  }

  return blocks.join('')
}
