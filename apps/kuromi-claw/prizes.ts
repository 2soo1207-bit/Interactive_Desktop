import silhouettes from './outlines.json'

export interface Outline { width: number; height: number; points: number[] }
export interface Prize {
  shade: string
  doll: string
  swatch: string
  outline?: Outline
  // Product outline in the same top-left, 300-pixel-high photo coordinates.
  caseShape: 'tube' | 'palette' | 'compact'
  plastic: readonly number[]
}

// Add one entry per prize. Transparent replacement PNGs supply their own silhouettes.
// The supplied opaque studio photos use measured boundaries from outlines.json.
function prize(id: string, swatch: string, plastic: number[] = []): Prize {
  const base = new URL('../../app-assets/Kuromi game/', document.baseURI)
  return {
    shade: id.split('_').at(-1)!,
    doll: new URL('Dolls/' + id + '.png', base).href,
    swatch: new URL('Swatch/' + swatch, base).href,
    outline: (silhouettes as Record<string, Outline>)[id],
    caseShape: id.includes('_MECP_') ? 'palette' : id.includes('_FB_') ? 'compact' : 'tube',
    plastic,
  }
}

export const prizes: readonly Prize[] = [
  prize('Kuromi_BWT_Laydown', 'BWT_Lip Swatch_Laydown.jpg', [35,131,40,125,53,121,57,123,102,213,102,220,107,227,113,229,119,246,117,250,99,257,94,253,76,221,79,216,78,208,73,201,67,200]),
  prize('Kuromi_FB_City Mauve', 'Blush_Face Swatch_City Mauve.jpg', [82,201,91,190,105,183,121,181,136,186,148,195,152,203,147,207,146,216,151,222,151,233,145,245,136,252,124,257,109,256,97,251,88,243,82,233,81,224,86,220,90,212,88,205]),
  prize('Kuromi_MECP_Butter Mousse', 'MECP_Butter Mousse.jpg', [74,180,160,179,162,195,157,201,154,209,155,220,161,225,160,236,151,241,146,251,145,260,92,260,90,249,85,239,77,233,77,227,82,220,82,210,77,204,74,202]),
  prize('Kuromi_GLG_Rose Glaze', 'Glazy Lip Glow_Lip Swatch_34_Rose Glaze.jpg', [68,216,78,211,83,205,85,200,151,167,156,172,163,188,144,201,133,204,124,208,121,217,79,236]),
  prize('Kuromi_BWT_Mauve Silhouette', 'BWT_Mauve Silhouette.jpg', [36,128,42,122,57,118,61,125,104,213,104,220,110,227,115,228,122,245,101,255,96,251,77,222,80,215,78,207,73,201,69,199]),
  prize('Kuromi_FB_Nude Peach', 'Blush_Face Swatch_Nude Peach.jpg', [82,201,91,190,105,183,121,181,136,186,148,195,152,203,147,207,146,216,151,222,151,233,145,245,136,252,124,257,109,256,97,251,88,243,82,233,81,224,86,220,90,212,88,205]),
  prize('Kuromi_VLT_Silent Pink', 'Kuromi EDT_Lip Swatch_VLT_Silent Pink (1).jpg', [164,102,175,103,184,108,151,195,143,197,139,205,140,214,135,216,129,252,124,253,105,247,111,230,117,224,119,216,117,214]),
  prize('Kuromi_MECP_Stolen Pink', 'MECP_Stolen Pink.jpg', [77,182,163,182,163,197,158,203,156,213,159,223,163,226,162,237,154,244,149,260,93,262,91,249,85,241,79,235,79,228,85,220,85,212,81,204,77,201]),
  prize('Kuromi_BWT_Pink Guava', 'BWT_Lip Swatch_Pink Guava.jpg', [177,125,181,124,197,132,170,195,162,195,158,201,157,210,160,217,145,249,141,254,121,250,122,239,129,226,128,218]),
  prize('Kuromi_FB_Smoked Petal', 'Blush_Face Swatch_Smoked Petal.jpg', [80,198,88,186,100,179,114,177,130,181,140,189,146,199,142,205,141,213,146,220,145,231,136,243,123,250,109,251,94,247,84,240,78,228,78,220,82,214,83,205]),
]

