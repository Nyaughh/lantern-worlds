import { access, readFile, rename, writeFile } from 'node:fs/promises'

function socialHead({ title, description, url, image, alt, site }) {
  const tags = {
    'og:type': 'website',
    'og:site_name': site,
    'og:title': title,
    'og:description': description,
    'og:url': url,
    'og:image': image,
    'og:image:type': 'image/jpeg',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': alt,
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': alt,
  }
  const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  return [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}">`,
    `<link rel="canonical" href="${escape(url)}">`,
    ...Object.entries(tags).map(
      ([key, value]) =>
        `<meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${escape(value)}">`,
    ),
  ].join('\n    ')
}

// Generate one static head per arrival point. No crawler has to run WebGL.
const maps = {
  shrine: {
    title: 'Akane Shrine',
    description:
      'Follow the stone lanterns through red maples and make an offering at a mountain shrine. A first-person walk in your browser.',
    alt: 'Sunlight through a red shrine gate, with glowing lanterns and a mountain pagoda.',
  },
  ridge: {
    title: 'Akane Shrine | Pagoda Overlook',
    description:
      'Start on the ridge above Akane Shrine, beside the lanterns and a towering pagoda in the mist.',
    alt: 'A glowing pagoda among red maples and mountains above Akane Shrine.',
  },
  hall: {
    title: 'Low Water',
    description:
      'Step into a sunlit tidal pool at a coastal research station. Wade across the hall and follow the sound of the sea.',
    alt: 'Tall windows cast reflections across the tidal pool at Low Water.',
  },
  deck: {
    title: 'Low Water | Sea Deck',
    description: 'Walk out onto the sea deck and use the viewer to spot the lighthouse across the water.',
    alt: 'A striped lighthouse on a rocky island seen from the sea deck at Low Water.',
  },
}
const base = 'https://3d.lh3k.dev/'
const template = await readFile('site/index.html', 'utf8')
const header = /<!--preview-->[\s\S]*?<!--\/preview-->/
if (!header.test(template)) throw new Error('Missing preview template')
for (const [id, card] of Object.entries(maps)) {
  const path = 'og/' + id + '.jpg'
  await access('site/' + path)
  const head = socialHead({
    ...card,
    site: 'Lantern Worlds',
    url: id === 'shrine' ? base : base + '?map=' + id,
    image: base + path,
  })
  await writeFile(
    'site/' + (id === 'shrine' ? 'index' : id) + '.html',
    template.replace(header, () => head),
  )
}

// Vercel checks the filesystem before rewrites. Keep / available for the
// map query rules there while retaining index.html for normal static hosts.
if (process.argv.includes('--vercel')) await rename('site/index.html', 'site/shrine.html')
