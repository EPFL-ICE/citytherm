import { describe, expect, it } from 'vitest'
import { buildPopupContent } from './mapPopupContent'

describe('buildPopupContent', () => {
  it('renders the label, ID, and description as literal text', () => {
    const label = '<i>Climate zone</i>'
    const id = '<b>12</b>'
    const description = '<strong>Buildings & parks</strong>'
    const popup = buildPopupContent({ id, description }, label, 'lcz_typology-layer')

    expect(popup.querySelector('h3')?.textContent).toBe(`${label} (ID: ${id})`)
    expect(popup.querySelector('.property-value')?.textContent).toBe(description)
    expect(popup.querySelector('i, b, strong')).toBeNull()
  })

  it('rounds numbers and skips empty or unrelated properties', () => {
    const popup = buildPopupContent(
      { 'Building height': 12.345, 'Sky view factor': null, description: 'Other layer' },
      'Building height',
      'building_height-layer'
    )

    expect(popup.querySelectorAll('tbody tr')).toHaveLength(1)
    expect(popup.querySelector('.property-value')?.textContent).toBe('12.35')
  })

  it('handles missing data and layers without a property table', () => {
    expect(buildPopupContent(null, 'Map', 'baselayer').textContent).toBe('No data available')
    expect(buildPopupContent({ id: 1 }, 'Map', 'baselayer').querySelector('table')).toBeNull()
    expect(buildPopupContent({ id: 1 }, 'Map', 'toString-layer').querySelector('table')).toBeNull()
  })
})
