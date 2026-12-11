import { useFeatureSelections } from '@/stores/useFeatureSelections'
import type { MapLayerMouseEvent, Map as MapLibre } from 'maplibre-gl'
import { Popup as MapLibrePopup } from 'maplibre-gl'
import { onUnmounted, ref, type Ref } from 'vue'
import { buildPopupContent } from './mapPopupContent'

// Interface for tracking attached event listeners
interface EventListeners {
  [key: string]: {
    click?: (e: MapLayerMouseEvent) => void
    mousemove?: (e: MapLayerMouseEvent) => void
    mouseleave?: () => void
  }
}

// Type definition for the return type to avoid inference issues
interface MapEventsReturn {
  hoveredFeature: Ref<Record<string, any> | null>
  selectedFeatureId: Ref<string | undefined>
  attachPopupListeners: (layerId: string, layerLabel: string) => void
  detachPopupListeners: (layerId: string) => void
  detachAllPopupListeners: () => void
  cleanup: () => void
}

/**
 * Composable for managing map layer event listeners and popups
 */
export function useMapEvents(
  mapRef: Ref<MapLibre | undefined>,
  popupOptions = {}
): MapEventsReturn {
  // State refs exposed by the composable
  const hoveredFeature = ref<Record<string, any> | null>(null)
  const selectedFeatureId = ref<string | undefined>(undefined)

  // Private state
  const currentFeatureId = ref<string | undefined>(undefined)
  const attachedEventListeners: EventListeners = {}

  // Initialize the hover popup with default + custom options
  const hoverPopup = new MapLibrePopup({
    closeButton: false,
    closeOnClick: false,
    maxWidth: '500px',
    className: 'feature-popup',
    ...popupOptions
  })

  // Get the selections store
  const featureSelections = useFeatureSelections()

  /**
   * Handle layer click events
   */
  function handleLayerClick(_layerId: string, layerLabel: string, e: MapLayerMouseEvent): void {
    if (!e.features || e.features.length === 0 || !mapRef.value) return

    const feature = e.features[0]

    // Handle selection if this is a selectable layer
    // For now, we'll assume all layers can be selected
    // In a more sophisticated implementation, we might want to check if the layer is in a specific list
    featureSelections.toggleFromFeature(feature, 'id')

    // Generate unique ID for clicked feature
    const featureId =
      feature.id?.toString() ||
      JSON.stringify(feature.properties) +
        (feature.geometry.type === 'Point'
          ? feature.geometry.coordinates.toString()
          : e.lngLat.toString())

    // Save this as the selected feature
    selectedFeatureId.value = featureId
    hoveredFeature.value = feature.properties

    // Stop event propagation
    e.preventDefault()
  }

  /**
   * Handle layer mousemove events
   */
  function handleLayerMouseMove(layerId: string, layerLabel: string, e: MapLayerMouseEvent): void {
    if (!e.features || e.features.length === 0 || !mapRef.value) return

    const feature = e.features[0]
    mapRef.value.getCanvas().style.cursor = 'pointer'

    // Generate a unique ID for this feature
    const featureId =
      feature.id?.toString() ||
      JSON.stringify(feature.properties) +
        (feature.geometry.type === 'Point'
          ? feature.geometry.coordinates.toString()
          : e.lngLat.toString())

    // Only update if we've moved to a different feature
    if (currentFeatureId.value !== featureId) {
      // Reset the previous hovered feature state
      if (currentFeatureId.value) {
        const featureStateParams: any = { source: feature.source }
        // Add sourceLayer if it exists in the feature
        if (feature.sourceLayer) {
          featureStateParams.sourceLayer = feature.sourceLayer
        }
        // Add id - using the feature.id if available, otherwise using our generated featureId
        if (feature.id !== undefined) {
          featureStateParams.id = feature.id
        } else {
          featureStateParams.id = currentFeatureId.value
        }
        mapRef.value.setFeatureState(featureStateParams, { hover: false })
      }

      // Set the new hovered feature state
      const featureStateParams: any = { source: feature.source }
      // Add sourceLayer if it exists in the feature
      if (feature.sourceLayer) {
        featureStateParams.sourceLayer = feature.sourceLayer
      }
      // Add id - using the feature.id if available, otherwise using our generated featureId
      if (feature.id !== undefined) {
        featureStateParams.id = feature.id
      } else {
        featureStateParams.id = featureId
      }
      mapRef.value.setFeatureState(featureStateParams, { hover: true })

      currentFeatureId.value = featureId
      hoveredFeature.value = feature.properties

      // Format popup content
      const popupContent = buildPopupContent(feature.properties, layerLabel, layerId)

      hoverPopup.setLngLat(e.lngLat).setDOMContent(popupContent).addTo(mapRef.value)
    }
  }

  /**
   * Handle layer mouseleave events
   */
  function handleLayerMouseLeave(): void {
    if (!mapRef.value) return
    mapRef.value.getCanvas().style.cursor = ''
    currentFeatureId.value = undefined

    hoverPopup.remove()
    hoveredFeature.value = null
  }

  /**
   * Attach popup listeners to a layer
   */
  function attachPopupListeners(layerId: string, layerLabel: string): void {
    if (!mapRef.value) return

    // First detach any existing listeners for this layer
    detachPopupListeners(layerId)

    // Create bound handler functions
    const clickHandler = (e: MapLayerMouseEvent) => handleLayerClick(layerId, layerLabel, e)
    const mouseMoveHandler = (e: MapLayerMouseEvent) => handleLayerMouseMove(layerId, layerLabel, e)
    const mouseLeaveHandler = () => handleLayerMouseLeave()

    // Store handlers for later removal
    attachedEventListeners[layerId] = {
      click: clickHandler,
      mousemove: mouseMoveHandler,
      mouseleave: mouseLeaveHandler
    }

    // Attach event listeners to the map
    mapRef.value.on('click', layerId, clickHandler)
    mapRef.value.on('mousemove', layerId, mouseMoveHandler)
    mapRef.value.on('mouseleave', layerId, mouseLeaveHandler)
  }

  /**
   * Detach popup listeners from a layer
   */
  function detachPopupListeners(layerId: string): void {
    if (!mapRef.value) return

    const listeners = attachedEventListeners[layerId]
    if (!listeners) return

    // Remove each listener type if it exists
    if (listeners.click) {
      mapRef.value.off('click', layerId, listeners.click)
    }

    if (listeners.mousemove) {
      mapRef.value.off('mousemove', layerId, listeners.mousemove)
    }

    if (listeners.mouseleave) {
      mapRef.value.off('mouseleave', layerId, listeners.mouseleave)
    }

    // Remove from tracking object
    delete attachedEventListeners[layerId]
  }

  /**
   * Detach all popup listeners
   */
  function detachAllPopupListeners(): void {
    if (!mapRef.value) return

    Object.keys(attachedEventListeners).forEach((layerId) => {
      detachPopupListeners(layerId)
    })
  }

  /**
   * Clean up resources
   */
  function cleanup(): void {
    detachAllPopupListeners()

    if (hoverPopup) {
      hoverPopup.remove()
    }

    hoveredFeature.value = null
    selectedFeatureId.value = undefined
    currentFeatureId.value = undefined
  }

  // Auto-cleanup when component unmounts
  onUnmounted(() => {
    cleanup()
  })

  // Return values and methods to be used by the component
  return {
    // State
    hoveredFeature,
    selectedFeatureId,

    // Methods
    attachPopupListeners,
    detachPopupListeners,
    detachAllPopupListeners,
    cleanup
  }
}
