import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

export const useMapStore = defineStore('map', () => {
  // ---- 状态 ----
  const olMap = shallowRef(null)   // OL 地图实例（shallowRef 避免深度响应式）

  // 底图切换方法（由 Map.vue 注册）
  let _switchBaseMap = null

  // ---- 方法 ----
  function setMap(map) {
    olMap.value = map
  }

  function setSwitchBaseMap(fn) {
    _switchBaseMap = fn
  }

  function switchBaseMap(layerName) {
    if (_switchBaseMap) {
      _switchBaseMap(layerName)
    }
  }

  return { olMap, setMap, setSwitchBaseMap, switchBaseMap }
})
