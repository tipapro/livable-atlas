import type { City } from './format'

const R = 6371.0088 // km
const rad = Math.PI / 180

// Great-circle (haversine) distance to the closest city; linear scan.
export function nearestCity(cities: City[], lat: number, lon: number): { index: number; km: number } {
  let index = -1, best = Infinity
  cities.forEach((c, k) => {
    const h = Math.sin((c[3] - lat) * rad / 2) ** 2 + Math.cos(lat * rad) * Math.cos(c[3] * rad) * Math.sin((c[4] - lon) * rad / 2) ** 2
    if (h < best) { best = h; index = k }
  })
  return { index, km: 2 * R * Math.asin(Math.sqrt(Math.min(best, 1))) }
}

export interface Bounds { west: number; east: number; north: number; south: number }
export interface CityFilter { country: string; population: number; onePerCountry?: boolean }
export const DEFAULT_FILTER: CityFilter = { country: '', population: 100_000 }

// Cities are already in population order, so stable sorting breaks ties in favour of larger cities.
export function topCities(cities: City[], scores: Uint8Array, { country, population, onePerCountry }: CityFilter, bounds?: Bounds): number[] {
  const out: number[] = []
  for (let i = 0; i < cities.length && cities[i][5] >= population; i++) {
    const [, , code, lat, lon] = cities[i]
    if (scores[i] > 100 || (country && country !== code)) continue
    if (bounds) {
      // First copy of this longitude at or east of the unwrapped west edge.
      const x = lon + 360 * Math.ceil((bounds.west - lon) / 360)
      if (x > bounds.east || lat < bounds.south || lat > bounds.north) continue
    }
    out.push(i)
  }
  out.sort((a, b) => scores[b] - scores[a])
  if (!onePerCountry || country) return out.slice(0, 20)
  const winners = new Map<string, number>()
  for (const i of out) {
    const code = cities[i][2]
    if (!winners.has(code)) winners.set(code, i)
    if (winners.size === 20) break
  }
  return [...winners.values()]
}

// NFD already folds ё→е and й→и; done the same way for the query and the names, so it only adds matches.
export const normalizeName = (s: string) => s.trim().toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[\s\p{Pd}]+/gu, ' ')

const normalized = new WeakMap<City[], [string, string][]>()

export const exactName = (city: City, q: string) =>
  normalizeName(city[0]) === normalizeName(q) || normalizeName(city[1] ?? '') === normalizeName(q)

// Exact names first, then prefixes on either name, each in population order.
export function searchCities(cities: City[], query: string, limit = 10): number[] {
  const q = normalizeName(query)
  const out: number[] = []
  if (!q) return out
  let names = normalized.get(cities)
  if (!names) normalized.set(cities, (names = cities.map(c => [normalizeName(c[0]), normalizeName(c[1] ?? '')])))
  const exact: number[] = []
  for (let i = 0; i < cities.length && exact.length < limit; i++) {
    const [a, b] = names[i]
    if (a === q || b === q) exact.push(i)
    else if (out.length < limit && (a.startsWith(q) || b.startsWith(q))) out.push(i)
  }
  return exact.concat(out).slice(0, limit)
}
