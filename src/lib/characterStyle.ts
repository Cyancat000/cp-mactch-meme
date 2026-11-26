import type { CharacterNode, GlobalAvatarStyle } from '@/types/chart'

export function resolveCharacterStyle(character: CharacterNode, global: GlobalAvatarStyle) {
  const individual = character.styleMode === 'individual'
  const borderColorMode = (individual ? character.borderColorMode : null) ?? global.borderColorMode
  const customBorderColor = individual && character.borderColorMode
    ? character.customBorderColor
    : global.customBorderColor
  const borderColor = borderColorMode === 'auto-avatar'
    ? character.dominantColor || '#3f3f46'
    : borderColorMode === 'custom' ? customBorderColor : '#3f3f46'

  return {
    size: (individual ? character.size : null) ?? global.size,
    borderWidth: (individual ? character.borderWidth : null) ?? global.borderWidth,
    borderColorMode,
    customBorderColor,
    borderColor,
    showName: individual ? character.showName : global.showName,
    imageZoom: individual ? character.imageZoom : 1,
    imageOffsetX: individual ? character.imageOffsetX : 0,
    imageOffsetY: individual ? character.imageOffsetY : 0,
  }
}
