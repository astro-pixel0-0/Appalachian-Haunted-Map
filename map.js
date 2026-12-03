const project = point => ol.proj.fromLonLat(Array.isArray(point) ? [point[1],point[0]] : [point.lng,point.lat]);
const geographic = xy => { const [lng,lat] = ol.proj.toLonLat(xy); return {lat,lng}; };
export const atlas = {
  latLng: point => geographic(project(point)),
  latLngBounds(points) {
    const extent = ol.extent.boundingExtent(points.map(project));
    return {extent, contains: p => ol.extent.containsCoordinate(extent,project(p)), pad: n => ({extent:ol.extent.buffer(extent,n*Math.max(ol.extent.getWidth(extent),ol.extent.getHeight(extent)))})};
  },
  divIcon: options => options,
  map(id, options) {
    const target = document.getElementById(id);
    const view = new ol.View({center:project([37.5,-80.5]),zoom:7,minZoom:options.minZoom,maxZoom:19,constrainResolution:true});
    const native = new ol.Map({target,view,controls:ol.control.defaults.defaults({rotate:false,attributionOptions:{collapsible:false}})});
    let bounds = options.maxBounds;
    native.on('moveend', () => {
      if (!bounds) return;
      const center = view.getCenter(), e = bounds.extent;
      if (!ol.extent.containsCoordinate(e,center)) view.setCenter([Math.min(e[2],Math.max(e[0],center[0])),Math.min(e[3],Math.max(e[1],center[1]))]);
    });
    const events = new EventTarget();
    return {native,view,target,events,
      setMaxBounds(b){bounds=b;}, setMinZoom(z){view.setMinZoom(z);},
      setView(p,z){view.setCenter(project(p)); view.setZoom(z); return this;},
      getZoom:()=>view.getZoom(),getCenter:()=>geographic(view.getCenter()),
      distance:(a,b)=>ol.sphere.getDistance(ol.proj.toLonLat(project(a)),ol.proj.toLonLat(project(b))),
      getBounds(){const e=ol.proj.transformExtent(view.calculateExtent(native.getSize()),'EPSG:3857','EPSG:4326');return {getWest:()=>e[0],getSouth:()=>e[1],getEast:()=>e[2],getNorth:()=>e[3]};},
      fitBounds:b=>view.fit(b.extent,{maxZoom:17}), invalidateSize:()=>native.updateSize(),
      removeLayer:layer=>layer.remove(), on(type,fn){
        if(type==='popupopen') events.addEventListener(type,e=>fn(e.detail));
        else if(type==='contextmenu') target.addEventListener(type,e=>{e.preventDefault();fn({latlng:geographic(native.getEventCoordinate(e))});});
        else native.on(({click:'singleclick',mousemove:'pointermove',move:'pointerdrag'})[type]||type,e=>fn({latlng:e.coordinate&&geographic(e.coordinate)}));
      }
    };
  },
  marker(point,options={}) {
    const el=document.createElement('div'); el.innerHTML=options.icon?.html||''; el.title=options.title||'';
    const overlay=new ol.Overlay({element:el,position:project(point),positioning:'center-center',stopEvent:true});
    let owner,popup,content;
    const marker={point,addTo(group){if(group.addMarker){group.addMarker(this);return this;} owner=group;group.native.addOverlay(overlay);overlay.getElement().parentNode.style.zIndex=options.zIndexOffset||1;return this;},
      remove(){popup?.remove();owner?.native.removeOverlay(overlay);owner=null;},
      setLatLng(p){this.point=p;overlay.setPosition(project(p));return this;},
      on(type,fn){el.addEventListener(type,fn);return this;},
      bindTooltip(html){const tip=document.createElement('div');tip.innerHTML=html;el.title=tip.textContent;return this;},
      bindPopup(value){content=value;el.addEventListener('click',()=>this.openPopup());return this;},
      openPopup(){if(!owner)return this;owner.activePopup?.remove();const m=owner,box=document.createElement('div');box.className='map-popup raised';
        const close=document.createElement('button');close.textContent='×';box.append(close);
        if(typeof content==='string')box.insertAdjacentHTML('beforeend',content);else box.append(content);
        const pane=new ol.Overlay({element:box,position:overlay.getPosition(),positioning:'bottom-center',offset:[0,-18],autoPan:true});
        m.native.addOverlay(pane);popup={remove:()=>m.native.removeOverlay(pane),getElement:()=>box};m.activePopup=popup;close.onclick=popup.remove;
        m.events.dispatchEvent(new CustomEvent('popupopen',{detail:{popup}}));return this;}
    };return marker;
  },
  layerGroup(){return groupLayer();},markerClusterGroup(opts){return groupLayer(opts);},
  polygon:(p,o)=>shape('polygon',p,o),polyline:(p,o)=>shape('line',p,o),circle:(p,o)=>shape('circle',p,o),circleMarker:(p,o)=>shape('dot',p,o)
};

