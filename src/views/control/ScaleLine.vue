<script setup>
import { onMounted, ref } from 'vue';
import ScaleLine from 'ol/control/ScaleLine.js'
import Map from '../Map.vue'
//实例化地图和比例尺控件
const mapInstance = ref(null)
const scaleControl = ref(null)

const handleMapCreated = map => {
  mapInstance.value = map
    //创建比例尺控件
  createLineScale(map);

};

const createLineScale = map =>{
    if(scaleControl.value){
        map.removeControl(scaleControl.value)
    }
    scaleControl.value = new ScaleLine({
        bar: false,
        text: true,
        minWidth: 120,
    });
    map.addControl(scaleControl.value);
};

</script>
<template>
    <div class = "map-wrapper">
        <Map @created="handleMapCreated"></Map>
    </div>
</template>
<style scoped>
.map-wrapper{
    position: relative;
    width: 100%;
    height: 100%;
}
</style>