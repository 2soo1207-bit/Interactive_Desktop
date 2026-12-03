export type Step = 'start' | 'camera' | 'frame' | 'edit' | 'save'
export interface Photo { id: string; canvas: HTMLCanvasElement; thumbnail: string }
export interface Slot { x: number; y: number; width: number; height: number }
export interface Layout { width: number; height: number; slots: readonly Slot[]; footerY: number }
type RGB = readonly [number, number, number]
export interface FrameColorCorrection { from: RGB; to: RGB }
export interface Frame {
  id: string; name: string; description: string; thumbnail: string; image: string | null
  background: string; ink: string; photoBackground: string; radius: number
  border?: string; layout?: Layout; footer?: boolean
  cutoutWindows?: boolean
  backgroundCorrection?: FrameColorCorrection
}
export interface Filter {
  id: string; name: string; brightness: number; contrast: number; saturation: number
  tint: readonly [number, number, number]; fade: number
}
export interface StickerAsset { id: string; name: string; thumbnail: string; image: string; width: number }
export interface Sticker { id: string; assetId: string; x: number; y: number; width: number; rotation: number }

// Exact 2x artwork coordinates. Transparent photo windows are 1266 x 712px.
export const LAYOUT: Layout = {
  width: 1448, height: 4344, footerY: 4200,
  slots: [407, 1179, 1951, 2723].map(y => ({ x: 92, y, width: 1266, height: 712 })),
}

// Each group holds the original PNG and the photo-window coordinates for that artwork.
export const FRAME_GROUPS: readonly { name: string; frames: readonly Frame[] }[] = [
  {
    name: 'WHITE',
    frames: [{
      id: 'white', name: 'WHITE', description: '3CE WHITE',
      thumbnail: 'frames/Frame_W.png', image: 'frames/Frame_W.png',
      background: '#FFFFFF', ink: '#151515', photoBackground: '#FFFFFF', radius: 0,
      footer: false, layout: LAYOUT,
    }],
  },
  {
    name: 'BLACK',
    frames: [{
      id: 'black', name: 'BLACK', description: '3CE BLACK',
      thumbnail: 'frames/Frame_B.png', image: 'frames/Frame_B.png',
      background: '#000000', ink: '#FFFFFF', photoBackground: '#000000', radius: 0,
      footer: false, layout: LAYOUT,
    }],
  },
  {
    name: 'LIME',
    frames: [{
      id: 'lime', name: 'LIME', description: '3CE LIME',
      thumbnail: 'frames/Frame_L.png', image: 'frames/Frame_L.png',
      background: '#E0EC89', ink: '#151515', photoBackground: '#E0EC89', radius: 0,
      footer: false, layout: LAYOUT,
      backgroundCorrection: { from: [224, 237, 127], to: [224, 236, 137] },
    }],
  },
  {
    name: 'KUROMI',
    frames: [{
      id: 'kuromi', name: 'KUROMI', description: '3CE × Kuromi',
      thumbnail: 'frames/Frame_Kuromi.png', image: 'frames/Frame_Kuromi.png',
      background: '#e8e8e9', ink: '#151515', photoBackground: '#e8e8e9', radius: 0,
      footer: false, layout: LAYOUT,
    }],
  },
  {
    name: 'LIP PILLOW',
    frames: [{
      id: 'pillow', name: 'LIP PILLOW', description: '3CE Pillow',
      thumbnail: 'frames/Frame_Pillow.png', image: 'frames/Frame_Pillow.png',
      background: '#e8e8e9', ink: '#151515', photoBackground: '#e8e8e9', radius: 0,
      footer: false,
      layout: {
        width: 1448, height: 4344, footerY: 4200,
        slots: [534, 1306, 2078, 2850].map(y => ({ x: 92, y, width: 1266, height: 712 })),
      },
    }],
  },
]
export const FRAMES = FRAME_GROUPS.flatMap(group => group.frames)

// Natural-strength tones. Edit these numbers to change both preview and export.
export const FILTERS: readonly Filter[] = [
  { id: 'original', name: 'Original', brightness: 1, contrast: 1, saturation: 1, tint: [0, 0, 0], fade: 0 },
  { id: 'bright', name: 'Bright', brightness: 1.1, contrast: .98, saturation: 1.02, tint: [0, 0, 0], fade: 0 },
  { id: 'warm', name: 'Warm', brightness: 1.02, contrast: 1.02, saturation: 1.02, tint: [8, 2, -5], fade: 0 },
  { id: 'cool', name: 'Cool', brightness: 1.03, contrast: .99, saturation: .97, tint: [-5, 1, 8], fade: 0 },
  { id: 'bw', name: 'B&W', brightness: 1.02, contrast: 1.07, saturation: 0, tint: [0, 0, 0], fade: 0 },
  { id: 'vintage', name: 'Vintage', brightness: 1.01, contrast: .92, saturation: .78, tint: [8, 3, -4], fade: .04 },
  { id: 'soft', name: 'Pink / Soft', brightness: 1.06, contrast: .94, saturation: .92, tint: [7, 0, 4], fade: 0 },
  { id: 'contrast', name: 'High Contrast', brightness: 1, contrast: 1.16, saturation: 1.04, tint: [0, 0, 0], fade: 0 },
]

export const STICKERS: readonly StickerAsset[] = [
  { id: 'kuromi-1', name: '쿠로미 이어 로프', thumbnail: 'stickers/Sticker_Kuromi_1.png', image: 'stickers/Sticker_Kuromi_1.png', width: .34 },
  { id: 'kuromi-2', name: '핑크 로프', thumbnail: 'stickers/Sticker_Kuromi_2.png', image: 'stickers/Sticker_Kuromi_2.png', width: .42 },
  { id: 'kuromi-3', name: '쿠로미', thumbnail: 'stickers/Sticker_Kuromi_3.png', image: 'stickers/Sticker_Kuromi_3.png', width: .28 },
  { id: 'kuromi-4', name: 'WANTED', thumbnail: 'stickers/Sticker_Kuromi_4.png', image: 'stickers/Sticker_Kuromi_4.png', width: .4 },
  { id: 'picnic-1', name: '피치', thumbnail: 'stickers/Sticker_Picnic_1.png', image: 'stickers/Sticker_Picnic_1.png', width: .26 },
  { id: 'picnic-2', name: '리프', thumbnail: 'stickers/Sticker_Picnic_2.png', image: 'stickers/Sticker_Picnic_2.png', width: .3 },
  { id: 'picnic-3', name: '스프라우트', thumbnail: 'stickers/Sticker_Picnic_3.png', image: 'stickers/Sticker_Picnic_3.png', width: .28 },
]

const assets = import.meta.glob('./assets/**/*.{png,svg,webp,jpg,jpeg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export function assetURL(path: string) {
  const url = assets[`./assets/${path}`]
  if (!url) throw new Error(`Photo Booth 에셋을 찾을 수 없습니다: ${path}`)
  return url
}
export const layoutOf = (frame: Frame) => frame.layout ?? LAYOUT
