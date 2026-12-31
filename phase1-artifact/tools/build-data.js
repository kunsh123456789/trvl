// Builds site/data/* and site/vendor/* from npm packages. Run: npm i && node tools/build-data.js
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),site=path.join(root,'site');
const topo=require('topojson-client'),wc=require('world-countries'),cities=require('all-the-cities');
const byNum={},by2={};for(const c of wc){byNum[c.ccn3]=c;by2[c.cca2]=c}
const odd={Kosovo:'XK','N. Cyprus':'CY',Somaliland:'SO','Indian Ocean Ter.':'AU'};
const extraIndependent=new Set(['TW','XK','PS','VA']);
function world(res){
  const t=JSON.parse(fs.readFileSync(require.resolve(`world-atlas/countries-${res}.json`)));
  const gs=t.objects.countries.geometries;
  const nb=topo.neighbors(gs),col=[];
  gs.forEach((g,i)=>{const used=new Set(nb[i].map(j=>col[j]));let c=(i*7)%5;for(let k=0;k<5&&used.has(c);k++)c=(c+1)%5;col[i]=c});
  gs.forEach((g,i)=>{const a2=byNum[g.id]?.cca2||odd[g.properties.name]||'';g.id=a2;g.properties={c:col[i]}});
  delete t.objects.land;return t}
const w50=world('50m'),w110=world('110m');
// same colour for a country in both resolutions
const col={};w50.objects.countries.geometries.forEach(g=>{if(!(g.id in col))col[g.id]=g.properties.c;g.properties.c=col[g.id]});
w110.objects.countries.geometries.forEach(g=>{if(g.id in col)g.properties.c=col[g.id]});
fs.writeFileSync(site+'/data/world-50m.json',JSON.stringify(w50));
fs.writeFileSync(site+'/data/world-110m.json',JSON.stringify(w110));
const names=wc.filter(c=>c.cca2).map(c=>({id:c.cca2,name:c.name.common,sovereign:!!(c.independent||extraIndependent.has(c.cca2))}));
fs.writeFileSync(site+'/data/countries.json','[\n'+names.map(x=>JSON.stringify(x)).join(',\n')+'\n]');
// famous places GeoNames lists without a population (approximate centre coordinates)
const extra=[['Vernazza','IT',44.135,9.685],['Corniglia','IT',44.12,9.71],['Machu Picchu','PE',-13.163,-72.545],['Hallstatt','AT',47.562,13.649],['Fira','GR',36.417,25.432],['Oia','GR',36.462,25.376],['Petra','JO',30.329,35.444],['Angkor Wat','KH',13.412,103.867],['Uluru','AU',-25.344,131.037],['Grand Canyon Village','US',36.054,-112.14],['Yosemite Valley','US',37.746,-119.593],['Lake Louise','CA',51.425,-116.177],['Stonehenge','GB',51.179,-1.826],['Giza Pyramids','EG',29.979,31.134],['Taj Mahal','IN',27.175,78.042],['Niagara Falls (viewpoint)','CA',43.079,-79.078],['Mont-Saint-Michel','FR',48.636,-1.511],['Skógafoss','IS',63.532,-19.511],['Geirangerfjord','NO',62.101,7.206],['Mount Fuji','JP',35.361,138.727],['Victoria Falls','ZW',-17.924,25.856],['Torres del Paine','CL',-50.942,-73.406],['Milford Sound','NZ',-44.671,167.926],['Hampi','IN',15.335,76.46],['Chichén Itzá','MX',20.684,-88.568],['Ha Long Bay','VN',20.91,107.184],['Plitvice Lakes','HR',44.88,15.616],['Riomaggiore','IT',44.099,9.738],['Manarola','IT',44.107,9.729],['Portofino','IT',44.303,9.21],['Kruger National Park','ZA',-23.988,31.555],['Serengeti','TZ',-2.333,34.833],['Salar de Uyuni','BO',-20.134,-67.489],['Easter Island','CL',-27.113,-109.35],['Great Barrier Reef','AU',-18.286,147.7],['Bagan','MM',21.171,94.858],['Great Wall at Mutianyu','CN',40.432,116.57]];
const rows=cities.filter(c=>c.population>=2000&&by2[c.country]).map(c=>[c.name,c.country,c.loc.coordinates[1],c.loc.coordinates[0],c.population,c.country==='US'?c.adminCode:'']);
for(const e of extra)rows.push([...e,1e5,'']);
rows.sort((a,b)=>b[4]-a[4]);
const q=s=>s.replace(/[;\n]/g,' ');
fs.writeFileSync(site+'/data/cities.csv','name;country;lat;lng;pop;state\n'+rows.map(r=>[q(r[0]),r[1],+r[2].toFixed(3),+r[3].toFixed(3),r[4],r[5]].join(';')).join('\n'));
for(const [p,f] of [['d3-array','d3-array.min.js'],['d3-geo','d3-geo.min.js'],['topojson-client','topojson-client.min.js'],['exifr','full.umd.js']])
  fs.copyFileSync(path.join(root,'node_modules',p,'dist',f),path.join(site,'vendor',p==='exifr'?'exifr.min.js':f));
console.log(rows.length,'places');
