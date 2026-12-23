// Real photography from Unsplash (https://unsplash.com), used under the Unsplash License
// (free for commercial use, no permission required; attribution appreciated, not required).
// Images are hot-linked from images.unsplash.com as Unsplash's guidelines ask. Each entry is the photo's CDN id.
// To swap a picture, replace its id (open the photo on unsplash.com → right-click the image → copy address → take "photo-…").
// If a photo ever fails to load, <Media> falls back to a generated illustration so the layout never breaks.
export const PHOTO_POOLS: Record<string, string[]> = {
  'valley-dawn': ['photo-1490682143684-14369e18dce8', 'photo-1500964757637-c85e8a162699', 'photo-1604223190546-a43e4c7f29d7', 'photo-1542224566-6e85f2e6772f'], // misty hills, golden light
  'lake-mist': ['photo-1560996025-95b43d543770', 'photo-1506385131333-6cd291d2501a', 'photo-1610817118922-a7374b775fd9', 'photo-1758243488339-10c80d530943'], // lakes in morning mist
  'acacia-sunset': ['photo-1770843093638-1941ee5cbc64', 'photo-1547471080-7cc2caa01a7e', 'photo-1516026672322-bc52d61a55d5', 'photo-1761078206756-68d3023f3021', 'photo-1586348943529-beaae6c28db9', 'photo-1535759554012-8cbbc491f0b7'], // savanna, acacia, golden hour
  'forest-light': ['photo-1603994758908-a1b89e13ccf9', 'photo-1438179152657-8ce7dfda4f0b', 'photo-1549737328-8b9f3252b927', 'photo-1690228835828-efe337fc128d'], // sunbeams through trees
  'night-sky': ['photo-1515705576963-95cad62945b6', 'photo-1505506874110-6a7a69069a08', 'photo-1538370965046-79c0d6907d47', 'photo-1760709072133-2472415b05f4'], // milky way
  'pool-day': ['photo-1667987566780-3b31fa5485c8', 'photo-1777872721419-f738c532df1f', 'photo-1777872721345-dccb2989f646', 'photo-1781039869379-5561fe260d26'], // lodge pools
  'lodge-window': ['photo-1779218449605-792bf0bef5e0', 'photo-1779216175784-a67b6da108bb', 'photo-1761782791727-3994283faa88', 'photo-1782846484501-d4b1c5b57953', 'photo-1764977224678-65ab06ea020a', 'photo-1607712617949-8c993d290809'], // lodge interiors, deck bath
  'dining-table': ['photo-1787250230750-5090d8516d97', 'photo-1782038523078-809d9185d7ee', 'photo-1782309088597-535ff360bde3'], // long table outdoors, garden dining
  celebration: ['photo-1758810411905-04fb6f9396e1', 'photo-1677677403344-029c7fcd7300', 'photo-1523438885200-e635ba2c371e', 'photo-1505944357431-27579db47558'], // outdoor ceremonies
  trail: ['photo-1501554728187-ce583db33af7', 'photo-1762635293732-6cece59da6fb', 'photo-1592859600972-1b0834d83747', 'photo-1562593028-1fe2d15bde36'], // hiking trails
  summit: ['photo-1515822565665-f1462222eb4c', 'photo-1760301269447-fbc82b5a8d14', 'photo-1758300245541-a2804f1b3f3d', 'photo-1759049219585-4feb729fb018'], // peaks and hikers
  garden: ['photo-1612806527197-42af2b64884a', 'photo-1773244398609-a4085e26b7c6', 'photo-1778594006034-230d11763ebb', 'photo-1594498653385-d5172c532c00'], // gardens
  spa: ['photo-1600334089648-b0d9d3028eb2', 'photo-1620733723572-11c53f73a416', 'photo-1696841212541-449ca29397cc', 'photo-1772616748530-7cd73053f326'], // spa and wellness
  campfire: ['photo-1475483768296-6163e08872a1', 'photo-1478131143081-80f7f84ca84d', 'photo-1486679679458-629f321a617c', 'photo-1758272959885-4e656ec2df61'], // campfire evenings
}
export const unsplashUrl = (id: string, width = 1200) => `https://images.unsplash.com/${id.replace(/^unsplash:/, '')}?auto=format&fit=crop&q=70&w=${width}`
/** 'demo:<scene>#<seed>' → one photo of that theme; the seed picks which, so neighbouring cards differ. */
export function pickPhoto(scene: string, seed?: number): string | null {
  const pool = PHOTO_POOLS[scene]
  return pool ? pool[Math.abs(Math.trunc(seed ?? 0)) % pool.length]! : null
}
