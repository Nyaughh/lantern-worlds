import type { Arrival } from '@nyaughh/lantern'

export type Region = 'coast' | 'pass'
export const regions = {
  coast: { name: 'Low Water' },
  pass: { name: 'Akane Shrine' },
}
export interface Landmark extends Arrival {
  id: string
  region: Region
  name: string
  pin: [number, number]
}
export const sites: Landmark[] = [
  {
    id: 'hall',
    region: 'coast',
    name: 'Tidal hall',
    position: [-5.84, 0, 10.23],
    yaw: -0.479,
    pitch: -0.035,
    pin: [26.5, 58.6],
  },
  {
    id: 'deck',
    region: 'coast',
    name: 'Sea deck',
    position: [-1.87, 0, -16.64],
    yaw: -0.164,
    pitch: 0.078,
    pin: [19.1, 34],
  },
  {
    id: 'shrine',
    region: 'pass',
    name: 'Shrine approach',
    position: [0, 0, 16],
    yaw: 0,
    pitch: 0.1,
    pin: [69.1, 58.1],
  },
  {
    id: 'ridge',
    region: 'pass',
    name: 'Pagoda overlook',
    position: [-1.1, 1.05, -8.25],
    yaw: 0.574,
    pitch: 0.148,
    pin: [86.9, 33.6],
  },
]

export class Atlas {
  private target = 2
  private current = 0
  private readonly pins: HTMLButtonElement[] = []
  private readonly element = document.getElementById('atlas')!
  private readonly tabs = Array.from(this.element.querySelectorAll<HTMLButtonElement>('.switch button'))
  constructor(
    private go: (destination: Landmark) => void,
    private onMove: () => void,
  ) {
    for (const [i, s] of sites.entries()) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'pin'
      button.id = 'pin-' + s.id
      button.style.left = s.pin[0] + '%'
      button.style.top = s.pin[1] + '%'
      button.setAttribute('aria-label', regions[s.region].name + ' · ' + s.name)
      button.innerHTML = '<svg class="pin-icon"><use href="#i-pin"/></svg><span>' + s.name + '</span>'
      button.onclick = () => this.select(i)
      button.onfocus = () => {
        if (button.matches(':focus-visible')) this.select(i)
      }
      this.pins.push(button)
      document.getElementById('pins')!.appendChild(button)
    }
    for (const t of this.tabs) t.onclick = () => this.select(t.dataset.side === 'coast' ? 0 : 2)
    this.element.querySelector<HTMLElement>('.illustration')!.onclick = (e) => {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
      const x = ((e.clientX - r.left) * 100) / r.width,
        y = ((e.clientY - r.top) * 100) / r.height
      const offset = x < 48 ? 0 : 2
      this.select(offset + (y < 43 ? 1 : 0))
    }
    document.getElementById('coast-label')!.onclick = () => this.select(0)
    document.getElementById('pass-label')!.onclick = () => this.select(2)
    document.getElementById('go')!.onclick = () => this.confirm()
    const breakpoint = matchMedia('(max-aspect-ratio:11/10)')
    breakpoint.addEventListener('change', () => this.select(this.target))
  }
  open(region: Region, x: number, z: number) {
    const first = region === 'coast' ? 0 : 2
    const dist = (s: Landmark) => Math.hypot(x - s.position[0], z - s.position[2])
    this.current = dist(sites[first]) <= dist(sites[first + 1]) ? first : first + 1
    this.select(first === 0 ? 2 : 0, true)
  }
  select(i: number, quiet = false) {
    if (!quiet && this.target !== i) this.onMove()
    this.target = i
    const point = sites[i]
    this.element.dataset.side = point.region
    this.tabs.forEach((t) => t.classList.toggle('active', t.dataset.side === point.region))
    this.pins.forEach((p, j) => {
      p.setAttribute('aria-pressed', String(j === i))
      p.classList.toggle('here', this.current === j)
      p.tabIndex =
        matchMedia('(max-aspect-ratio:11/10)').matches && point.region !== sites[j].region ? -1 : 0
      p.title = sites[j].name + (this.current === j ? ' · Current area' : '')
    })
    document.getElementById('point-name')!.textContent = point.name
  }
  key(k: string) {
    if (['ArrowRight', 'ArrowLeft', 'KeyA', 'KeyD'].includes(k)) this.select((this.target + 2) % 4)
    else if (['ArrowDown', 'ArrowUp', 'KeyS', 'KeyW'].includes(k)) this.select(this.target ^ 1)
    else return false
    return true
  }
  confirm() {
    this.go(sites[this.target])
  }
}
