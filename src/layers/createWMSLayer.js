import TileLayer from 'ol/layer/Tile.js'
import TileWMS from 'ol/source/TileWMS.js'

export function createWMSLayer() {
 return new TileLayer({
  properties: {
      name: 'geoserver_wms',
      title: 'GeoServer WMS'
    },
    visible: false, // 默认关闭
    source: new TileWMS({
      url:'http://localhost:8080/geoserver/wms',
      params: {
        'LAYERS': 'WMS:地名',
        'TILED': true,
        'VERSION': '1.1.0'
      },
      serverType: 'geoserver',
      crossOrigin: 'anonymous'
    })

 })
}