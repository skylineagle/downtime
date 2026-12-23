export function wrapText(context: CanvasRenderingContext2D, text: string, width: number) {
  return text.split(' ').reduce<string[]>((lines, word) => {
    const line = `${lines.at(-1) ?? ''} ${word}`.trim()
    return context.measureText(line).width > width ? [...lines, word] : [...lines.slice(0, -1), line]
  }, [''])
}
