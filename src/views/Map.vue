<script setup>
import { onMounted } from 'vue'
import Map from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import XYZ from 'ol/source/XYZ'
import OSM from 'ol/source/OSM'
import BingMaps from 'ol/source/BingMaps'
import TileImage from 'ol/source/TileImage'
import TileGrid from 'ol/tilegrid/TileGrid'
import ScaleLine from 'ol/control/ScaleLine.js'
import VectorTileLayer from 'ol/layer/VectorTile'
import VectorTileSource from 'ol/source/VectorTile'
import MVT from 'ol/format/MVT'
import { useMapStore } from '@/stores/map'
import { createWMSLayer } from '@/layers/createWMSLayer.js'
import Rotate from 'ol/control/Rotate.js'
import { DragRotate, defaults as defaultInteractions } from 'ol/interaction.js'
import { altKeyOnly } from 'ol/events/condition.js'
import { transformAllVectors, LAYER_CRS, getCurrentDisplayCRS } from '@/utils/projection.js'
import 'ol/ol.css'
import Zoom from 'ol/control/Zoom.js'
//鼠标位置控件所需库
import MousePositon from 'ol/control/MousePosition.js'
import {createStringXY} from 'ol/coordinate.js'
import {transform} from 'ol/proj'

// ============================================================
//  父组件参数
// ============================================================
const props = defineProps({
  viewConf: {
    type: Object,
    default: () => ({})
  },
  defLyr: {
    type: Array,
    default: () => ['vec_c', 'cva_c']
  }
})

const emit = defineEmits(['created'])

// ============================================================
//  矢量图层工厂函数
// ============================================================

// 1-高德地图（AutoNavi 官方源）
const createAmap = () => {
  return new TileLayer({
    properties: { name: 'amap', title: '高德地图' },
    visible: false,
    source: new XYZ({
      url: 'http://webrd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scl=1&style=8&lstyle=7&x={x}&y={y}&z={z}'
    })
  })
}

// 2-百度地图
const createBaidu = () => {
let url = 'http://online{0-3}.map.bdimg.com/onlinelabel/?qt=tile&x={x}&y={y}&z={z}&styles=pl&udt=20191119&scaler=1&p=1'

  // 构造分辨率序列
  const resolutions = []
  for (let i = 0; i < 19; i++)
    resolutions.push(Math.pow(2, 18 - i))

  // 创建切片规则对象
  const tileGrid = new TileGrid({
    origin: [0, 0],
    resolutions
  })

  return new TileLayer({
    properties: {
      name: 'baidu',
      title: '百度地图',
    },
    visible:false,
    source: new TileImage({
      projection: 'EPSG:3857',
      tileGrid: tileGrid,
      tileUrlFunction: function(tileCoord, pixelRatio, proj)
      {
        if (!tileCoord)
          return ''

        let tempUrl = url
        tempUrl = tempUrl.replace('{x}', tileCoord[1] < 0 ? `M${-tileCoord[1]}` : tileCoord[1])
        tempUrl = tempUrl.replace('{y}', tileCoord[2] < 0 ? `M${tileCoord[2] + 1}` : -(tileCoord[2] + 1))
        tempUrl = tempUrl.replace('{z}', tileCoord[0])

        // 范围替换
        var match = /\{(\d+)-(\d+)\}/.exec(tempUrl)
        if (match)
        {
          var delta = parseInt(match[2]) - parseInt(match[1])
          var num = Math.round(Math.random() * delta + parseInt(match[1]))
          tempUrl = tempUrl.replace(match[0], num.toString())
        }
        return tempUrl
      }
    })
  })
}

// 3-OpenStreetMap 地图
const createOsm = () => {
  return new TileLayer({
    properties: { name: 'osm', title: 'OpenStreetMap' },
    visible: false,
    source: new OSM()
  })
}