function groupLayer(opts){
  let owner,frame;const items=[],shown=new Set(),badges=[];
  function refresh(){frame=0;if(!owner)return;
    const cells=new Map(),visible=new Set();
    for(const item of items){
      const xy=owner.native.getPixelFromCoordinate(project(item.point));if(!xy)continue;
      const key=xy.map(n=>Math.floor(n/opts.maxClusterRadius)).join(',');
      if(!cells.has(key))cells.set(key,[]);cells.get(key).push(item);
    }
    for(const badge of badges)badge.remove();badges.length=0;
    for(const members of cells.values()){
      if(members.length===1||owner.getZoom()>=19){members.forEach(m=>visible.add(m));continue;}
      const point=members[0].point,icon=opts.iconCreateFunction?.({getChildCount:()=>members.length})||{html:'<div class="ulclus">'+members.length+'</div>'};
      badges.push(atlas.marker(point,{icon}).on('click',()=>owner.setView(point,owner.getZoom()+2)).addTo(owner));
    }
    for(const m of shown)if(!visible.has(m)){m.remove();shown.delete(m);}
    for(const m of visible)if(!shown.has(m)){m.addTo(owner);shown.add(m);}
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(refresh);}
  return {addTo(map){this.remove();owner=map;if(opts){map.native.on('moveend',schedule);schedule();}else items.forEach(m=>m.addTo(owner));return this;},
    addMarker(m){items.push(m);if(owner){if(opts)schedule();else m.addTo(owner);}},
    clearLayers(){for(const m of [...items,...badges])m.remove();items.length=badges.length=0;shown.clear();},
    remove(){if(!owner)return;owner.native.un('moveend',schedule);cancelAnimationFrame(frame);frame=0;for(const m of [...items,...badges])m.remove();shown.clear();badges.length=0;owner=null;}
  };
}
function shape(kind,points,o){
  let radius=o.radius,owner,tip;
  function geometry(){if(kind==='line')return new ol.geom.LineString(points.map(project));
    if(kind==='polygon')return new ol.geom.Polygon([[...points,points[0]].map(project)]);
    if(kind==='circle')return ol.geom.Polygon.circular(ol.proj.toLonLat(project(points)),radius).transform('EPSG:4326','EPSG:3857');
    return new ol.geom.Point(project(points));}
  const feature=new ol.Feature(geometry()),stroke=new ol.style.Stroke({color:o.color,width:o.weight,lineDash:o.dashArray?.split(' ').map(Number)});
  const rgba=ol.color.asArray(o.fillColor||o.color).slice();rgba[3]=o.fillOpacity??0;
  const fill=new ol.style.Fill({color:rgba});
  const layer=new ol.layer.Vector({source:new ol.source.Vector({features:[feature]}),style:new ol.style.Style({stroke,fill,image:new ol.style.Circle({radius:radius||5,stroke,fill})})});
  let html;
  return {addTo(g){if(g.addMarker)g.addMarker(this);else{owner=g;g.native.addLayer(layer);}return this;},remove(){owner?.native.removeLayer(layer);tip?.remove();owner=null;},
    setLatLng(p){points=p;feature.setGeometry(geometry());return this;},setRadius(r){radius=r;feature.setGeometry(geometry());return this;},
    bindTooltip(value){html=value;return this;},openTooltip(){if(owner)tip=atlas.marker(points).addTo(owner).bindPopup(html).openPopup();return this;}
  };
}

export function basemap(map,mode,name){
  if(map.base)map.native.removeLayer(map.base);
  (map.refs||[]).forEach(l=>map.native.removeLayer(l));map.refs=[];
  const sources={
    Terrain:['https://a.tile.opentopomap.org/{z}/{x}/{y}.png','© OpenStreetMap contributors, SRTM | OpenTopoMap (CC-BY-SA)',17],
    Satellite:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}','Imagery © Esri and contributors',19],
    Streets:['https://tile.openstreetmap.org/{z}/{x}/{y}.png','© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',19]
  };
  const [url,attributions,maxZoom]=sources[name];
  const pixel=mode!=='dt';
  map.base=new ol.layer.Tile({className:mode==='px'?'tl-px':mode==='pxc'?'tl-pxc':'map-detail',zIndex:-1,source:new ol.source.XYZ({url,attributions,maxZoom,tileSize:pixel?512:256,interpolate:!pixel})});
  map.native.addLayer(map.base);
  // Satellite photos carry no names: lay Esri's reference tiles (roads, towns, borders) on top, kept crisp and unfiltered even in pixel mode
  if(name==='Satellite'){
    const ref=(path,z,className)=>new ol.layer.Tile({className,zIndex:z,source:new ol.source.XYZ({url:'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/'+path+'/MapServer/tile/{z}/{y}/{x}',maxZoom:19,tileSize:256,attributions:'Labels © Esri'})});
    map.refs=[ref('World_Transportation',-.6,'map-roads'),ref('World_Boundaries_and_Places',-.5,'map-places')];
    map.refs.forEach(l=>map.native.addLayer(l));
  }
}
