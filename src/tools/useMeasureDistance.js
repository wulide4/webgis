import Draw from 'ol/interaction/Draw.js'
import { getLength } from 'ol/sphere.js'
import { Vector as VectorSource } from 'ol/source.js'
import { Vector as VectorLayer } from 'ol/layer.js'
import { Style, Stroke, Fill } from 'ol/style.js'

let draw = null
let vectorLayer = null

export function startMeasure(map) {
  if (!map) return

  // 1. 创建矢量数据源
  const source = new VectorSource()

  // 2. 创建图层
  vectorLayer = new VectorLayer({
    source,
    style: new Style({
      stroke: new Stroke({
        color: '#ff0000',
        width: 2
      }),
      fill: new Fill({
        color: 'rgba(255,0,0,0.1)'
      })
    })
  })

  map.addLayer(vectorLayer)

  // 3. 创建绘制交互
  draw = new Draw({
    source,
    type: 'LineString'
  })

  // 4. 绘制完成事件
  draw.on('drawend', (e) => {
    const geom = e.feature.getGeometry()
    const length = getLength(geom)
    const result = (length / 1000).toFixed(3) + ' km'
    alert('测量距离：' + result)
  })

  map.addInteraction(draw)
}

export function stopMeasure(map) {
  if (!map) return
  if (draw) {
    map.removeInteraction(draw)
    draw = null
  }
  if (vectorLayer) {
    map.removeLayer(vectorLayer)
    vectorLayer = null
  }
}