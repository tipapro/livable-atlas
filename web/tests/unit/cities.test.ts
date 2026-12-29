import { expect, test } from 'vitest'
import type { City } from '../../src/data/format'
import { nearestCity, searchCities, topCities } from '../../src/data/cities'

test('nearestCity', () => {
  const cities: City[] = [['A', null, 'XX', 0, 0, 1], ['B', null, 'XX', 0, 1, 1]]
  const r = nearestCity(cities, 0, 0.6)
  expect(r.index).toBe(1); expect(r.km).toBeCloseTo(44.48, 1)
})

test('rank filters before limiting, skips nodata, keeps zero and population order on ties', () => {
  const cities: City[] = [
    ['A', null, 'AU', 0, 0, 2e6], ['B', null, 'AU', 0, 1, 1e6], ['C', null, 'PT', 0, 2, 9e5],
    ['D', null, 'PT', 0, 3, 5e5], ['E', null, 'PT', 0, 4, 1e5], ['F', null, 'PT', 0, 5, 5e4],
  ]
  const scores = new Uint8Array([90, 90, 255, 70, 0, 95])
  expect(topCities(cities, scores, { country: '', population: 100000 })).toEqual([0, 1, 3, 4])
  expect(topCities(cities, scores, { country: 'PT', population: 500000 })).toEqual([3])
  expect(topCities(cities, scores, { country: 'PT', population: 0 })).toEqual([5, 3, 4])
})

test('exact city takes priority over a more populous prefix even with a limit', () => {
  const cities: City[] = [['Yorkshire', null, 'XX', 0, 0, 2e5], ['York', null, 'GB', 0, 1, 1e5]]
  expect(searchCities(cities, 'York', 1)).toEqual([1])
})

test('searchCities', () => {
  const cities: City[] = [['Lisbon', 'Лиссабон', 'PT', 38.7, -9.1, 5e5], ['Lismore', null, 'AU', -28.8, 153.3, 3e4], ['Moscow', 'Москва', 'RU', 55.8, 37.6, 1e7]]
  expect(searchCities(cities, '  LIS ')).toEqual([0, 1])
  expect(searchCities(cities, 'лис')).toEqual([0])
  expect(searchCities(cities, 'мос')).toEqual([2])
  expect(searchCities(cities, '')).toEqual([])
  expect(searchCities(cities, 'li', 1)).toEqual([0])
})

test('search folds case, diacritics and ё/е', () => {
  const cities: City[] = [['Orel', 'Орёл', 'RU', 52.97, 36.06, 3e5], ['São Paulo', 'Сан-Паулу', 'BR', -23.5, -46.6, 1e7], ['Zürich', 'Цюрих', 'CH', 47.4, 8.5, 4e5], ['Yoshkar-Ola', 'Йошкар-Ола', 'RU', 56.6, 47.9, 2.5e5]]
  expect(searchCities(cities, 'орел')).toEqual([0])
  expect(searchCities(cities, 'ОРЁЛ')).toEqual([0])
  expect(searchCities(cities, 'sao p')).toEqual([1])
  expect(searchCities(cities, 'zur')).toEqual([2])
  expect(searchCities(cities, 'йошк')).toEqual([3])
})

test('city ranking follows the map across the date line and repeated worlds', () => {
  const cities: City[] = [
    ['A', null, 'FJ', -17, 179, 100], ['B', null, 'FJ', -17, -178, 90],
    ['C', null, 'NZ', -38, 178, 80], ['D', null, 'US', -14, -170, 70],
  ]
  const rank = (west: number, east: number) => topCities(cities, new Uint8Array([75, 80, 90, 92]),
    { country: '', population: 0 }, { west, east, north: -12, south: -20 })
  expect(rank(177, 183)).toEqual([1, 0])
  expect(rank(-183, -177)).toEqual([1, 0])
  expect(rank(-540, 540)).toEqual([3, 1, 0])
})

test('one city per country takes winners after filtering and before limiting, with stable ties', () => {
  const cities: City[] = Array.from({ length: 22 }, (_, i) => ['City', null, 'AU', 0, i, 150000 - i])
  cities.push(['Lisbon', null, 'PT', 38.7, -9.1, 120000], ['Small', null, 'PT', 38, -9, 5000])
  const scores = new Uint8Array(cities.length).fill(95)
  scores[0] = 90
  scores[22] = 80
  expect(topCities(cities, scores, { country: '', population: 100000, onePerCountry: true })).toEqual([1, 22])
})

test('search accepts missing hyphens and repeated spaces in compound names', () => {
  const cities: City[] = [['Saint-Étienne', 'Сент-Этьен', 'FR', 45, 4, 170000]]
  expect(searchCities(cities, 'saint   et')).toEqual([0])
  expect(searchCities(cities, 'Сент Этьен')).toEqual([0])
})
