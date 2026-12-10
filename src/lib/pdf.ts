// PDF simples de texto, sem biblioteca: A4, fontes Helvetica do próprio leitor
// de PDF, quebra de linha, várias páginas e rodapé com "Página X de Y".
// Acentos do português saem pela codificação WinAnsi (Latin-1). Emojis e
// caracteres fora dela viram "?" ou somem.

export interface PdfBlock {
  text: string
  size?: number
  bold?: boolean
  /** cor RGB de 0 a 1 */
  color?: [number, number, number]
  /** espaço antes do bloco, em pontos */
  gap?: number
  /** recuo à esquerda, em pontos (para listas) */
  indent?: number
  /** marcador desenhado no recuo, ex.: "•" */
  bullet?: string
}

const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN = 56
const FOOTER = 32

// Larguras (em milésimos do tamanho da fonte) dos caracteres 32 a 126.
// prettier-ignore
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]
// prettier-ignore
const HELVETICA_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611,
  611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
]

// Caracteres fora do Latin-1 que existem na WinAnsi.
const WIN_ANSI_EXTRA: Record<string, number> = {
  '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97,
}

/** Texto em bytes WinAnsi (um caractere por byte, guardado numa string "binária"). */
export function toWinAnsi(text: string): string {
  let out = ''
  for (const ch of text.normalize('NFC')) {
    const code = ch.codePointAt(0)!
    if (code === 0x09) out += ' '
    else if (code >= 0x20 && code <= 0x7e) out += ch
    else if (code >= 0xa0 && code <= 0xff) out += ch
    else if (WIN_ANSI_EXTRA[ch] != null) out += String.fromCharCode(WIN_ANSI_EXTRA[ch])
    else if (code < 0x20 || (code >= 0x7f && code < 0xa0)) continue
    else if (code > 0xffff || (code >= 0x2600 && code <= 0x27bf)) continue // emoji e símbolos: some
    else out += '?'
  }
  return out
}

/** Largura de um texto já em WinAnsi, em pontos. */
function widthOf(win: string, size: number, bold: boolean): number {
  const table = bold ? HELVETICA_BOLD : HELVETICA
  let w = 0
  for (const ch of win) {
    const c = ch.charCodeAt(0)
    if (c >= 32 && c <= 126) w += table[c - 32]
    else {
      // Letra acentuada: usa a largura da letra sem acento; o resto, uma largura média.
      const base = String.fromCharCode(c).normalize('NFD').charCodeAt(0)
      w += base >= 32 && base <= 126 ? table[base - 32] : 556
    }
  }
  return (w * size) / 1000
}

/** Quebra o texto em linhas que cabem na largura (palavras longas demais são cortadas). */
export function wrap(text: string, maxWidth: number, size: number, bold = false): string[] {
  const lines: string[] = []
  for (const paragraph of toWinAnsi(text.replace(/\r/g, '')).split('\n')) {
    let line = ''
    for (const word of paragraph.split(/ +/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word
      if (widthOf(candidate, size, bold) <= maxWidth) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      // Palavra maior que a linha inteira: corta em pedaços.
      let rest = word
      while (widthOf(rest, size, bold) > maxWidth) {
        let n = rest.length
        while (n > 1 && widthOf(rest.slice(0, n), size, bold) > maxWidth) n--
        lines.push(rest.slice(0, n))
        rest = rest.slice(n)
      }
      line = rest
    }
    lines.push(line)
  }
  return lines
}

function escape(win: string): string {
  return win.replace(/[\\()]/g, (c) => `\\${c}`)
}

interface PlacedLine {
  page: number
  x: number
  y: number
  text: string
  size: number
  bold: boolean
  color: [number, number, number]
}

/** Monta o PDF. `footer` recebe a página e o total e devolve o texto do rodapé. */
export function createPdf(
  blocks: PdfBlock[],
  options: { title?: string; footer?: (page: number, total: number) => string } = {},
): Uint8Array {
  const placed: PlacedLine[] = []
  let page = 0
  let y = PAGE_H - MARGIN
  const bottom = MARGIN + FOOTER

  for (const b of blocks) {
    const size = b.size ?? 11
    const bold = b.bold ?? false
    const color = b.color ?? [0.1, 0.1, 0.12]
    const indent = b.indent ?? 0
    const leading = size * 1.35
    const lines = wrap(b.text, PAGE_W - 2 * MARGIN - indent, size, bold)
    y -= b.gap ?? 0
    lines.forEach((text, i) => {
      if (y - size < bottom) {
        page++
        y = PAGE_H - MARGIN
      }
      y -= size
      if (i === 0 && b.bullet) placed.push({ page, x: MARGIN + indent - 12, y, text: toWinAnsi(b.bullet), size, bold, color })
      placed.push({ page, x: MARGIN + indent, y, text, size, bold, color })
      y -= leading - size
    })
  }

  const total = page + 1
  const objects: string[] = []
  // 1 catálogo, 2 páginas, 3 Helvetica, 4 Helvetica-Bold, 5 informações; depois, página e conteúdo de cada folha.
  const pageIds = Array.from({ length: total }, (_, i) => 6 + i * 2)
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${total} >>`
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
  objects[5] = `<< /Title (${escape(toWinAnsi(options.title ?? ''))}) /Producer (Skyro) >>`

  for (let p = 0; p < total; p++) {
    const ops: string[] = []
    for (const l of placed.filter((l) => l.page === p)) {
      ops.push(
        `BT /${l.bold ? 'F2' : 'F1'} ${l.size} Tf ${l.color.map((c) => c.toFixed(3)).join(' ')} rg ${l.x.toFixed(2)} ${l.y.toFixed(2)} Td (${escape(l.text)}) Tj ET`,
      )
    }
    if (options.footer) {
      const text = toWinAnsi(options.footer(p + 1, total))
      ops.push(`BT /F1 8 Tf 0.45 0.45 0.5 rg ${MARGIN} ${(MARGIN - 8).toFixed(2)} Td (${escape(text)}) Tj ET`)
    }
    const stream = ops.join('\n')
    const pageId = pageIds[p]
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId + 1} 0 R >>`
    objects[pageId + 1] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  }

  // Cada caractere é um byte, então o tamanho da string é a posição em bytes.
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'
  const offsets: number[] = []
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = out.length
    out += `${id} 0 obj\n${objects[id]}\nendobj\n`
  }
  const xref = out.length
  out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`
  for (let id = 1; id < objects.length; id++) out += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`

  const bytes = new Uint8Array(out.length)
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff
  return bytes
}
