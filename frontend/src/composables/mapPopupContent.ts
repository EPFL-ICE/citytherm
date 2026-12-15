// Define table properties (extracted from TableTab.vue)
const tableProperties = [
  { key: 'city', label: 'City', unit: '' },
  { key: 'id', label: 'Cell ID', unit: '' },
  { key: 'LCZ', label: 'LCZ', unit: '' },
  { key: 'description', label: 'Description', unit: '' },
  { key: 'Building height', label: 'Building height', unit: 'm' },
  { key: 'Height varability', label: 'Height variability', unit: 'm' },
  { key: 'Sky view factor', label: 'Sky view factor', unit: '-' },
  { key: 'Frontal area index', label: 'Frontal area index', unit: '-' },
  { key: 'Aspect ratio', label: 'Aspect ratio', unit: '-' },
  { key: 'Building cover fraction', label: 'Building cover fraction', unit: '-' },
  {
    key: 'Impervious surface cover fraction',
    label: 'Impervious surface cover fraction',
    unit: '-'
  },
  { key: 'Pervious surface cover fraction', label: 'Pervious surface cover fraction', unit: '-' },
  { key: 'Water cover fraction', label: 'Water cover fraction', unit: '-' },
  { key: 'Intersections', label: 'Road intersections', unit: '-' },
  { key: 'Length primary road', label: 'Length primary roads', unit: 'm' },
  { key: 'Length secondary road', label: 'Length secondary roads', unit: 'm' },
  { key: 'Length highway', label: 'Length highway', unit: 'm' },
  { key: 'Irradiance_S', label: 'Irradiation summer', unit: 'kWh/m^2' },
  { key: 'Irradiance_W', label: 'Irradiation winter', unit: 'kWh/m^2' },
  { key: 'LST_mean', label: 'LST', unit: '°C' }
]

// Create a map for quick lookup of labels
const propertyLabels: Record<string, string> = {}
tableProperties.forEach((prop) => {
  propertyLabels[prop.key] = prop.label
})

// Mapping of layer groups to their relevant properties (using the same keys as tableProperties)
const layerGroupProperties: Record<string, string[]> = {
  urban_morphology: ['Building height', 'Sky view factor', 'Frontal area index', 'Aspect ratio'],
  land_cover_fraction: [
    'Building cover fraction',
    'Impervious surface cover fraction',
    'Pervious surface cover fraction',
    'Water cover fraction'
  ],
  roads: ['Length primary road', 'Length secondary road', 'Length highway', 'Intersections'],
  local_climate_zones: ['LCZ', 'description'],
  irradiance: ['Irradiance_S', 'Irradiance_W'],
  land_surface_temperature: ['LST_mean']
}

// Helper function to get layer group ID from layer ID
function getLayerGroupId(layerId: string): string | null {
  // Remove '-layer' suffix if present
  const baseLayerId = layerId.replace('-layer', '')

  // Map layer IDs to group IDs
  const layerToGroupMap: Record<string, string> = {
    building_height: 'urban_morphology',
    sky_view_factor: 'urban_morphology',
    frontal_area: 'urban_morphology',
    aspect_ratio: 'urban_morphology',
    building_fraction: 'land_cover_fraction',
    impervious_fraction: 'land_cover_fraction',
    pervious_fraction: 'land_cover_fraction',
    water_fraction: 'land_cover_fraction',
    primary_road_len: 'roads',
    secondary_road_len: 'roads',
    highway_len: 'roads',
    intersections: 'roads',
    lcz_typology: 'local_climate_zones',
    irr_summer: 'irradiance',
    irr_winter: 'irradiance',
    LST_mean: 'land_surface_temperature'
  }

  return Object.prototype.hasOwnProperty.call(layerToGroupMap, baseLayerId)
    ? layerToGroupMap[baseLayerId]
    : null
}

export function buildPopupContent(
  properties: Record<string, unknown> | null,
  label: string,
  layerId: string
): HTMLElement {
  const content = document.createElement('div')
  content.className = 'popup-content'

  if (!properties) {
    content.textContent = 'No data available'
    return content
  }

  const heading = document.createElement('h3')
  const { id, col_index: colIndex, row_index: rowIndex } = properties
  const hasHeaderProperties = id !== undefined || colIndex !== undefined || rowIndex !== undefined
  heading.textContent = hasHeaderProperties
    ? `${label} (${id === undefined ? '' : `ID: ${String(id)}`})`
    : label
  content.append(heading)

  const layerGroupId = getLayerGroupId(layerId)
  if (!layerGroupId) return content

  const relevantProperties = layerGroupProperties[layerGroupId]
  const table = document.createElement('table')
  table.className = 'popup-table'
  const body = table.createTBody()

  for (const [key, value] of Object.entries(properties)) {
    if (!relevantProperties.includes(key) || value === null || value === undefined) {
      continue
    }

    const row = body.insertRow()
    const nameCell = row.insertCell()
    nameCell.className = 'property-name'
    nameCell.textContent = propertyLabels[key]

    const valueCell = row.insertCell()
    valueCell.className = 'property-value'
    const formattedValue = typeof value === 'number' ? Math.round(value * 100) / 100 : value
    valueCell.textContent = String(formattedValue)
  }

  content.append(table)
  return content
}
