import Draw from 'ol/interaction/Draw.js'
import Modify from 'ol/interaction/Modify.js'
import VectorSource from 'ol/source/Vector.js'
import VectorLayer from 'ol/layer/Vector.js'
import { Style, Stroke, Circle, Fill } from 'ol/style.js'
import Point from 'ol/geom/Point.js'
import { altKeyOnly } from 'ol/events/condition.js'
import { lineToWGS84, geoJSONToFeatures } from '@/utils/projection.js'

let draw = null
let modify = null
let vectorLayer = null
let source = null
let geoJSONStore = []
let dblClickHandler = null
let contextMenuHandler = null

export function startEditLine(map) {
  if (!map) return
  if (draw || vectorLayer) return

  source = new VectorSource()

  const makeStyle = (color) => (feature) => {
    const styles = [
      new Style({ stroke: new Stroke({ color, width: 3 }) })
    ]
    const coords = feature.getGeometry().getCoordinates()
    coords.forEach((c) => {
      styles.push(new Style({
        geometry: new Point(c),
        image: new Circle({
          radius: 5,
          fill: new Fill({ color }),
          stroke: new Stroke({ color: '#fff', width: 1 })
        })
      }))
    })
    return styles
  }
  const drawStyle = makeStyle('#1890ff')
  const doneStyle = makeStyle('#ff0000')

  vectorLayer = new VectorLayer({ source, style: doneStyle })
  map.addLayer(vectorLayer)

  // 绘制线
  draw = new Draw({
    source,
    type: 'LineString',
    condition: (e) => e.originalEvent.button === 0,
    style: drawStyle
  })
  draw.on('drawend', (e) => {
    geoJSONStore.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: lineToWGS84(e.feature.getGeometry().getCoordinates())
      },
      properties: { id: Date.now() }
    })
  })
  map.addInteraction(draw)

  // 编辑线
  modify = new Modify({
    source,
    deleteCondition: altKeyOnly
  })
  modify.on('modifyend', () => syncStoreFromSource())
  map.addInteraction(modify)

  // 右键：删顶点 / 删整线
  contextMenuHandler = (e) => {
    e.preventDefault()
    const rect = map.getTargetElement().getBoundingClientRect()
    const pixel = [e.clientX - rect.left, e.clientY - rect.top]
    const hitFeatures = map.getFeaturesAtPixel(pixel, {
      layerFilter: (l) => l === vectorLayer, hitTolerance: 8
    })
    if (!hitFeatures || hitFeatures.length === 0) return

    const feature = hitFeatures[0]
    const coords = feature.getGeometry().getCoordinates()
    if (!coords || coords.length <= 2) {
      source.removeFeature(feature)
      syncStoreFromSource()
      return
    }

    let nearestIdx = -1, nearestDist = Infinity
    coords.forEach((c, i) => {
      const cp = map.getPixelFromCoordinate(c)
      const dist = Math.sqrt((pixel[0] - cp[0]) ** 2 + (pixel[1] - cp[1]) ** 2)
      if (dist < nearestDist) { nearestDist = dist; nearestIdx = i }
    })

    if (nearestDist < 12 && nearestIdx >= 0) {
      coords.splice(nearestIdx, 1)
      feature.getGeometry().setCoordinates(coords.length < 2 ? coords : coords)
      if (coords.length < 2) source.removeFeature(feature)
      syncStoreFromSource()
      return
    }

    source.removeFeature(feature)
    syncStoreFromSource()
  }
  map.getViewport().addEventListener('contextmenu', contextMenuHandler)

  // 双击停止绘制
  dblClickHandler = () => {
    if (draw) { map.removeInteraction(draw); draw = null }
    map.getViewport().removeEventListener('dblclick', dblClickHandler)
    dblClickHandler = null
  }
  map.getViewport().addEventListener('dblclick', dblClickHandler)
}

function syncStoreFromSource() {
  if (!source) return
  geoJSONStore = source.getFeatures().map(f => ({
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: lineToWGS84(f.getGeometry().getCoordinates())
    },
    properties: f.getProperties()
  }))
}

export function stopEditLine(map) {
  if (!map) return
  if (draw) { map.removeInteraction(draw); draw = null }
  if (modify) { map.removeInteraction(modify); modify = null }
  if (contextMenuHandler) {
    map.getViewport().removeEventListener('contextmenu', contextMenuHandler)
    contextMenuHandler = null
  }
  if (dblClickHandler) {
    map.getViewport().removeEventListener('dblclick', dblClickHandler)
    dblClickHandler = null
  }
  vectorLayer = null
  source = null
}

/** 导出所有线数据为 GeoJSON FeatureCollection (EPSG:4326) */
export function getLineGeoJSON() {
  return { type: 'FeatureCollection', features: [...geoJSONStore] }
}

/** 从 GeoJSON (EPSG:4326) 加载线到地图 */
export function loadLineGeoJSON(map, geojson) {
  if (!map) return
  if (!vectorLayer) startEditLine(map)
  const features = geoJSONToFeatures(geojson)
  features.forEach(f => source.addFeature(f))
  syncStoreFromSource()
}