// // 4-Bing 地图 由于bingMap及即将停止服务，因此无法正常显示该地图，所以使用天地图代替
// const createBing = () => {
//   const key = 'AvehefmVM_surC2UyDjyO2T_EvSgRUA9Te3_9D_sj88ZYEBNNWxaufCSPGzecf-B'
//   return new TileLayer({
//     properties: { name: 'bing', title: 'Bing 地图' },
//     visible: false,
//     source: new BingMaps({
//       key: key,
//       imagerySet: 'RoadOnDemand'
//     })
//   })
// }

// 5-ArcGIS 矢量地图
const createArcGisVector = () => {
  return new VectorTileLayer({
    properties: { name: 'arcgis_vector', title: 'ArcGIS 矢量地图' },
    visible: false,
    source: new VectorTileSource({
      format: new MVT(),
      url: 'https://basemaps.arcgis.com/arcgis/rest/services/World_Basemap_v2/VectorTileServer/tile/{z}/{y}/{x}.pbf'
    })
  });
};

// ============================================================
//  影像图层工厂函数
// ============================================================
// 1-天地图影像
const createTianimg = () => {
  return new TileLayer({
    properties: { name: 'tian_img', title: '天地图影像' },
    visible: false,
    source: new XYZ({
      projection: 'EPSG:4326',
      url: `http://t{0-7}.tianditu.gov.cn/img_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=img&STYLE=default&TILEMATRIXSET=c&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${cxApp.tianKey}`
    })
  })
}

// 2-ArcGIS 影像
const createArcgisimg = () => {
  return new TileLayer({
    properties: { name: 'arcgis_img', title: 'ArcGIS 影像' },
    visible: false,
    source: new XYZ({
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      projection: 'EPSG:3857'
    })
  })
}

// 3-高德影像
const createAmapimg = () => {
  return new TileLayer({
    properties: { name: 'amap_img', title: '高德影像' },
    visible: false,
    source: new XYZ({
      url: 'http://webst01.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}'
    })
  })
}

// // 4-Google 影像（Y 轴需翻转，Google 使用 TMS 瓦片方案）
// const createGoogleimg = () => {
//   return new TileLayer({
//     properties: { name: 'google_img', title: 'Google 影像' },
//     visible: false,
//     source: new XYZ({
//       url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={-y}&z={z}'
//     })
//   })
// }
// ============================================================
//  参与互斥切换的底图 name 列表
// ============================================================
const BASE_MAP_NAMES = [
  // 矢量底图
  'vec_c', 'amap', 'baidu', 'osm',  'arcgis_vector',
  // 影像底图
  'tian_img', 'arcgis_img', 'amap_img', 
]

const mapStore = useMapStore()
let switchBaseMap = null

