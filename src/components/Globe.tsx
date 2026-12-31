import Icon from './Icon';
import {useEffect,useMemo,useRef,useState} from 'react';
import maplibregl, {type GeoJSONSource,type Map as MapLibreMap,type StyleSpecification} from 'maplibre-gl';
import type {Feature,FeatureCollection,Geometry,Point} from 'geojson';
import type {AtlasState,City,Country} from '../types';
import 'maplibre-gl/dist/maplibre-gl.css';
import './Globe.css';
import GlobeArtwork from './GlobeArtwork';

export interface GlobeProps {
 countries:Country[];
 cities:City[];
 state:AtlasState;
 selectedCityId?:string|null;
 focusCity?:City|null;
 onCityClick:(id:string)=>void;
 onCountryClick:(id:string)=>void;
 resetKey:number;
}

const EMPTY:FeatureCollection={type:'FeatureCollection',features:[]};
const HOME={center:[12,28] as [number,number],zoom:1.05,pitch:0,bearing:0};
const homeView=(container:HTMLElement)=>({...HOME,zoom:Math.max(.15,Math.min(1.9,Math.log2(Math.min(container.clientWidth,container.clientHeight)*.88/153)))});
const INK='#102880',PINK='#ffb2d2';
const asset=(file:string)=>`${import.meta.env.BASE_URL}data/${file}`;
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const duration=()=>reduced()?0:650;
const source=(map:MapLibreMap,id:string)=>map.getSource(id) as GeoJSONSource|undefined;

function boundsFor(feature:Feature<Geometry>){
 let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
 const walk=(value:unknown):void=>{if(!Array.isArray(value))return;if(typeof value[0]==='number'){west=Math.min(west,value[0]);east=Math.max(east,value[0]);south=Math.min(south,value[1]);north=Math.max(north,value[1]);}else value.forEach(walk);};
 if(feature.geometry.type==='GeometryCollection')feature.geometry.geometries.forEach(g=>{if('coordinates' in g)walk(g.coordinates);});else walk(feature.geometry.coordinates);
 return [[west,south],[east,north]] as [[number,number],[number,number]];
}

