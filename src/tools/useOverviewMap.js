import OverviewMap from 'ol/control/OverviewMap.js'
import TileLayer from 'ol/layer/Tile.js'
import OSM from 'ol/source/OSM.js'

let overviewControl = null

export function addOverviewMap(map){
  if(overviewControl)return

  overviewControl=new OverviewMap({
    collapsed:false,
    layers:[
      new TileLayer({source:new OSM()
})
    ]
  })
  map.addControl(overviewControl)
}

export function removeOverviewMap(map){
  if(!overviewControl)return 
  map.removeControl(overviewControl)
  overviewControl=null
}