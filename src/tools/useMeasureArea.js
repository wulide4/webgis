import Draw from 'ol/interaction/Draw.js'
import { getArea } from 'ol/sphere.js'
import VectorSource from 'ol/source/Vector.js'
import VectorLayer from 'ol/layer/Vector.js'
import { Style, Stroke, Fill } from 'ol/style.js'

let draw = null
let vectorLayer = null

export function startMeasureArea(map) {
  if (!map) return

  // 矢量源
  const source = new VectorSource()

  // 图层
  vectorLayer = new VectorLayer({
    source,
    style: new Style({
      stroke: new Stroke({
        color: '#ff8800',
        width: 2
      }),
      fill: new Fill({
        color: 'rgba(255,136,0,0.2)'
      })
    })
  })

  map.addLayer(vectorLayer)

  // 绘制交互
  draw = new Draw({
    source,
    type: 'Polygon'
  })

  draw.on('drawend', (e) => {
    const geom = e.feature.getGeometry()
    const area = getArea(geom)
    let result = ''
    if (area > 1000000) {
      result = (area / 1000000).toFixed(3) + '平方千米'
    }
     else {
      result = area.toFixed(1) + ' 平方米'
    }
    alert('测量面积：' + result)
  })

  map.addInteraction(draw)
}

export function stopMeasureArea(map) {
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
