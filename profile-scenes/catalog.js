import {drawMothmanLite} from './mothman-lite.js';
import {sceneFx, sceneWarp, sceneGrass} from './fx-data.js';

// Art coordinates are in the original 960 × 360 composition.
export const scenes = new Map([
  ['firewatch', {name: 'Firewatch', seconds: 24, focus: 22, detail: ['cloud',356,3], mist: [173,'#e0b1af'], motes: 'fireflies', light: [147,143,'#ffc478']}],
  ['mothman-lite', {name: 'Mothman (new)', seconds: 20, focus: 77, draw: drawMothmanLite}],
  ['mothman', {name: 'Mothman', seconds: 22, focus: 77, detail: ['water',251,236], mist: [201,'#8295a9'], light: [740,52,'#d94e44']}],
  ['rainy-cabin', {name: 'Rainy Cabin', seconds: 18, focus: 24, detail: ['window',121,126], mist: [212,'#8caeae'], motes: 'rain'}],
  ['lost-highway', {name: 'Lost Highway', seconds: 20, focus: 82, detail: ['neon',901,11], mist: [195,'#82aca4']}],
  ['first-contact', {name: 'First Contact', seconds: 26, focus: 22, detail: ['beam',190,135], motes: 'fireflies'}],
  ['blue-ridge', {name: 'Blue Ridge', seconds: 30, focus: 48, detail: ['cloud',214,0], mist: [175,'#c4dcea'], motes: 'dust'}],
  ['the-asylum', {name: 'The Asylum', seconds: 23, focus: 73, detail: ['window',748,91], mist: [245,'#909cae']}],
  ['black-hollow-mine', {name: 'Black Hollow Mine', seconds: 19, focus: 28, detail: ['lantern',161,113], motes: 'ash'}],
  ['silent-church', {name: 'Silent Church', seconds: 27, focus: 28, detail: ['candle',236,144], mist: [231,'#c3afc5']}],
  ['the-signal', {name: 'The Signal', seconds: 21, focus: 81, detail: ['aurora',329,0], light: [800,17,'#ff5654'], motes: 'stars', sky: 106}],
  ['forgotten-town', {name: 'Forgotten Town', seconds: 25, focus: 35, detail: ['cloud',387,0], motes: 'dust'}],
  ['autumn-creek', {name: 'Autumn Creek', seconds: 20, focus: 46, detail: ['water',217,228], motes: 'leaves'}],
  ['winter-hollow', {name: 'Winter Hollow', seconds: 28, focus: 73, detail: ['smoke',455,114], motes: 'snow'}],
  ['classified-facility', {name: 'Classified Facility', seconds: 16, focus: 24, detail: ['beacon',836,175], mist: [262,'#9cabc6']}],
  ['midnight-lake', {name: 'Midnight Lake', seconds: 30, focus: 26, detail: ['water',130,192], motes: 'stars', sky: 69}],
]);

for (const [id, fx] of Object.entries(sceneFx)) scenes.get(id).fx = fx;
for (const [id, warp] of Object.entries(sceneWarp)) scenes.get(id).warp = warp;

for (const [id, grass] of Object.entries(sceneGrass)) scenes.get(id).grass = grass;

export function artURL(id, file) {
  return new URL('./art/' + id + '/' + file + '.png', import.meta.url).href;
}
