const project = point => ol.proj.fromLonLat(Array.isArray(point) ? [point[1],point[0]] : [point.lng,point.lat]);
const geographic = xy => { const [lng,lat] = ol.proj.toLonLat(xy); return {lat,lng}; };
// Keep view zoom independent of each XYZ source's native tile limit.
const MAX_MAP_ZOOM = 22;
export const atlas = {
  latLng: point => geographic(project(point)),
  latLngBounds(points) {
    const extent = ol.extent.boundingExtent(points.map(project));
    return {extent, contains: p => ol.extent.containsCoordinate(extent,project(p)), pad: n => ({extent:ol.extent.buffer(extent,n*Math.max(ol.extent.getWidth(extent),ol.extent.getHeight(extent)))})};
  },
  divIcon: options => options,
  map(id, options) {
    const target = document.getElementById(id);
    const view = new ol.View({center:project([37.5,-80.5]),zoom:7,minZoom:options.minZoom,maxZoom:MAX_MAP_ZOOM,constrainResolution:true});
    const native = new ol.Map({target,view,pixelRatio:1,controls:ol.control.defaults.defaults({rotate:false,attributionOptions:{collapsible:false}})});
    let bounds = options.maxBounds;
    native.on('movestart', () => target.classList.add('map-moving'));
    native.on('moveend', () => {
      target.classList.remove('map-moving');
      if (!bounds) return;
      const center = view.getCenter(), e = bounds.extent;
      if (!ol.extent.containsCoordinate(e,center)) view.setCenter([Math.min(e[2],Math.max(e[0],center[0])),Math.min(e[3],Math.max(e[1],center[1]))]);
    });
    const events = new EventTarget();
    return {native,view,target,events,
      setMaxBounds(b){bounds=b;}, setMinZoom(z){view.setMinZoom(z);},
      setView(p,z){view.setCenter(project(p)); view.setZoom(Math.min(z, MAX_MAP_ZOOM)); return this;},
      getZoom:()=>view.getZoom(),getCenter:()=>geographic(view.getCenter()),
      distance:(a,b)=>ol.sphere.getDistance(ol.proj.toLonLat(project(a)),ol.proj.toLonLat(project(b))),
      getBounds(){const e=ol.proj.transformExtent(view.calculateExtent(native.getSize()),'EPSG:3857','EPSG:4326');return {getWest:()=>e[0],getSouth:()=>e[1],getEast:()=>e[2],getNorth:()=>e[3]};},
      fitBounds:b=>view.fit(b.extent,{maxZoom:MAX_MAP_ZOOM}), invalidateSize:()=>native.updateSize(),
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
    const marker={point,title:el.title,activate:()=>el.click(),getCoordinate:()=>overlay.getPosition(),addTo(group){if(group.addMarker){group.addMarker(this);return this;} owner=group;group.native.addOverlay(overlay);overlay.getElement().parentNode.style.zIndex=options.zIndexOffset||1;return this;},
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

function groupLayer(opts) {
  let owner, frame = 0, regroup = false;
  const items = new Set(), shown = new Set(), badges = new Set();

  function removeOutside(markers, extent) {
    for (const marker of markers) {
      if (!ol.extent.containsCoordinate(extent, marker.getCoordinate())) {
        marker.remove();
        markers.delete(marker);
      }
    }
  }

  function refresh() {
    frame = 0;
    const rebuild = regroup;
    regroup = false;
    const size = owner?.native.getSize();
    if (!size?.[0] || !size[1]) return;
    const radius = opts.maxClusterRadius;
    const extent = ol.extent.buffer(owner.view.calculateExtent(size), radius * owner.view.getResolution());
    if (!rebuild) {
      removeOutside(shown, extent);
      removeOutside(badges, extent);
      return;
    }

    const atMaxZoom = owner.getZoom() >= owner.view.getMaxZoom();
    const showList = atMaxZoom && !!opts.openCluster;
    const candidates = [...items].filter(marker => ol.extent.containsCoordinate(extent, marker.getCoordinate()));
    const limit = opts.maxVisibleMarkers ?? Infinity;
    const cells = new Map(), visible = new Set();

    let keyFor;
    if (candidates.length > limit) {
      // Partition the viewport into at most the allowed number of marker cells.
      const width = ol.extent.getWidth(extent), height = ol.extent.getHeight(extent);
      const columns = Math.max(1, Math.min(limit, Math.floor(Math.sqrt(limit * width / height))));
      const rows = Math.floor(limit / columns);
      keyFor = ([x, y]) => {
        const col = Math.min(columns - 1, Math.floor((x - extent[0]) * columns / width));
        const row = Math.min(rows - 1, Math.floor((y - extent[1]) * rows / height));
        return col + ',' + row;
      };
    } else if (!atMaxZoom || showList) {
      keyFor = coordinate => owner.native.getPixelFromCoordinate(coordinate)?.map(n => Math.floor(n / radius)).join(',');
    }

    for (const marker of candidates) {
      if (!keyFor) { visible.add(marker); continue; }
      const key = keyFor(marker.getCoordinate());
      if (key === undefined) continue;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(marker);
    }
    for (const badge of badges) badge.remove();
    badges.clear();
    for (const members of cells.values()) {
      if (members.length === 1) { visible.add(members[0]); continue; }
      const point = members[0].point;
      const count = members.length;
      const icon = showList
        ? {html: `<button type="button" class="ulclus report-cluster" aria-label="Show ${count} reports">${count}</button>`}
        : opts.iconCreateFunction?.({getChildCount: () => count}) || {html: '<div class="ulclus">' + count + '</div>'};
      const open = showList
        ? () => opts.openCluster(members)
        : () => owner.setView(point, owner.getZoom() + 2);
      badges.add(atlas.marker(point, {icon}).on('click', open).addTo(owner));
    }
    for (const marker of shown) if (!visible.has(marker)) { marker.remove(); shown.delete(marker); }
    for (const marker of visible) if (!shown.has(marker)) { marker.addTo(owner); shown.add(marker); }
  }

  function scheduleTrim() { if (!frame) frame = requestAnimationFrame(refresh); }
  function scheduleRefresh() { regroup = true; scheduleTrim(); }
  function clearRendered() {
    cancelAnimationFrame(frame);
    frame = 0;
    regroup = false;
    for (const marker of shown) marker.remove();
    for (const badge of badges) badge.remove();
    shown.clear();
    badges.clear();
  }

  return {
    addTo(map) {
      this.remove();
      owner = map;
      if (opts) {
        map.native.on(['moveend','change:size'], scheduleRefresh);
        map.view.on(['change:center','change:resolution'], scheduleTrim);
        scheduleRefresh();
      } else items.forEach(marker => marker.addTo(owner));
      return this;
    },
    addMarker(marker) {
      items.add(marker);
      if (owner) {
        if (opts) scheduleRefresh();
        else marker.addTo(owner);
      }
    },
    removeMarker(marker) {
      if (!items.delete(marker)) return;
      if (!opts || shown.delete(marker)) marker.remove();
      if (opts && owner) scheduleRefresh();
    },
    clearLayers() {
      if (opts) clearRendered();
      else items.forEach(marker => marker.remove());
      items.clear();
    },
    remove() {
      if (!owner) return;
      if (opts) {
        owner.native.un(['moveend','change:size'], scheduleRefresh);
        owner.view.un(['change:center','change:resolution'], scheduleTrim);
        clearRendered();
      } else items.forEach(marker => marker.remove());
      owner = null;
    }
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
  map.base=new ol.layer.Tile({className:mode==='px'?'tl-px':mode==='pxc'?'tl-pxc':'map-detail',zIndex:-1,source:new ol.source.XYZ({url,attributions,maxZoom,tileSize:pixel?512:256,interpolate:!pixel,transition:0})});
  map.native.addLayer(map.base);
  // Satellite photos carry no names: lay Esri's reference tiles (towns, borders; no roads) on top, kept crisp and unfiltered even in pixel mode
  if(name==='Satellite'){
    const ref=(path,z,className)=>new ol.layer.Tile({className,zIndex:z,source:new ol.source.XYZ({url:'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/'+path+'/MapServer/tile/{z}/{y}/{x}',maxZoom:19,tileSize:256,transition:0,attributions:'Labels © Esri'})});
    map.refs=[ref('World_Boundaries_and_Places',-.5,'map-places')];
    map.refs.forEach(l=>map.native.addLayer(l));
  }
}
