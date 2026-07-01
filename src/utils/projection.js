/**
 * 矢量数据动态投影系统
 * ───────────────────────────
 *  存储层: EPSG:4326 (WGS84 经纬度)
 *  渲染层: EPSG:3857 (Web Mercator)
 *
 *  所有地图数据统一通过本模块转换，避免坐标系混乱。
 */
import { fromLonLat, toLonLat } from 'ol/proj.js'

// ============================================================
//  核心转换
// ============================================================

/** WGS84 经纬度 → EPSG:3857 地图坐标 */
export function toMapCoord(coord) {
  return fromLonLat(coord)
}

/** EPSG:3857 地图坐标 → WGS84 经纬度 */
export function toWGS84(coord) {
  return toLonLat(coord)
}

// ============================================================
//  批量转换
// ============================================================

/** LineString 坐标数组 → WGS84 */
export function lineToWGS84(coords) {
  return coords.map(c => toWGS84(c))
}

/** LineString 坐标数组 → 地图坐标 */
export function lineToMap(coords) {
  return coords.map(c => toMapCoord(c))
}

/** Polygon 坐标数组（含环）→ WGS84 */
export function polygonToWGS84(rings) {
  return rings.map(ring => ring.map(c => toWGS84(c)))
}

/** Polygon 坐标数组（含环）→ 地图坐标 */
export function polygonToMap(rings) {
  return rings.map(ring => ring.map(c => toMapCoord(c)))
}

/** 几何对象 → WGS84（自动识别类型） */
export function geometryToWGS84(geometry) {
  const type = geometry.getType()
  if (type === 'Point') {
    return toWGS84(geometry.getCoordinates())
  }
  if (type === 'LineString') {
    return lineToWGS84(geometry.getCoordinates())
  }
  if (type === 'Polygon') {
    return polygonToWGS84(geometry.getCoordinates())
  }
  if (type === 'MultiPolygon') {
    return geometry.getCoordinates().map(rings => polygonToWGS84(rings))
  }
  return geometry.getCoordinates() // 未知类型原样返回
}

/** WGS84 坐标 → 几何对象（自动识别类型，返回新坐标） */
export function geometryFromWGS84(geometry) {
  const type = geometry.getType()
  const coords = geometry.getCoordinates()
  if (type === 'Point') {
    return toMapCoord(coords)
  }
  if (type === 'LineString') {
    return lineToMap(coords)
  }
  if (type === 'Polygon') {
    return polygonToMap(coords)
  }
  return coords // 未知类型原样返回
}

// ============================================================
//  GeoJSON ↔ OL Feature 转换
// ============================================================

/**
 * OL Feature → GeoJSON (EPSG:4326)
 * 无论 feature 当前在什么投影下，输出均为 WGS84 经纬度
 */
export function featureToGeoJSON(feature) {
  const geom = feature.getGeometry()
  if (!geom) return null

  const wgs84Coords = geometryToWGS84(geom)
  const type = geom.getType()

  let coordinates
  if (type === 'Point') {
    coordinates = wgs84Coords
  } else if (type === 'LineString') {
    coordinates = wgs84Coords
  } else if (type === 'Polygon') {
    coordinates = wgs84Coords
  } else {
    coordinates = wgs84Coords
  }

  return {
    type: 'Feature',
    geometry: {
      type,
      coordinates
    },
    properties: feature.getProperties()
  }
}

/**
 * GeoJSON (EPSG:4326) → OL Feature 集合（EPSG:3857，可直接渲染）
 * 支持 Feature、FeatureCollection、Geometry
 */
export function geoJSONToFeatures(geojson) {
  if (!geojson) return []

  if (geojson.type === 'FeatureCollection') {
    return geojson.features.map(f => geoJSONFeatureToMap(f))
  }
  if (geojson.type === 'Feature') {
    return [geoJSONFeatureToMap(geojson)]
  }
  return []
}

function geoJSONFeatureToMap(feature) {
  const { type, coordinates } = feature.geometry
  let mapCoords

  if (type === 'Point') {
    mapCoords = toMapCoord(coordinates)
  } else if (type === 'LineString') {
    mapCoords = lineToMap(coordinates)
  } else if (type === 'Polygon') {
    mapCoords = polygonToMap(coordinates)
  } else if (type === 'MultiPolygon') {
    mapCoords = coordinates.map(rings => polygonToMap(rings))
  } else {
    mapCoords = coordinates
  }

  const { geometry, ...props } = feature
  return new Feature({
    geometry: new (getGeomConstructor(type))(mapCoords),
    ...props.properties
  })
}

