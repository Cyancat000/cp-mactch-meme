import type { ContentBorderStyle } from '@/types/chart'

export const DEFAULT_TEXT_CORNER_RADIUS = 12

export function resolveContentBorder(item: ContentBorderStyle) {
  return {
    width: item.borderWidth ?? 4, // Preserve the thickness of existing image borders.
    color: item.borderColor ?? '#3f3f46',
    opacity: item.borderOpacity ?? 0,
  }
}

export function splitTextBackground(value: string): { color: string; opacity: number } {
  // Existing templates store the background as a CSS rgba() string.
  const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(value)
  if (rgba) {
    const color = '#' + rgba.slice(1, 4).map((channel) => Math.min(255, Number(channel)).toString(16).padStart(2, '0')).join('')
    return { color, opacity: Math.min(1, Number(rgba[4] ?? 1)) }
  }
  if (/^#[0-9a-f]{6}$/i.test(value)) return { color: value, opacity: 1 }
  return { color: '#f4f4f5', opacity: value === 'transparent' ? 0 : 1 }
}

export function textBackgroundWithOpacity(color: string, opacity: number): string {
  const rgb = [1, 3, 5].map((offset) => parseInt(color.slice(offset, offset + 2), 16))
  return `rgba(${rgb.join(',')},${opacity})`
}