export default function Globe(props:GlobeProps){
 const host=useRef<HTMLDivElement>(null);
 const mapRef=useRef<MapLibreMap|null>(null);
 const latest=useRef(props);latest.current=props;
 const [ready,setReady]=useState(false),[error,setError]=useState(false);
 const [artworkVisible,setArtworkVisible]=useState(true);
 const [areaAvailable,setAreaAvailable]=useState(false);
 const boundaries=useRef<Record<string,Feature<Geometry>>>({});
 const labels=useRef(new Map<string,maplibregl.Marker>());
 const previousCountries=useRef(new Set<string>());
 const lastFocus=useRef<string|null>(null);
 const lastReset=useRef(props.resetKey);
 const cityById=useMemo(()=>new Map(props.cities.map(c=>[c.id,c])),[props.cities]);
 const cityIndex=useRef(cityById);cityIndex.current=cityById;

 function updateArtworkVisibility(){
  const map=mapRef.current,container=host.current;
  if(map&&container)setArtworkVisible(map.getZoom()<=homeView(container).zoom+.03);
 }

 function updateLabels(){
  const map=mapRef.current;if(!map||!readyRef.current)return;
  const current=latest.current;
  const ids=new Set(current.state.visits);
  if(current.selectedCityId)ids.add(current.selectedCityId);
  for(const[id,marker]of labels.current)if(!ids.has(id)){marker.remove();labels.current.delete(id);}
  for(const id of ids){
   const city=cityIndex.current.get(id);if(!city)continue;
   const show=map.getZoom()>=2||id===current.selectedCityId||id==='2267057';
   let marker=labels.current.get(id);
   if(!marker){const element=document.createElement('span');element.className='globe-city-label';element.textContent=city.name;element.setAttribute('aria-hidden','true');marker=new maplibregl.Marker({element,anchor:'left',offset:[11,0],opacityWhenCovered:0}).setLngLat(city.coords).addTo(map);labels.current.set(id,marker);}
   marker.getElement().style.display=show?'block':'none';
  }
 }

 function updateData(){
  const map=mapRef.current;if(!map||!readyRef.current)return;
  const current=latest.current;
  const counts={...(current.state.memoryCounts||{})};
  for(const memory of current.state.memories)if(!current.state.memoryCounts||current.state.memoryCounts[memory.cityId]===undefined)counts[memory.cityId]=(counts[memory.cityId]||0)+1;
  const visited=new Set(current.state.manualCountries);
  for(const id of current.state.visits){const city=cityIndex.current.get(id);if(city)visited.add(city.countryId);}
  for(const id of previousCountries.current)if(!visited.has(id))map.setFeatureState({source:'countries',id},{visited:false});
  for(const id of visited)map.setFeatureState({source:'countries',id},{visited:true});
  previousCountries.current=visited;
  const cityIds=new Set(current.state.visits);if(current.selectedCityId)cityIds.add(current.selectedCityId);
  const points:Feature<Point>[]=[];
  for(const id of cityIds){const city=cityIndex.current.get(id);if(!city)continue;points.push({type:'Feature',id,geometry:{type:'Point',coordinates:city.coords},properties:{id,name:city.name,hasMemory:(counts[id]||0)>0,selected:id===current.selectedCityId}});}
  source(map,'cities')?.setData({type:'FeatureCollection',features:points});
  const areas:Feature<Geometry>[]=[];
  for(const[id,feature]of Object.entries(boundaries.current))if((counts[id]||0)>0||id===current.selectedCityId)areas.push({...feature,properties:{...feature.properties,cityId:id,hasMemory:(counts[id]||0)>0}});
  source(map,'city-areas')?.setData({type:'FeatureCollection',features:areas});
  updateLabels();
 }

 const readyRef=useRef(false);
 useEffect(()=>{
  if(!host.current)return;
  let map:MapLibreMap;
  try{
   const style:StyleSpecification={version:8,projection:{type:'globe'},sources:{countries:{type:'geojson',data:asset('countries.geojson'),promoteId:'id'},'country-outlines':{type:'geojson',data:asset('country-outlines.geojson')}},layers:[
    {id:'water',type:'background',paint:{'background-color':'#eaf0f8'}},
    {id:'country-fill',type:'fill',source:'countries',paint:{'fill-color':['case',['boolean',['feature-state','visited'],false],PINK,'#f0f3f8'],'fill-opacity':1}},
    {id:'country-lines',type:'line',source:'country-outlines',paint:{'line-color':'#aab8ce','line-width':.7}},
   ]};
   map=new maplibregl.Map({container:host.current,style,...homeView(host.current),minZoom:.15,maxZoom:13,attributionControl:false,dragRotate:false,pitchWithRotate:false,touchPitch:false,clickTolerance:5,renderWorldCopies:false,fadeDuration:reduced()?0:200});
   mapRef.current=map;
   map.scrollZoom.disable();
   const wheel=(event:WheelEvent)=>{
    event.preventDefault();
    const rect=map.getCanvas().getBoundingClientRect();
    const point:[number,number]=[event.clientX-rect.left,event.clientY-rect.top];
    const around=map.unproject(point);
    const unit=event.deltaMode===1?16:event.deltaMode===2?rect.height:1;
    const delta=Math.max(-240,Math.min(240,event.deltaY*unit));
    const target=Math.max(map.getMinZoom(),Math.min(map.getMaxZoom(),map.getZoom()-delta*.0026));
    map.stop();map.jumpTo({zoom:target});
    for(let i=0;i<5;i++){
     const projected=map.project(around),dx=projected.x-point[0],dy=projected.y-point[1];
     if(Math.hypot(dx,dy)<.05)break;
     map.panBy([dx,dy],{duration:0});
    }
   };
   map.getCanvas().addEventListener('wheel',wheel,{passive:false});
   map.touchZoomRotate.disableRotation();
   map.on('load',()=>{
    map.addSource('city-areas',{type:'geojson',data:EMPTY});
    map.addLayer({id:'city-areas-fill',type:'fill',source:'city-areas',paint:{'fill-color':['case',['boolean',['get','hasMemory'],false],INK,'#e1e8f2'],'fill-opacity':1}});
    map.addLayer({id:'city-areas-line',type:'line',source:'city-areas',paint:{'line-color':INK,'line-width':1.5}});
    map.addSource('cities',{type:'geojson',data:EMPTY});
    map.addLayer({id:'city-points',type:'circle',source:'cities',paint:{'circle-radius':['case',['boolean',['get','selected'],false],7,5],'circle-color':['case',['boolean',['get','hasMemory'],false],INK,'#ffffff'],'circle-stroke-color':['case',['boolean',['get','hasMemory'],false],'#ffffff',INK],'circle-stroke-width':2}});
    readyRef.current=true;setReady(true);updateData();updateArtworkVisibility();
   });
   map.on('zoom',updateLabels);
   map.on('zoom',updateArtworkVisibility);
   map.on('resize',updateArtworkVisibility);
   map.on('click',event=>{
    if(!readyRef.current)return;
    const features=map.queryRenderedFeatures(event.point,{layers:['city-points','city-areas-fill','country-fill']});
    const point=features.find(f=>f.layer.id==='city-points');if(point?.properties?.id){latest.current.onCityClick(String(point.properties.id));return;}
    const area=features.find(f=>f.layer.id==='city-areas-fill');if(area?.properties?.cityId){latest.current.onCityClick(String(area.properties.cityId));return;}
    const country=features.find(f=>f.layer.id==='country-fill');if(country?.properties?.id)latest.current.onCountryClick(String(country.properties.id));
   });
   map.on('mousemove',event=>{if(readyRef.current)map.getCanvas().style.cursor=map.queryRenderedFeatures(event.point,{layers:['city-points','city-areas-fill','country-fill']}).length?'pointer':'grab';});
   map.on('error',event=>{console.warn('Atlas map resource error',event.error?.message);if(!readyRef.current)setError(true);});
   map.getCanvas().setAttribute('aria-label','Interactive globe. Drag to rotate, scroll to zoom, or use the Places list.');
  }catch{setError(true);return;}
  const observer=new ResizeObserver(()=>map.resize());observer.observe(host.current);
  return()=>{observer.disconnect();labels.current.forEach(marker=>marker.remove());labels.current.clear();readyRef.current=false;setReady(false);previousCountries.current=new Set();map.remove();mapRef.current=null;};
 },[]);

 useEffect(()=>{
  let alive=true;
  Promise.allSettled([['2988507','paris'],['2996944','lyon'],['2990440','nice']].map(async([id,key])=>{const response=await fetch(asset(`boundaries/${key}.geojson`));if(!response.ok)throw Error('Boundary unavailable');return[id,await response.json()] as [string,Feature<Geometry>];})).then(results=>{
   if(!alive)return;
   for(const result of results)if(result.status==='fulfilled')boundaries.current[result.value[0]]=result.value[1];
   setAreaAvailable(true);updateData();
  });
  return()=>{alive=false;};
 },[]);

 useEffect(()=>{updateData();},[ready,props.state,props.selectedCityId,cityById,areaAvailable]);
 useEffect(()=>{
  const map=mapRef.current,city=props.focusCity;
  if(!city){lastFocus.current=null;return;}
  if(!map||!ready)return;
  lastFocus.current=city.id;
  const boundary=boundaries.current[city.id];
  if(boundary)map.fitBounds(boundsFor(boundary),{padding:65,maxZoom:11,duration:duration(),pitch:0,bearing:0});
  else map.flyTo({center:city.coords,zoom:5,duration:duration(),pitch:0,bearing:0});
 },[props.focusCity,ready,areaAvailable]);
 useEffect(()=>{
  if(lastReset.current===props.resetKey)return;
  lastReset.current=props.resetKey;lastFocus.current=null;
  if(mapRef.current&&host.current)mapRef.current.flyTo({...homeView(host.current),duration:duration()});
 },[props.resetKey]);

 const reset=()=>{lastFocus.current=null;if(mapRef.current&&host.current)mapRef.current.flyTo({...homeView(host.current),duration:duration()});};
 return <div className="globe-component">
  <div className="globe-canvas" ref={host}/>
  <GlobeArtwork visible={artworkVisible}/>
  {!ready&&!error&&<div className="globe-feedback" role="status">Finding your place in the world…</div>}
  {error&&<div className="globe-feedback globe-error" role="status"><strong>The globe is unavailable.</strong><span>Your places and stories are still available in the Places list.</span></div>}
  <div className="globe-service-row">
   <div className="globe-legend"><span><i className="globe-country-key"/>Visited country</span><span><i className="globe-city-key"/>Visited city</span></div>
   <span className="globe-drag-hint">Drag to rotate · scroll to zoom</span>
   <div className="globe-controls"><button type="button" onClick={()=>mapRef.current?.zoomOut({duration:duration()})} aria-label="Zoom out" disabled={!ready}><Icon name="minus"/></button><button type="button" onClick={()=>mapRef.current?.zoomIn({duration:duration()})} aria-label="Zoom in" disabled={!ready}><Icon name="plus"/></button><button type="button" className="globe-reset" onClick={reset} disabled={!ready}>Show the world <span aria-hidden="true"><Icon name="arrow-up-right"/></span></button></div>
  </div>
  <p className="globe-attribution"><a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noreferrer">Natural Earth</a> · <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> · City boundaries: <a href="https://www.data.gouv.fr/datasets/contours-administratifs" target="_blank" rel="noreferrer">data.gouv.fr, ODbL (simplified)</a></p>
 </div>;
}
