<template>
  <header class="header-bar">
    <!-- 左侧 Logo -->
    <div class="header-left">
      <span class="logo">🗺 WebGIS</span>
    </div>

    <!-- 中部导航 -->
    <nav class="header-nav">
      <div
        v-for="item in menuItems"
        :key="item.key"
        class="nav-item"
        :class="{
          'is-active': activeKey === item.key,
          'is-open': openKey === item.key
        }"
        @mouseenter="onItemEnter(item)"
        @mouseleave="onItemLeave"
      >
        <span class="nav-label" @click="onTopClick(item)">
          {{ item.label }}
          <span v-if="item.children" class="arrow">▾</span>
        </span>

        <!-- 下拉菜单 -->
        <Transition name="drop">
          <div
            v-if="item.children && openKey === item.key"
            class="dropdown-panel"
          >
            <div
              v-for="child in item.children"
              :key="child.key"
              class="dropdown-item"
              @click="onChildClick(item, child)"
            >
              {{ child.label }}
            </div>
          </div>
        </Transition>
      </div>
    </nav>

    <!-- 右侧工具区 -->
    <div class="header-right">
      <slot name="tools" />
    </div>
  </header>
</template>

<script setup>
import { ref } from 'vue'
import { startMeasure, stopMeasure } from '@/tools/useMeasureDistance'
import { useMapStore } from '@/stores/map'
import { startMeasureArea, stopMeasureArea } from '@/tools/useMeasureArea'
import { addOverviewMap, removeOverviewMap } from '@/tools/useOverviewMap'
import { startEditPoint, stopEditPoint } from '@/tools/editPointTool'
import { startEditLine, stopEditLine } from '@/tools/useEditLine'
import { startEditPolygon, stopEditPolygon } from '@/tools/useEditPolygon'

const mapStore = useMapStore()

// ============================================================
//  菜单配置
// ============================================================
const menuItems = [
  {
    key: 'satellite',
    label: '卫星图',
    children: [
      { key: 'satellite-tianditu', label: '天地图' },
      { key: 'satellite-amap', label: '高德地图' },
      { key: 'satellite-arcgis', label: 'ArcGIS' },
     
    ]
  },
  {
    key: 'vector',
    label: '矢量图',
    children: [
      { key: 'vector-tianditu', label: '天地图' },
      { key: 'vector-amap', label: '高德地图' },
      { key: 'vector-baidu', label: '百度地图' },
      { key: 'vector-osm', label: 'OSM' },
      { key: 'vector-arcgis', label: 'ArcGIS 地图' }
    ]
  },
  {
    key: 'thematic',
    label: '专题图',
    children: [
      { key: 'thematic-heatmap', label: '热力图' },
      { key: 'thematic-stat', label: '统计图' }
    ]
  },
  {
    key: 'overview',
    label: '地图鹰眼',
    children:[
      {key:'overview-open',label:'开启鹰眼'},
      {key:'overview-close',label:'关闭鹰眼'}

    ]
  },
  {
    key: 'measure',
    label: '量算',
    children: [
      { key: 'measure-distance', label: '距离量算' },
      { key: 'measure-area', label: '面积量算' },
      { key: 'measure-close', label: '关闭量算' }
    ]
  },
  {
    key: 'edit',
    label: '编辑',
    children: [
      { key: 'edit-point', label: '绘制点' },
      { key: 'edit-line', label: '绘制线' },
      { key: 'edit-polygon', label: '绘制面' },
      {key:'edit-close',label:'停止编辑'}
    ]
  },
  {
    key: 'geoserver',
    label: 'GeoServer 服务',
    children: [
      { key: 'geoserver-wms', label: 'WMS' },
      { key: 'geoserver-wmts', label: 'WMTS' },
      { key: 'geoserver-wfs', label: 'WFS' }
    ]
  }
]

// ============================================================
//  状态
// ============================================================
const openKey = ref(null)       // 当前展开的下拉菜单 key
const activeKey = ref(null)     // 当前激活的一级菜单 key
let closeTimer = null

// ============================================================
//  事件处理
// ============================================================
const emit = defineEmits(['select'])

