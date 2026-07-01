import Draw from 'ol/interaction/Draw.js'
import Modify from 'ol/interaction/Modify.js'
import VectorSource from 'ol/source/Vector.js'
import VectorLayer from 'ol/layer/Vector.js'
import { Style, Circle, Fill, Stroke } from 'ol/style.js'
import { toWGS84, geoJSONToFeatures, featureToGeoJSON } from '@/utils/projection.js'

let draw = null
let modify = null
let vectorlayer = null
let source = null          // ← 保存引用，供外部读取
let geoJSONStore = []       // EPSG:4326 存储
let contextMenuHandler = null
let dblClickHandler = null

export function startEditPoint(map) {
  if (!map) return
  if (draw || vectorlayer) return

  source = new VectorSource()

  vectorlayer = new VectorLayer({
    source,
    style: new Style({
      image: new Circle({
        radius: 6,
        fill: new Fill({ color: 'blue' }),
        stroke: new Stroke({ color: '#fff', width: 2 })
      })
    })
  })
  map.addLayer(vectorlayer)

  // 新增点
  draw = new Draw({
    source,
    type: 'Point',
    condition: (e) => e.originalEvent.button === 0
  })
  // 绘制完成 → EPSG:3857 转 EPSG:4326 存储
  draw.on('drawend', (e) => {
    const wgs84 = toWGS84(e.feature.getGeometry().getCoordinates())
    geoJSONStore.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: wgs84 },
      properties: { id: Date.now() }
    })
  })
  map.addInteraction(draw)

  // 移动点
  modify = new Modify({
    source,
    condition: (e) => e.originalEvent.button === 0
  })
  // 移动完成 → 更新存储
  modify.on('modifyend', (e) => {
    const features = e.features
    if (!features) return
    // 重建 store：遍历 map 中的所有点 feature
    syncStoreFromSource()
  })
  map.addInteraction(modify)

  // 右键删除
  contextMenuHandler = (e) => {
    e.preventDefault()
    const rect = map.getTargetElement().getBoundingClientRect()
    const pixel = [e.clientX - rect.left, e.clientY - rect.top]
    const features = map.getFeaturesAtPixel(pixel, {
      layerFilter: (l) => l === vectorlayer,
      hitTolerance: 8
    })
    features?.forEach(f => {
      source.removeFeature(f)
      // 从 store 中移除对应项
      const wgs84 = toWGS84(f.getGeometry().getCoordinates())
      geoJSONStore = geoJSONStore.filter(g => {
        const c = g.geometry.coordinates
        return !(Math.abs(c[0] - wgs84[0]) < 1e-8 && Math.abs(c[1] - wgs84[1]) < 1e-8)
      })
    })
  }
  map.getViewport().addEventListener('contextmenu', contextMenuHandler)

  // 双击左键：仅停止"添加点"
  dblClickHandler = () => {
    if (draw) {
      map.removeInteraction(draw)
      draw = null
    }
    map.getViewport().removeEventListener('dblclick', dblClickHandler)
    dblClickHandler = null
  }
  map.getViewport().addEventListener('dblclick', dblClickHandler)
}

/** 从当前 source 同步回 geoJSONStore（在 modifyend 后调用） */
function syncStoreFromSource() {
  if (!source) return
  geoJSONStore = source.getFeatures().map(f => {
    const wgs84 = toWGS84(f.getGeometry().getCoordinates())
    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: wgs84 },
      properties: f.getProperties()
    }
  })
}

export function stopEditPoint(map) {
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
  vectorlayer = null
  source = null
}

/**
 * 导出所有点数据为 GeoJSON FeatureCollection (EPSG:4326)
 */
export function getPointGeoJSON() {
  return {
    type: 'FeatureCollection',
    features: [...geoJSONStore]
  }
}

/**
 * 从 GeoJSON (EPSG:4326) 加载点到地图
 */
export function loadPointGeoJSON(map, geojson) {
  if (!map) return
  if (!vectorlayer) {
    // 如果工具未启动，先启动
    startEditPoint(map)
  }
  const features = geoJSONToFeatures(geojson)
  features.forEach(f => source.addFeature(f))
  syncStoreFromSource()
}
