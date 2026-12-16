// One entry per tool. `status` is "live" | "beta" | "planned".
// `href` should point at the tool's page once it's built; planned tools omit it.
export const tools = [
  {
    slug: 'jackdaw',
    name: 'Jackdaw',
    latin: 'Coloeus monedula',
    description: 'JPEG, PNG and WebP conversion with resizing and smaller PNGs, plus iPhone HEIC photos, in batches. Runs entirely in your browser.',
    status: 'live',
    //badge: 'Updated',
    href: '/tools/jackdaw'
  },
  {
    slug: 'nutcracker',
    name: 'Nutcracker',
    latin: 'Nucifraga columbiana',
    description: 'Merge, trim and reorder PDF pages, no upload required.',
    status: 'live',
    href: '/tools/nutcracker'
  },
  {
    slug: 'chough',
    name: 'Chough',
    latin: 'Pyrrhocorax pyrrhocorax',
    description: 'QR code generator, with logo overlay and export sizes.',
    status: 'live',
    href: '/tools/chough'
  },
  // {
  //  slug: 'magpie',
  //  name: 'Magpie',
  //  latin: 'Pica pica',
  //  description: 'A hand-picked list of tools and links worth bookmarking.',
  //  status: 'planned'
  // },
  {
    slug: 'rook',
    name: 'Rook',
    latin: 'Corvus frugilegus',
    description: 'IPv4 and IPv6 subnet calculator.',
    status: 'live',
    //badge: 'Updated',
    href: '/tools/rook'
  },
  {
    slug: 'stellersjay',
    name: "Steller's Jay",
    latin: 'Cyanocitta stelleri',
    description: 'PoE budget and UPS runtime calculators.',
    status: 'live',
    href: '/tools/stellersjay'
  },
  {
    slug: 'bluejay',
    name: 'Blue Jay',
    latin: 'Cyanocitta cristata',
    description: 'DMX calculator: DIP switches, universes, Art-Net and sACN.',
    status: 'beta',
    href: '/tools/bluejay'
  },
  {
    slug: 'eurasianjay',
    name: 'Eurasian Jay',
    latin: 'Garrulus glandarius',
    description: 'Pull the text out of a screenshot or photo (OCR). Runs entirely in your browser.',
    status: 'live',
    href: '/tools/eurasianjay'
  },
  {
    slug: 'greenjay',
    name: 'Green Jay',
    latin: 'Cyanocorax yncas',
    description: 'Camera storage and bandwidth calculator: drives, RAID, retention days and network load.',
    status: 'live',
    href: '/tools/greenjay'
  },
  {
    slug: 'yellowbilledmagpie',
    name: 'Yellow-billed Magpie',
    latin: 'Pica nuttalli',
    description: 'RAID and NAS capacity calculator: usable space, fault tolerance, rebuild time and cost per TB for RAID, ZFS, SHR and Unraid.',
    status: 'beta',
    href: '/tools/yellowbilledmagpie'
  },
  {
    slug: 'canadajay',
    name: 'Canada Jay',
    latin: 'Perisoreus canadensis',
    description: 'Projector throw distance and lens calculator: the throw ratio a screen needs, or where to mount for a lens.',
    status: 'beta',
    href: '/tools/canadajay'
  },
  {
    slug: 'scrubjay',
    name: 'Scrub Jay',
    latin: 'Aphelocoma californica',
    description: 'Redact screenshots and photos: cover up passwords, names and faces with a solid box, pixelate or blur, then save a clean copy.',
    status: 'live',
    href: '/tools/scrubjay'
  }
];
