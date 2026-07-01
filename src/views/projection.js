//=========================
// ======动态投影变换工具======
//===========================
import { fromLonLat, toLonLat, transform } from 'ol/proj.js'
//经纬度转当前地图投影
export function lonlatToMap(coord){
  return fromLonLat(coord)
}
//当前地图投影转经纬度
export function mapToLonLat(coord){
  return toLonLat(coord)
}
//任意投影变换
export function transformcoord(coord,from,to){
  return transform(coord,from,to)
}