// ---- 辅助 ----
import Feature from 'ol/Feature.js'
import VectorLayer from 'ol/layer/Vector.js'
import PointGeom from 'ol/geom/Point.js'
import LineStringGeom from 'ol/geom/LineString.js'
import PolygonGeom from 'ol/geom/Polygon.js'
import MultiPolygonGeom from 'ol/geom/MultiPolygon.js'

function getGeomConstructor(type) {
  const map = {
    Point: PointGeom,
    LineString: LineStringGeom,
    Polygon: PolygonGeom,
    MultiPolygon: MultiPolygonGeom
  }
  return map[type] || PointGeom
}

// ============================================================
//  GCJ-02 / BD-09 完整转换算法
// ============================================================

const PI = Math.PI
const X_PI = (PI * 3000.0) / 180.0
const A = 6378245.0            // 克拉索夫斯基椭球长半轴
const EE = 0.00669342162296594323 // 第一偏心率平方

function isOutOfChina(lon, lat) {
  return lon < 72.004 || lon > 137.8347 || lat < 0.8293 || lat > 55.8271
}

function transformLat(x, y) {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320.0 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0
  return ret
}

function transformLon(x, y) {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0
  return ret
}

/**
 * WGS84 → GCJ-02（火星坐标系）
 * @param {[number,number]} coord - [lon, lat]
 * @returns {[number,number]} [lon, lat] in GCJ-02
 */
export function wgs84ToGCJ02(coord) {
  const [lon, lat] = coord
  if (isOutOfChina(lon, lat)) return [lon, lat]

  let dLat = transformLat(lon - 105.0, lat - 35.0)
  let dLon = transformLon(lon - 105.0, lat - 35.0)
  const radLat = (lat / 180.0) * PI
  let magic = Math.sin(radLat)
  magic = 1 - EE * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI)
  dLon = (dLon * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI)
  return [lon + dLon, lat + dLat]
}

/**
 * GCJ-02 → WGS84（迭代逼近法，精度 ~0.3m）
 * @param {[number,number]} coord - [lon, lat] in GCJ-02
 * @returns {[number,number]} [lon, lat] in WGS84
 */
export function gcj02ToWGS84(coord) {
  const [lon, lat] = coord
  if (isOutOfChina(lon, lat)) return [lon, lat]

  // 迭代逼近
  let wgsLon = lon, wgsLat = lat
  for (let i = 0; i < 5; i++) {
    const [gcjLon, gcjLat] = wgs84ToGCJ02([wgsLon, wgsLat])
    wgsLon = lon - (gcjLon - wgsLon)
    wgsLat = lat - (gcjLat - wgsLat)
  }
  return [wgsLon, wgsLat]
}

/**
 * GCJ-02 → BD-09（百度坐标系）
 * @param {[number,number]} coord - [lon, lat] in GCJ-02
 * @returns {[number,number]} [lon, lat] in BD-09
 */
export function gcj02ToBD09(coord) {
  const [lon, lat] = coord
  const z = Math.sqrt(lon * lon + lat * lat) + 0.00002 * Math.sin(lat * X_PI)
  const theta = Math.atan2(lat, lon) + 0.000003 * Math.cos(lon * X_PI)
  return [z * Math.cos(theta) + 0.0065, z * Math.sin(theta) + 0.006]
}

/**
 * BD-09 → GCJ-02
 * @param {[number,number]} coord - [lon, lat] in BD-09
 * @returns {[number,number]} [lon, lat] in GCJ-02
 */
export function bd09ToGCJ02(coord) {
  const [lon, lat] = coord
  const x = lon - 0.0065
  const y = lat - 0.006
  const z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI)
  const theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI)
  return [z * Math.cos(theta), z * Math.sin(theta)]
}

/**
 * WGS84 → BD-09（百度坐标系）
 * @param {[number,number]} coord - [lon, lat] in WGS84
 * @returns {[number,number]} [lon, lat] in BD-09
 */
export function wgs84ToBD09(coord) {
  return gcj02ToBD09(wgs84ToGCJ02(coord))
}

/**
 * BD-09 → WGS84
 * @param {[number,number]} coord - [lon, lat] in BD-09
 * @returns {[number,number]} [lon, lat] in WGS84
 */