function onItemEnter(item) {
  clearTimeout(closeTimer)
  if (item.children) {
    openKey.value = item.key
  }
}

function onItemLeave() {
  closeTimer = setTimeout(() => {
    openKey.value = null
  }, 120)
}

function onTopClick(item) {
  activeKey.value = item.key
  emit('select', item.key, [item.key])
}

function onChildClick(parent, child) {
  activeKey.value = parent.key
  openKey.value = null
  emit('select', child.key, [parent.key, child.key])

  const map = mapStore.olMap
  if (child.key === 'measure-distance') {
    startMeasure(map)
  }
  if (child.key === 'measure-area') {
    startMeasureArea(map)
  }

  if (child.key === 'measure-close') {
    stopMeasure(map)
    stopMeasureArea(map)
  }
  if (child.key === 'overview-open') {
    addOverviewMap(map)
  }
  if (child.key === 'overview-close') {
    removeOverviewMap(map)
  }
  if (child.key === 'edit-point') {
    startEditPoint(map)
  }
  if (child.key === 'edit-line') {
    startEditLine(map)
  }
  if (child.key === 'edit-polygon') {
    startEditPolygon(map)
  }
  if (child.key === 'edit-close') {
    stopEditPoint(map)
    stopEditLine(map)
    stopEditPolygon(map)
  }
  if (child.key === 'geoserver-wms') {
    window.toggleWMSLayer()
  }
}
</script>

<style scoped>
/* ============================================================
   Header 容器
   ============================================================ */
.header-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 200;

  display: flex;
  justify-content: space-between;
  align-items: center;

  height: 56px;
  padding: 0 24px;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .08);

  font-family: 'PingFang SC', 'Microsoft YaHei', 'Helvetica Neue', Arial, sans-serif;
  font-size: 14px;
  color: #333;
  user-select: none;
}

/* ============================================================
   左侧 Logo
   ============================================================ */
.header-left {
  flex-shrink: 0;
  min-width: 140px;
}

.logo {
  font-size: 16px;
  font-weight: 600;
  color: #1677ff;
  letter-spacing: .5px;
}

/* ============================================================
   中部导航
   ============================================================ */
.header-nav {
  display: flex;
  align-items: center;
  gap: 32px;
  height: 100%;
}

/* ---- 一级菜单项 ---- */
.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  height: 100%;
  cursor: pointer;
  white-space: nowrap;
}

.nav-label {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 100%;
  color: #333;
  font-size: 14px;
  transition: color .2s ease;
}

/* 底部指示线 */
.nav-item::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: #1677ff;
  transform: scaleX(0);
  transition: transform .2s ease;
}

.nav-item:hover .nav-label,
.nav-item.is-open .nav-label,
.nav-item.is-active .nav-label {
  color: #1677ff;
}

.nav-item:hover::after,
.nav-item.is-open::after,
.nav-item.is-active::after {
  transform: scaleX(1);
}

/* 下拉箭头 */
.arrow {
  font-size: 10px;
  transition: transform .2s ease;
  color: #999;
}

.nav-item.is-open .arrow {
  transform: rotate(180deg);
}

/* ============================================================
   下拉面板
   ============================================================ */
.dropdown-panel {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);

  min-width: 160px;
  padding: 4px 0;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, .12);
}

/* 下拉项 */
.dropdown-item {
  height: 40px;
  line-height: 40px;
  padding: 0 20px;
  font-size: 14px;
  color: #333;
  cursor: pointer;
  white-space: nowrap;
  transition: all .15s ease;
}

.dropdown-item:hover {
  background-color: #f5f7fa;
  color: #1677ff;
}

/* ============================================================
   右侧工具区
   ============================================================ */
.header-right {
  flex-shrink: 0;
  min-width: 140px;
  display: flex;
  justify-content: flex-end;
  align-items: center;
}

/* ============================================================
   下拉动画
   ============================================================ */
.drop-enter-active {
  transition: all .2s ease;
}

.drop-leave-active {
  transition: all .15s ease;
}

.drop-enter-from {
  opacity: 0;
  transform: translateX(-50%) translateY(-6px);
}

.drop-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-4px);
}
</style>
