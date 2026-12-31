// Draws the demo trip's illustrated "photos" into tools/demo/. Run: node tools/draw-demo.js
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const out=path.join(__dirname,'demo');fs.mkdirSync(out,{recursive:true});
let seed=1;const R=(a=0,b=1)=>{seed=(seed*16807)%2147483647;return a+(b-a)*(seed/2147483647)};
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const P=(d,f,x='')=>`<path d="${d}" fill="${f}" ${x}/>`,B=(x,y,w,h,f,o='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`,C=(x,y,r,f,o='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const G=(id,a,b,x2=0,y2=1)=>`<linearGradient id="${id}" x2="${x2}" y2="${y2}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const cloud=(x,y,s,f)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="${f}"><ellipse cx="0" cy="0" rx="120" ry="26"/><ellipse cx="-30" cy="-22" rx="52" ry="34"/><ellipse cx="38" cy="-30" rx="62" ry="44"/></g>`;

function lisbon(){
  const win=(x,y,w,h,sk)=>`<g transform="translate(${x} ${y}) skewY(${sk})">${B(-8,-8,w+16,h+16,'#fff6e2')}${B(0,0,w,h,'#2f5d73')}${B(0,0,w/2-3,h,'#3f7690')}${B(-14,h-34,w+28,42,'none','stroke="#23343b" stroke-width="5"')}${rep(5,i=>B(i*(w+20)/5-8,h-34,4,42,'#23343b'))}</g>`;
  return `<defs>${G('s','#6fb9d6','#fbe3b4')}${G('r','#5fa3b8','#bfe0d8')}${G('st','#8d8794','#c9bcb0',0,-1)}${G('tr','#f8c631','#eda81c')}</defs>
  ${B(0,0,1200,1500,'url(#s)')}${cloud(720,210,1.1,'#fff')}${cloud(430,330,.7,'#fff4dc')}
  ${B(300,690,600,130,'url(#r)')}${P('M300 700 Q480 668 640 690 T900 676V720H300Z','#7f9f93')}
  ${P('M0 0H330L440 560V860L0 1330Z','#e8907a')}${P('M330 0L440 560V860L400 902V430Z','#cf7564')}${P('M0 60L352 110L360 150L0 110Z','#fff1d8')}
  ${P('M1200 0H850L765 560V860L1200 1330Z','#f3d9a0')}${P('M1200 520L770 640V860L1200 1330Z','#5b9fae')}${rep(7,i=>rep(9,j=>`<path d="M${800+j*46} ${690+i*62+j*(-6+i*2)}l16 -14 16 16 -16 16Z" fill="#cfe9e6"/>`))}
  ${P('M1200 505L768 626V650L1200 545Z','#fff6e2')}
  ${win(60,210,100,190,8)}${win(232,250,74,170,8)}${win(60,560,100,200,3)}${win(236,575,76,170,3)}
  ${win(1010,190,110,200,-9)}${win(872,240,76,170,-9)}
  ${P('M0 900L130 880V1190L0 1330Z','#5a3b3a')}${P('M210 850L300 836V1010L210 1105Z','#2f6f5e')}
  ${P('M440 830H765L1200 1330V1500H0V1330Z','url(#st)')}
  ${rep(26,i=>`<path d="M${R(150,1050)} ${R(1080,1490)}h${R(30,70)}" stroke="#a89d99" stroke-width="6" stroke-linecap="round"/>`)}
  ${P('M548 830L330 1500H352L560 830Z','#5f5a66')}${P('M660 830L850 1500H872L672 830Z','#5f5a66')}
  <path d="M602 0V470M0 120L602 330L1200 90" stroke="#33434a" stroke-width="5" fill="none"/>
  <ellipse cx="604" cy="1216" rx="235" ry="34" fill="#5c5561"/>
  <path d="M604 470L560 560M604 470L648 560" stroke="#33434a" stroke-width="8"/>
  ${P('M425 640Q430 556 520 552H688Q778 556 783 640V680H425Z','#fff3d6')}
  <rect x="412" y="630" width="384" height="560" rx="30" fill="url(#tr)"/>${P('M700 632H766Q796 632 796 662V1160Q796 1190 766 1190H700Z','#d8901a')}
  ${B(436,662,336,34,'#fff3d6','rx="8"')}<text x="604" y="690" font-family="Barlow Condensed" font-weight="700" font-size="32" text-anchor="middle" fill="#23343b">28  GRAÇA</text>
  ${B(440,716,92,190,'#2c4a57','rx="12"')}${B(546,716,116,190,'#35596a','rx="12"')}${B(676,716,92,190,'#2c4a57','rx="12"')}
  ${P('M556 900L640 716H662V770L600 906H556Z','#5d8798')}${P('M448 880L510 720H532L470 900Z','#4d7787')}
  ${C(590,800,20,'#dba27c')}${P('M560 906Q562 826 592 826T626 906Z','#22333d')}${P('M568 792Q592 764 614 792Z','#22333d')}
  ${B(412,936,384,40,'#fff3d6')}${C(604,1052,46,'#fff3d6')}${C(604,1052,32,'#fffbe6')}${C(478,1060,20,'#c8402f')}${C(730,1060,20,'#c8402f')}
  ${B(400,1140,408,50,'#4a4048','rx="12"')}${B(470,1186,60,34,'#2c262d')}${B(680,1186,60,34,'#2c262d')}
  ${P('M0 600Q200 720 436 640','none','stroke="#fff" stroke-width="4"')}${rep(9,i=>{const t=(i+.5)/9,x=436*t,y=600+240*t-200*t*t;return P(`M${x-16} ${y}h34l-17 46Z`,['#f8c631','#3f7690','#e8573f'][i%3])})}`;
}
function peak(w){ // w: winter
  const c=w?{s1:'#24406e',s2:'#e79aa0',far:'#6a7fae',face:'#f4f6fb',shade:'#8ea6d0',rock:'#5f739f',hill:'#dfe7f4',hill2:'#b7c6e2',tree:'#2b4a63',tree2:'#1f3850',lake1:'#c9d6ec',lake2:'#93a9d0',fg:'#f7f9fd',fg2:'#d3def0'}
           :{s1:'#4fa9dc',s2:'#d9f0ee',far:'#8fb6c4',face:'#f3efe6',shade:'#6d7f92',rock:'#8d8a86',hill:'#7faa55',hill2:'#4f8a4e',tree:'#2f6b48',tree2:'#1f5140',lake1:'#7cc4d8',lake2:'#2f7f9d',fg:'#5b9645',fg2:'#3f7a3d'};
  const mt=`${P('M0 770L150 610L270 690L420 560L560 720H1200V610L1080 520L930 640L820 590L700 760H0Z',c.far)}
   ${P('M250 800L430 560L520 450L578 262Q600 205 640 222L676 262L742 420L860 590L1010 800Z',c.face)}
   ${P('M640 222L676 262L742 420L860 590L1010 800H700L650 640L690 520L628 400Z',c.shade)}
   ${P('M430 560L520 450L560 330L570 470L520 560L548 660L450 720L400 650Z',c.rock,'opacity=".75"')}${P('M700 800L720 640L690 520L770 610L850 760L860 800Z',c.rock,'opacity=".7"')}
   ${P('M0 800V700Q180 640 360 760T760 740T1200 690V800Z',c.hill)}${P('M0 800V760Q240 700 520 790T1200 750V800Z',c.hill2)}
   ${rep(26,i=>{const x=i<13?i*30+R(-8,8):820+(i-13)*31+R(-8,8),h=R(80,170),y=806;return P(`M${x} ${y-h}l${h*.24} ${h}h${-h*.48}Z`,i%2?c.tree:c.tree2)+(w?P(`M${x} ${y-h}l${h*.12} ${h*.5}l${-h*.1} ${-h*.08}l${-h*.12} ${h*.06}Z`,'#fff'):'')})}`;
  seed=9;const a=mt;
  return `<defs>${G('s',c.s1,c.s2)}${G('l',c.lake1,c.lake2)}<clipPath id="k"><rect y="800" width="1200" height="520"/></clipPath></defs>
  ${B(0,0,1200,800,'url(#s)')}${w?rep(60,()=>C(R(0,1200),R(0,330),R(1.5,3.5),'#fff')):cloud(230,240,1.2,'#fff')+cloud(980,340,.9,'#fff')}
  ${a}${B(0,800,1200,700,'url(#l)')}<g clip-path="url(#k)" opacity="${w?.35:.5}"><g transform="translate(0 1602) scale(1 -1)">${a}</g></g>
  ${rep(16,i=>`<path d="M${R(0,1000)} ${830+i*26}h${R(90,300)}" stroke="#fff" opacity="${w?.6:.35}" stroke-width="${2+i*.25}" stroke-linecap="round"/>`)}
  ${P('M0 1240Q220 1180 430 1290T860 1330T1200 1260V1500H0Z',c.fg)}${P('M0 1360Q300 1300 620 1400T1200 1370V1500H0Z',c.fg2)}
  ${w?rep(90,()=>C(R(0,1200),R(0,1500),R(3,9),'#fff','opacity=".85"')):rep(60,i=>{const x=R(0,1200),y=R(1390,1490);return `<path d="M${x} ${y}v26" stroke="#2c5a2e" stroke-width="4"/>`+C(x,y,R(7,13),['#f4d03f','#e2607c','#fff'][i%3])})}
  ${P(w?'M60 1240l120 -46 90 30 20 50 -200 20Z':'M60 1240l120 -46 90 30 20 50 -200 20Z',w?'#8ea0c4':'#8a8d8c')}${w?P('M60 1240l120 -46 90 30 -60 0 -50 16Z','#fff'):P('M180 1194l90 30 20 50 -90 6Z','#6b6f70')}`;
}
function venice(){
  const house=(x,w,top,f,sh,rows,cols)=>B(x,top,w,1010-top,f)+B(x+w-26,top,26,1010-top,sh)+B(x-8,top-18,w+16,24,'#fff0d6')+rep(rows,r=>rep(cols,k=>{const u=w/cols,wx=x+k*u+u*.26,wy=top+56+r*150;return P(`M${wx} ${wy+96}V${wy+22}Q${wx+u*.22} ${wy-26} ${wx+u*.44} ${wy+22}V${wy+96}Z`,'#4c2f45')+B(wx-u*.14,wy+20,u*.12,76,'#3f7a6c')+B(wx+u*.46,wy+20,u*.12,76,'#3f7a6c')+B(wx-8,wy+96,u*.44+16,9,'#fff0d6')}));
  const all=house(-30,250,300,'#d9654b','#b74d3f',4,2)+house(212,190,420,'#f0a868','#cf8450',3,2)+house(800,190,380,'#eab6a2','#cc9484',4,2)+house(980,260,250,'#c94f55','#a43c4a',5,2);
  return `<defs>${G('s','#f58f6c','#ffe1a0')}${G('w','#e59a77','#2e6d78')}<clipPath id="k"><rect y="1010" width="1200" height="490"/></clipPath></defs>
  ${B(0,0,1200,1100,'url(#s)')}${C(600,640,120,'#fff3c9')}${C(600,640,190,'#fff3c9','opacity=".3"')}
  ${P('M470 1010V640H520V520L548 440L576 520V640H730V1010Z','#c77f77')}${P('M590 760Q590 660 660 660T730 760Z','#b76d70')}${B(655,620,10,44,'#b76d70')}
  ${all}
  ${P('M330 1010V900Q600 690 870 900V1010H800Q600 790 400 1010Z','#fbe6cb')}${P('M400 1010Q600 790 800 1010H776Q600 822 424 1010Z','#c99a86')}${rep(13,i=>{const x=360+i*40,y=900-105*(1-((x-600)/270)**2);return B(x-4,y-44,8,48,'#fbe6cb')})}<path d="M340 862Q600 676 860 862" stroke="#fbe6cb" stroke-width="14" fill="none"/>
  ${B(0,1010,1200,490,'url(#w)')}<g clip-path="url(#k)" opacity=".32"><g transform="translate(0 2020) scale(1 -1)">${all}</g></g>
  ${rep(38,i=>{const y=R(1030,1490),m=Math.abs(y-1010);return `<path d="M${R(250,850)} ${y}h${40+m*.35}" stroke="${i%3?'#ffd59a':'#1f5560'}" opacity=".6" stroke-width="${3+m*.012}" stroke-linecap="round"/>`})}
  ${rep(3,i=>{const x=[70,130,1110][i];return B(x,960,22,330,'#f7ead6')+rep(6,j=>P(`M${x} ${980+j*52}l22 -18v26l-22 18Z`,'#2f5f9a'))+C(x+11,956,15,'#e8b23c')})}
  <ellipse cx="620" cy="1330" rx="440" ry="22" fill="#174650" opacity=".7"/>
  ${P('M170 1210Q190 1330 420 1340H820Q1010 1330 1052 1170L1030 1150Q960 1270 800 1282H430Q250 1276 196 1200Z','#1f2430')}${P('M1052 1170L1036 1090H1010L1024 1160Z','#cfd4d8')}${rep(5,i=>B(1000,1096+i*14,30,7,'#cfd4d8'))}
  ${P('M480 1284Q490 1224 560 1222H700Q720 1250 716 1284Z','#b8263f')}${P('M500 1262H712V1284H484Z','#e5a83a')}
  ${B(300,1010,14,300,'#8b5a35','transform="rotate(-14 300 1300)"')}${P('M322 1280L334 1140Q360 1108 392 1140L398 1280Z','#fff')}${rep(5,i=>B(332,1146+i*24,62,11,'#24407a'))}${P('M326 1280h74l4 -56h-82Z','#1f2430')}${C(362,1088,28,'#c98d6b')}<ellipse cx="362" cy="1070" rx="50" ry="10" fill="#f3d58b"/>${B(336,1046,52,26,'#f3d58b')}${B(336,1062,52,9,'#b8263f')}<path d="M338 1150L278 1190M390 1150L268 1130" stroke="#fff" stroke-width="18" stroke-linecap="round"/>`;
}
function santorini(){
  return `<defs>${G('s','#3f9fd8','#cfeef2')}${G('w','#2a86bd','#125a96')}${G('d','#3f7fd8','#1b4aa0',1,0)}${G('h','#ffffff','#dfe6f0',1,0)}</defs>
  ${B(0,0,1200,1500,'url(#s)')}${cloud(960,190,1,'#fff')}${cloud(240,130,.6,'#fff')}
  ${B(0,560,1200,600,'url(#w)')}${P('M640 560Q720 500 820 512T1010 500T1200 470V560Z','#7a98b8')}${P('M0 560V520Q120 500 240 540L300 560Z','#8aa8c4')}
  ${rep(26,i=>`<path d="M${R(300,1150)} ${R(585,900)}h${R(20,100)}" stroke="#8fd0ea" stroke-width="4" opacity=".7" stroke-linecap="round"/>`)}
  ${P('M820 690h150l-26 34h-102Z','#fff')}${P('M890 560l70 118h-70Z','#fff')}${P('M880 580v98h-54Z','#e6eef6')}
  ${P('M0 720L120 760L260 860L420 900L520 1010L760 1060L900 1180L1200 1240V1500H0Z','#a5614c')}${P('M0 820L240 960L500 1080L1200 1330V1500H0Z','#864a40')}
  ${B(60,800,300,420,'url(#h)')}${B(300,800,60,420,'#c3d0e2')}${P('M80 800Q80 640 210 640T340 800Z','url(#d)')}${P('M112 760Q130 668 200 660Q150 700 146 770Z','#86b4f0')}${B(204,580,12,64,'#fff')}${B(188,596,44,11,'#fff')}${B(60,792,300,18,'#fff')}
  ${P('M120 1000V920Q152 876 184 920V1000Z','#1f56ad')}${P('M230 1000V920Q262 876 294 920V1000Z','#1f56ad')}
  ${B(400,900,250,420,'url(#h)')}${B(596,900,54,420,'#c3d0e2')}${P('M420 900Q420 770 525 770T630 900Z','url(#d)')}${P('M446 870Q460 796 512 786Q472 820 470 876Z','#86b4f0')}${B(520,720,11,54,'#fff')}${B(506,734,39,10,'#fff')}${B(400,892,250,16,'#fff')}
  ${P('M470 1120V1020Q504 972 538 1020V1120Z','#1f56ad')}
  ${B(690,960,200,360,'#fff')}${P('M690 960Q790 890 890 960Z','#fff')}${B(850,956,40,364,'#c3d0e2')}${rep(3,i=>P(`M${716+i*46} 1060V1000Q${731+i*46} 976 ${746+i*46} 1000V1060Z`,'#9db4d2')+C(731+i*46,1024,13,'#d9a441'))}
  ${P('M0 1180H700L760 1240H1200V1500H0Z','#f6f8fc')}${rep(6,i=>B(360-i*46,1210+i*50,480+i*92,50,i%2?'#e3e9f3':'#fff')+B(360-i*46,1250+i*50,480+i*92,10,'#c3d0e2'))}
  ${B(0,1120,90,380,'#fff')}${B(1010,1150,190,350,'#fff')}${B(1010,1150,30,350,'#d7dfec')}${P('M1080 1500V1300Q1130 1236 1180 1300V1500Z','#1f56ad')}
  ${rep(150,()=>{const a=R(0,6.28),r=Math.sqrt(R())*1;return C(1060+Math.cos(a)*r*210,1130+Math.sin(a)*r*120,R(10,24),['#d62a79','#ee4f95','#b81c66','#3f7d4b'][Math.floor(R(0,3.4))])})}
  ${rep(60,()=>C(R(-20,150),R(1080,1250),R(10,22),['#d62a79','#ee4f95','#b81c66','#3f7d4b'][Math.floor(R(0,3.4))]))}`;
}
function giza(){
  const pyr=(x,y,w,h,a,b)=>P(`M${x} ${y-h}L${x-w} ${y}H${x+w*.28}Z`,a)+P(`M${x} ${y-h}L${x+w*.28} ${y}H${x+w}Z`,b)+rep(11,i=>{const t=(i+1)/12;return `<path d="M${x-w*t} ${y-h+h*t}H${x+w*.28*t}" stroke="#00000018" stroke-width="5"/><path d="M${x+w*.28*t} ${y-h+h*t}H${x+w*t}" stroke="#00000022" stroke-width="5"/>`});
  const camel=(x,y,s,f)=>`<g transform="translate(${x} ${y}) scale(${s})">${P('M-90 0L-84 -88Q-104 -140 -62 -150Q-30 -156 -14 -196Q6 -224 28 -192Q42 -152 74 -146Q96 -150 104 -200L112 -236Q116 -256 140 -254L170 -246Q178 -236 164 -230L140 -224L130 -150Q122 -100 92 -92L96 0H80L68 -84H-52L-66 -84L-74 0Z','#4a2c2a')}${P('M-34 -152Q0 -210 44 -152L52 -110H-40Z',f)}${P('M-6 -190Q-4 -262 14 -262T34 -190Z','#f5ead6')}${C(14,-276,15,'#7a4a35')}${P('M-3 -276Q14 -304 31 -276L32 -262L26 -284H2Z','#f5ead6')}</g>`;
  const palm=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0Q-14 -170 20 -330" stroke="#5b3a2e" stroke-width="22" fill="none"/>${rep(8,i=>`<path d="M20 -330q${[-60,-110,-120,-60,60,110,120,50][i]} ${[-110,-70,10,50,-110,-70,10,60][i]} ${[-110,-170,-150,-80,110,170,150,80][i]} ${[-50,30,120,170,-50,30,120,170][i]}q-10 -90 ${[110,170,150,80,-110,-170,-150,-80][i]} ${[50,-30,-120,-170,50,-30,-120,-170][i]}" fill="${i%2?'#2f6a4c':'#3f8258'}"/>`)}</g>`;
  return `<defs>${G('s','#e9774f','#ffdf9a')}${G('d1','#f0b765','#d98f49')}${G('d2','#d98f49','#a85f3c')}</defs>
  ${B(0,0,1200,1500,'url(#s)')}${C(860,420,130,'#fff2c2')}${C(860,420,200,'#fff2c2','opacity=".25"')}${cloud(260,300,1,'#f7a274')}${cloud(1010,560,.7,'#f9b57e')}
  ${pyr(1000,900,270,300,'#e9ab66','#b8744d')}${pyr(700,920,330,390,'#efb468','#b06b48')}${pyr(330,960,470,560,'#f7c476','#a9623f')}
  ${P('M330 400L282 457L306 448L330 470L348 446L356 452Z','#fbe3ae')}
  ${P('M0 940Q300 880 620 950T1200 900V1500H0Z','url(#d1)')}${P('M0 1130Q340 1010 700 1130T1200 1060V1500H0Z','#c97f45')}
  ${camel(420,1100,.82,'#2f7f86')}${camel(700,1112,.82,'#c8324a')}${camel(960,1092,.82,'#3b4f97')}
  ${P('M0 1300Q260 1180 620 1310T1200 1250V1500H0Z','url(#d2)')}${rep(7,i=>`<path d="M${40+i*70} ${1360+i*14}q240 -50 520 10" stroke="#8d4c33" opacity=".45" stroke-width="5" fill="none"/>`)}
  ${palm(1080,1360,1.25)}${palm(960,1400,.9)}`;
}
const scenes={lisbon:lisbon,'zermatt-then':()=>peak(0),'zermatt-now':()=>peak(1),venice,santorini,giza};
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1200,height:1500}});
for(const k in scenes){seed=7;await p.setContent(`<style>body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500"><filter id="gr"><feTurbulence baseFrequency=".8" numOctaves="2"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .9 -.3"/></filter>${scenes[k]()}<rect width="1200" height="1500" filter="url(#gr)" opacity=".22" style="mix-blend-mode:soft-light"/></svg>`);
 await p.screenshot({path:`${out}/${k}.jpg`,type:'jpeg',quality:84});
 // the small version used on map pins
 const src='data:image/jpeg;base64,'+fs.readFileSync(`${out}/${k}.jpg`).toString('base64');
 const t=await p.evaluate(async s=>{const i=new Image;i.src=s;await i.decode();const c=document.createElement('canvas');c.width=c.height=320;const m=Math.min(i.width,i.height);c.getContext('2d').drawImage(i,(i.width-m)/2,(i.height-m)/2,m,m,0,0,320,320);return c.toDataURL('image/jpeg',.82)},src);
 fs.writeFileSync(`${out}/${k}-thumb.jpg`,Buffer.from(t.split(',')[1],'base64'))}
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,400px)">${Object.keys(scenes).map(k=>`<img width=400 src="data:image/jpeg;base64,${fs.readFileSync(`${out}/${k}.jpg`).toString('base64')}">`).join('')}`);
await p.screenshot({path:'/tmp/claude-0/s/474150717502/scratchpad/sheet.jpg',type:'jpeg'});await b.close()})();
