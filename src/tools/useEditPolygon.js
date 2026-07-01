import Draw from 'ol/interaction/Draw.js'
import Modify from 'ol/interaction/Modify.js'
import Translate from 'ol/interaction/Translate.js'
import VectorSource from 'ol/source/Vector.js'
import VectorLayer from 'ol/layer/Vector.js'
import { Style, Stroke, Circle, Fill } from 'ol/style.js'
import Point from 'ol/geom/Point.js'
import { altKeyOnly, shiftKeyOnly } from 'ol/events/condition.js'
import { polygonToWGS84, geoJSONToFeatures } from '@/utils/projection.js'

let draw = null
let modify = null
let translate = null
let vectorLayer = null
let source = null
let geoJSONStore = []
let dblClickHandler = null
let contextMenuHandler = null

export function startEditPolygon(map) {
  if (!map) return
  if (draw || vectorLayer) return

  source = new VectorSource()

  const makeStyle = (color) => (feature) => {
    const geom = feature.getGeometry()
    const geomType = geom.getType()
    let coords = []
    if (geomType === 'Polygon') {
      coords = geom.getCoordinates()[0] || []
    } else if (geomType === 'LineString') {
      coords = geom.getCoordinates()
    }
    const styles = [
      new Style({
        stroke: new Stroke({ color, width: 3 }),
        fill: new Fill({ color: `rgba(${hexToRgb(color)}, 0.1)` })
      })
    ]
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

  function hexToRgb(hex) {
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)
    return `${r}, ${g}, ${b}`
  }

  const drawStyle = makeStyle('#1890ff')
  const doneStyle = makeStyle('#ff0000')

  vectorLayer = new VectorLayer({ source, style: doneStyle })
  map.addLayer(vectorLayer)

  // 1. 绘制面
  draw = new Draw({
    source,
    type: 'Polygon',
    condition: (e) => e.originalEvent.button === 0,
    style: drawStyle
  })
  draw.on('drawend', (e) => {
    geoJSONStore.push({
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: polygonToWGS84(e.feature.getGeometry().getCoordinates())
      },
      properties: { id: Date.now() }
    })
  })
  map.addInteraction(draw)

  // 2. 编辑面
  modify = new Modify({
    source,
    deleteCondition: altKeyOnly
  })
  modify.on('modifyend', () => syncStoreFromSource())
  map.addInteraction(modify)

  // 3. 移动整面（双击后激活）
  translate = null

  // 4. 右键智能删除
  contextMenuHandler = (e) => {
    e.preventDefault()
    const rect = map.getTargetElement().getBoundingClientRect()
    const pixel = [e.clientX - rect.left, e.clientY - rect.top]
    const hitFeatures = map.getFeaturesAtPixel(pixel, {
      layerFilter: (l) => l === vectorLayer, hitTolerance: 8
    })
    if (!hitFeatures || hitFeatures.length === 0) return

    const feature = hitFeatures[0]
    const coords = feature.getGeometry().getCoordinates()[0]
    if (!coords || coords.length <= 3) {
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
      if (coords.length < 3) source.removeFeature(feature)
      else feature.getGeometry().setCoordinates([coords])
      syncStoreFromSource()
      return
    }

    let edgeIdx = -1, edgeDist = Infinity
    for (let i = 0; i < coords.length; i++) {
      const a = coords[i]; const b = coords[(i + 1) % coords.length]
      const d = distToSegment(pixel[0], pixel[1], map.getPixelFromCoordinate(a), map.getPixelFromCoordinate(b))
      if (d < edgeDist) { edgeDist = d; edgeIdx = i }
    }

    if (edgeDist < 10 && edgeIdx >= 0 && coords.length > 3) {
      const i1 = edgeIdx; const i2 = (edgeIdx + 1) % coords.length
      if (i1 < i2) { coords.splice(i2, 1); coords.splice(i1, 1) }
      else { coords.splice(i1, 1); coords.splice(i2, 1) }
      if (coords.length < 3) source.removeFeature(feature)
      else feature.getGeometry().setCoordinates([coords])
      syncStoreFromSource()
      return
    }

    source.removeFeature(feature)
    syncStoreFromSource()
  }
  map.getViewport().addEventListener('contextmenu', contextMenuHandler)

  dblClickHandler = () => {
    if (draw) { map.removeInteraction(draw); draw = null }
    if (!translate) {
      translate = new Translate({
        condition: shiftKeyOnly,
        layers: [vectorLayer]
      })
      // Translate 结束后同步 store
      translate.on('translateend', () => syncStoreFromSource())
      map.addInteraction(translate)
    }
    map.getViewport().removeEventListener('dblclick', dblClickHandler)
    dblClickHandler = null
  }
  map.getViewport().addEventListener('dblclick', dblClickHandler)
}

function distToSegment(px, py, a, b) {
  const dx = b[0] - a[0]; const dy = b[1] - a[1]
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.sqrt((px - a[0]) ** 2 + (py - a[1]) ** 2)
  let t = ((px - a[0]) * dx + (py - a[1]) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))
  return Math.sqrt((px - (a[0] + t * dx)) ** 2 + (py - (a[1] + t * dy)) ** 2)
}

function syncStoreFromSource() {
  if (!source) return
  geoJSONStore = source.getFeatures().map(f => ({
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: polygonToWGS84(f.getGeometry().getCoordinates())
    },
    properties: f.getProperties()
  }))
}

export function stopEditPolygon(map) {
  if (!map) return
  if (draw) { map.removeInteraction(draw); draw = null }
  if (modify) { map.removeInteraction(modify); modify = null }
  if (translate) { map.removeInteraction(translate); translate = null }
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

/** 导出所有面数据为 GeoJSON FeatureCollection (EPSG:4326) */
export function getPolygonGeoJSON() {
  return { type: 'FeatureCollection', features: [...geoJSONStore] }
}

/** 从 GeoJSON (EPSG:4326) 加载面到地图 */
export function loadPolygonGeoJSON(map, geojson) {
  if (!map) return
  if (!vectorLayer) startEditPolygon(map)
  const features = geoJSONToFeatures(geojson)
  features.forEach(f => source.addFeature(f))
  syncStoreFromSource()
}