// ============================================================
//  组件挂载 → 创建地图
// ============================================================
onMounted(() => {
  const viewOpts = Object.assign({
    projection: 'EPSG:3857',
    center: [12758417.315499168, 3562866.9013162893],
    zoom: 17.5
  }, props.viewConf)

  // ---- 内置图层配置 ----
  const layerOptions = [
    {
      key: 'vec_c',
      title: '天地图',
      option: {
        projection: 'EPSG:4326',
        url: `http://t{0-7}.tianditu.gov.cn/vec_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=vec&STYLE=default&TILEMATRIXSET=c&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${cxApp.tianKey}`
      }
    },
    {
      key: 'cva_c',
      title: '天地图注记',
      option: {
        projection: 'EPSG:4326',
        url: `http://t{0-7}.tianditu.gov.cn/cva_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=cva&STYLE=default&TILEMATRIXSET=c&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${cxApp.tianKey}`
      }
    }
  ]

  // ---- 创建地图 ----
  const map = new Map({
    target: 'map',
    view: new View(viewOpts),
    interactions: defaultInteractions().extend([
      new DragRotate({ condition: altKeyOnly })
    ]),
    layers: layerOptions
      .filter(item => props.defLyr.includes(item.key))
      .map(item => new TileLayer({
        properties: {
          name: item.key,
          title: item.title
        },
        source: new XYZ(item.option)
      }))
  })


  

  // ---- 注册矢量底图（初始全部隐藏）----
  map.addLayer(createAmap())
  map.addLayer(createBaidu())
  map.addLayer(createOsm())
  map.addLayer(createArcGisVector())

  // ---- 注册影像底图（初始全部隐藏）----
  map.addLayer(createTianimg())
  map.addLayer(createArcgisimg())
  map.addLayer(createAmapimg())

  // ---- 注册 WMS 服务图层（GeoServer）----
  map.addLayer(createWMSLayer())

  // ---- 比例尺控件 ----
  map.addControl(new ScaleLine({
    bar: false,
    text: true,
    minWidth: 120
  }))
  // ---- 指北针控件----
  map.addControl(new Rotate({
    className: 'ol-rotate ol-compass',
    autoHide: false,
    tipLabel: '复位北方'
  }))
  // ----缩放控件----
  map.addControl(new Zoom({
    className: 'ol-zoom ol-zoom-custom'
  }))
  // ----鼠标位置控件----
  const mousePositonControl = new MousePositon({
    coordinateFormat:createStringXY(6),//保留6位小数
    projection:'EPSG:4326',
    className:'custom-mouse-position',
    target:document.getElementById('mouse-position')
  })
  map.addControl(mousePositonControl)
  // ============================================================
  //  底图切换方法（互斥：同时只显示一张底图）
  // ============================================================
  switchBaseMap = (layerName) => {
    // 1. 底图互斥显示
    map.getLayers().forEach(layer => {
      const name = layer.get('name')
      if (BASE_MAP_NAMES.includes(name)) {
        layer.setVisible(name === layerName)
      }
    })
    // 天地图注记联动
    const cvaLayer = map.getLayers().getArray().find(l => l.get('name') === 'cva_c')
    if (cvaLayer) {
      cvaLayer.setVisible(layerName === 'vec_c')
    }

    // 2. 矢量数据随底图坐标系偏移
    const targetCRS = LAYER_CRS[layerName] || 'wgs84'
    const currentCRS = getCurrentDisplayCRS()
    transformAllVectors(map, currentCRS, targetCRS)
  }

  // ---- 注册到 Pinia store ----
  mapStore.setMap(map)
  mapStore.setSwitchBaseMap(switchBaseMap)

  // WMS 图层开关
  window.toggleWMSLayer = () => {
    const layers = map.getLayers().getArray()
    const wms = layers.find(l => l.get('name') === 'geoserver_wms')
    if (wms) wms.setVisible(!wms.getVisible())
  }

  // 保留 window 方式供调试
  window.map = map

  emit('created', map)
})

defineExpose({ switchBaseMap })
</script>

<template>
  <div id="map" class="map"></div>
  <div id="mouse-position" ></div>
</template>

<style>
.map {
  width: 100%;
  height: 100%;
}
</style>

<style>
/* 指北针控件：右下角，始终可见 */
.ol-compass {
  top: auto !important;
  bottom: 40px !important;
  left: auto !important;
  right: 10px !important;
  width: 52px !important;
  height: 52px !important;
  opacity: 1 !important;
  visibility: visible !important;
}
.ol-compass button {
  width: 52px !important;
  height: 52px !important;
  font-size: 28px !important;
  overflow: hidden !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
}
.ol-compass button span {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  line-height: 1 !important;
}

/* 缩放控件：右下角，指北针上方，尺寸匹配指北针 */
.ol-zoom-custom {
  top: auto !important;
  bottom: 100px !important;
  left: auto !important;
  right: 10px !important;
}
.ol-zoom-custom button {
  width: 52px !important;
  height: 52px !important;
  font-size: 28px !important;
}
/*鼠标位置控件样式*/
.custom-mouse-position {
  position: absolute;
  right: 10px;
  bottom: 10px;
  background: rgba(255,255,255,0.8);
  padding: 4px 8px;
  font-size: 12px;
  border-radius: 4px;
  border: 1px solid #ccc;
  z-index: 999;
  font-family: monospace;
}
</style>
