// Open the space in front of the line cap enough for both corners of a thick stroke
// to fit inside the triangle. The round outline also softens the three vertices.
export function getEdgeArrowShape(lineWidth: number) {
  const length = 10 + lineWidth * 1.05
  const halfWidth = 4 + lineWidth * 0.63
  const strokeWidth = Math.min(2.75, Math.max(1.8, 1.4 + lineWidth * 0.14))
  const slope = halfWidth / length
  const tip = (lineWidth / 2 + 0.5) * Math.hypot(1, slope) / slope
  const back = tip - length
  return {
    d: `M ${back} ${-halfWidth} L ${tip} 0 L ${back} ${halfWidth} Z`,
    length,
    halfWidth,
    strokeWidth,
    clearance: Math.max(0, tip + strokeWidth / 2 - 5),
  }
}