export function bd09ToWGS84(coord) {
  return gcj02ToWGS84(bd09ToGCJ02(coord))
}

// ============================================================
//  底图 → 显示坐标系映射
// ============================================================

/**
 * 各底图图层对应的显示坐标系
 * 'wgs84' | 'gcj02' | 'bd09'
 */
export const LAYER_CRS = {
  // 矢量底图
  vec_c: 'wgs84',
  amap: 'gcj02',
  baidu: 'bd09',
  osm: 'wgs84',
  arcgis_vector: 'wgs84',
  // 影像底图
  tian_img: 'wgs84',
  arcgis_img: 'wgs84',
  amap_img: 'gcj02',
  google_img: 'wgs84'
}

/** 当前矢量数据所显示的 CRS（由 Map.vue 维护） */
let currentDisplayCRS = 'wgs84'

export function getCurrentDisplayCRS() {
  return currentDisplayCRS
}

export function setCurrentDisplayCRS(crs) {
  currentDisplayCRS = crs
}

// ============================================================
//  矢量数据偏移（图层切换时联动）
// ============================================================

/**
 * 对单个坐标做 CRS 偏移
 * @param {[number,number]} mapCoord - EPSG:3857 坐标
 * @param {string} fromCRS - 当前 CRS
 * @param {string} toCRS - 目标 CRS
 * @returns {[number,number]} EPSG:3857 偏移后坐标
 */
export function shiftCoord(mapCoord, fromCRS, toCRS) {
  if (fromCRS === toCRS) return mapCoord

  // 3857 → WGS84 lon/lat
  let lonlat = toWGS84(mapCoord)

  // WGS84 → 目标 CRS 的 lon/lat 变换链
  let targetLonLat
  if (toCRS === 'wgs84') {
    // 回到 WGS84
    if (fromCRS === 'gcj02') targetLonLat = gcj02ToWGS84(lonlat)
    else if (fromCRS === 'bd09') targetLonLat = bd09ToWGS84(lonlat)
    else targetLonLat = lonlat
  } else if (toCRS === 'gcj02') {
    if (fromCRS === 'wgs84') targetLonLat = wgs84ToGCJ02(lonlat)
    else if (fromCRS === 'bd09') targetLonLat = bd09ToGCJ02(lonlat)
    else targetLonLat = lonlat
  } else if (toCRS === 'bd09') {
    if (fromCRS === 'wgs84') targetLonLat = wgs84ToBD09(lonlat)
    else if (fromCRS === 'gcj02') targetLonLat = gcj02ToBD09(lonlat)
    else targetLonLat = lonlat
  } else {
    targetLonLat = lonlat
  }

  // 目标 lon/lat → EPSG:3857
  return toMapCoord(targetLonLat)
}

/**
 * 对所有地图上的矢量图层做 CRS 偏移
 * @param {ol/Map} map - OL 地图实例
 * @param {string} fromCRS - 当前显示 CRS
 * @param {string} toCRS - 目标显示 CRS
 */
export function transformAllVectors(map, fromCRS, toCRS) {
  if (!map || fromCRS === toCRS) return

  map.getLayers().forEach((layer) => {
    if (!(layer instanceof VectorLayer)) return
    const source = layer.getSource()
    if (!source || !source.getFeatures) return

    source.getFeatures().forEach((feature) => {
      const geom = feature.getGeometry()
      if (!geom) return

      const type = geom.getType()
      if (type === 'Point') {
        const newCoord = shiftCoord(geom.getCoordinates(), fromCRS, toCRS)
        geom.setCoordinates(newCoord)
      } else if (type === 'LineString') {
        const newCoords = geom.getCoordinates().map(c => shiftCoord(c, fromCRS, toCRS))
        geom.setCoordinates(newCoords)
      } else if (type === 'Polygon') {
        const newRings = geom.getCoordinates().map(ring =>
          ring.map(c => shiftCoord(c, fromCRS, toCRS))
        )
        geom.setCoordinates(newRings)
      } else if (type === 'MultiPolygon') {
        const newPolygons = geom.getCoordinates().map(poly =>
          poly.map(ring => ring.map(c => shiftCoord(c, fromCRS, toCRS)))
        )
        geom.setCoordinates(newPolygons)
      }
    })
  })

  setCurrentDisplayCRS(toCRS)
}
