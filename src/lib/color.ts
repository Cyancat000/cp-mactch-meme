/**
 * Extracts a vivid representative color from an image URL using an offscreen canvas.
 * Falls back to dark gray (#3f3f46) on error.
 */
export async function extractDominantColor(imageUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const size = 48
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve('#3f3f46')
          return
        }
        ctx.drawImage(img, 0, 0, size, size)
        const { data } = ctx.getImageData(0, 0, size, size)

        // Weighted color bucket scoring: favor saturated & non-extreme lightness pixels
        const buckets = new Map<string, { r: number; g: number; b: number; weight: number }>()

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          const a = data[i + 3]
          if (a < 128) continue

          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          const lum = (max + min) / 510
          const sat = max === 0 ? 0 : (max - min) / max

          // Skip near-white or near-black background pixels when colorful pixels exist
          const lumScore = lum > 0.92 || lum < 0.08 ? 0.15 : 1
          const weight = (0.3 + sat * 2.2) * lumScore

          const qr = Math.round(r / 24) * 24
          const qg = Math.round(g / 24) * 24
          const qb = Math.round(b / 24) * 24
          const key = `${qr},${qg},${qb}`
          const existing = buckets.get(key)
          if (existing) {
            existing.r += r * weight
            existing.g += g * weight
            existing.b += b * weight
            existing.weight += weight
          } else {
            buckets.set(key, { r: r * weight, g: g * weight, b: b * weight, weight })
          }
        }

        let best: { r: number; g: number; b: number; weight: number } | null = null
        for (const b of buckets.values()) {
          if (!best || b.weight > best.weight) best = b
        }

        if (!best || best.weight === 0) {
          resolve('#3f3f46')
          return
        }

        const fr = Math.min(255, Math.round(best.r / best.weight))
        const fg = Math.min(255, Math.round(best.g / best.weight))
        const fb = Math.min(255, Math.round(best.b / best.weight))
        const hex = `#${[fr, fg, fb].map((v) => v.toString(16).padStart(2, '0')).join('')}`
        resolve(hex)
      } catch {
        resolve('#3f3f46')
      }
    }
    img.onerror = () => resolve('#3f3f46')
    img.src = imageUrl
  })
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').slice(0, 20) || '角色'
}
