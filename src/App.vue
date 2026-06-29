<script setup>
import { RouterView } from 'vue-router'
import Header from './views/Header.vue'
import { useMapStore } from '@/stores/map'

const mapStore = useMapStore()

// ============================================================
//  菜单 key → 底图图层 name 映射表
// ============================================================
const menuToLayer = {
  // 卫星图 → 二级菜单
  'satellite-tianditu': 'tian_img',
  'satellite-amap':    'amap_img',
  'satellite-arcgis':  'arcgis_img',

  // 矢量图 → 二级菜单
  'vector-tianditu': 'vec_c',
  'vector-amap':     'amap',
  'vector-baidu':    'baidu',
  'vector-osm':      'osm',
  'vector-arcgis':   'arcgis_vector'
}

// ============================================================
//  Header 菜单选择事件
// ============================================================
const onMenuSelect = (key, keyPath) => {
  const layerName = menuToLayer[key]
  if (layerName) {
    mapStore.switchBaseMap(layerName)
  }
  console.log('菜单选中:', key, '→ 切换图层:', layerName || '(无)')
}
</script>

<template>
  <Header @select="onMenuSelect" />
  <RouterView />
</template>

<style>
#app {
  width: 100vw;
  height: 100vh;
  position: relative;
  overflow: hidden;
}
</style>
