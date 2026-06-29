<script setup>
import Tilelayer from 'ol/layer/Tile'
import XYZ from 'ol/source/XYZ'
import OSM from 'ol/source/OSM'
import BingMaps from 'ol/source/BingMaps'
import TileIamage from 'ol/source/TileImage'
import { onMounted, ref } from 'vue';
import Map from '../Map.vue'
import { Projection } from 'ol/proj.js'
import { fa } from 'element-plus/es/locales.mjs'
import TileImage from 'ol/source/TileImage'
//创建天地图
const Tianditu=()=>{//这是一个常量箭头函数
  const key = '569737ea36171685d686b54ce079a49d'
  return new Tilelayer({
    properties:{//自定义属性对象，用于在代码中识别和操作这个图层
      name:'tian',//图层唯一标识名
      title:'天地图'//图层显示名称
    },
    visible:false,//是否可视
    source:new XYZ({//数据源，决定数据从哪里加载
      Projection:'EPSG:3857',
      url:`http://t{0-7}.tianditu.gov.cn/vec_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=vec&STYLE=default&TILEMATRIXSET=c&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${key}`,

    })

  })
}
//创建百度地图
const BaiDu=()=>{
  let url = 'http://online{0-3}.map.bdimg.com/onlinelabel/?qt=tile&x={x}&y={y}&z={z}&styles=pl&udt=20191119&scaler=1&p=1'
  const resloutions=[]//设置每一级缩放的对应分辨率
  for(let i =0;i<19;i++)
    resloutions.push(Math.pow(2,18-i))
  const tileGrid = new tileGrid({//创建瓦片栅格
    origin:[0,0],//坐标系起点
    resloutions//每个缩放级别对应的分辨率
  })
  return new  layers({
    properties:{
      name:'baidu',
      tile:'百度地图'
    },
    visible:false,
     source: new TileImage({
      projection:'EPSG:3857',
      tileGrid:tileGrid,
      tileUrlFunction: function(tileCorrd){
        // tileCoord: OpenLayers 传入的瓦片坐标 [z, x, y]
        // pixelRatio: 像素比（如 Retina 屏为 2）
        // proj: 当前投影
        if(!tileCorrd){
          return ''
        }
        let tempUrl = url
        //转换x坐标
        tempUrl =  tempUrl.replace('{x}',tileCorrd[1]<0?`M${-tileCorrd[1]}`:tileCorrd[1])
        //转换y坐标
        tempUrl = tempUrl.replace('{y}',tileCorrd[2]<0? `M${tileCoord[2] + 1}`: -(tileCoord[2] + 1))
         // ---- 转换 z 坐标 ----
        tempUrl = tempUrl.replace('{z}', tileCoord[0])
         // ---- 处理服务器负载均衡（{0-3}） ----
        var match = /\{(\d+)-(\d+)\}/.exec(tempUrl)
        if (match) {
          var delta = parseInt(match[2]) - parseInt(match[1])  // 计算范围大小（3-0=3）
          var num = Math.round(Math.random() * delta + parseInt(match[1]))  // 随机选 0~3
          tempUrl = tempUrl.replace(match[0], num.toString())  // 替换 {0-3} 为随机数字
        }
        return tempUrl
      }
     })

  })
}
//创建高德地图
const GaoDe=()=>{
  return new Tilelayer({
    properties:{
      name:'gaode',
      title:'高德地图'
    },
    visible:false,
    source:new XYZ({
      url: 'http://webrd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scl=1&style=8&lstyle=7&x={x}&y={y}&z={z}',
    })

  })
}
//创建OSM地图
const createOSM=()=>{
  return new Tilelayer({
    properties:{
      name:'OSM',
      tile:'OpenStreetMap地图'
    },
    visibel:false,
    source:new OSM()
  })
}
//创建Bing地图
const Bing=()=>{
  const key = 'AvehefmVM_surC2UyDjyO2T_EvSgRUA9Te3_9D_sj88ZYEBNNWxaufCSPGzecf-B'
  return new Tilelayer({
    properties:{
      name:'Bing',
      title:'Bing地图'
    },
    visible:false,
    source:new BingMaps({
      key:key,
      projection:'EPSG:3857',
      imagerySet:'RoadOnDemand'
    })

  })
}
//创建arcgis地图
const Arcgis=()=>{
  return new Tilelayer({
    properties:{
      name:'arcgis',
      title:'ArcGIS地图'
    },
    visible:false,
    source:new XYZ({
      url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      projection:'EPSG:3857'
    })
  })
}
let olmap =null;
let layers=null;
const checks = ref([])
const onMaoCreate=map=>{
  olmap = map
  //添加图层
  map.addlayer(Tianditu())
  map.addlayer(BaiDu())
  map.addlayer(GaoDe())
  map.addlayer(createOSM())
  map.addlayer(Bing())
  map.addlayer(Arcgis())

  layers = map.getLayers().getArray().map(layer=>{
    const name = layer.get('name')
    if(defaultVisibleLayers.includes(name)){
      checks.value.push(name)
    }
    return {
      name:name,
      title:layer.get('title'),
      layer
    }
  })

}
const onCheckChange=()=>{
  if(!olmap) return 
  layers.forEach(layer=>{layer.layer.setVisible(checks.value.includes(layer.name))})

}

</script>
<template>
 <Map 
 @created="onMaoCreate"
 :viewConf="{ center: [12758417, 3562866], zoom: 17.5 }"
 />
 <el-card class="control">
  <el-checkbox-group v-model="check"@change="onCheckChange">
    <el-checkbox v-for="layer in layers" :key="layer.name":label="layer.name">
      {{ layer.title }}
    </el-checkbox>
  </el-checkbox-group>
 </el-card>



</template>
<style>
.control {
  position: absolute;
  right: 5px;
  top: 10px;
  width: 200px;  /* 调整为更合适的宽度 */
}
</style>