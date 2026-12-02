import { WIDTH, HEIGHT, COLORS } from './config.js';
import { speedKmh } from './car.js';

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
};
const formatTime = (value) => {
  if (!Number.isFinite(value)) return '--:--.---';
  const minutes = Math.floor(value/60), seconds = value%60;
  return `${minutes}:${seconds.toFixed(3).padStart(6,'0')}`;
};
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));

function pathTrack(ctx, track) {
  ctx.beginPath();
  track.samples.forEach((point,index) => index ? ctx.lineTo(point.x,point.y) : ctx.moveTo(point.x,point.y));
  ctx.closePath();
}

function drawGround(ctx, track, time) {
  ctx.fillStyle = '#151f23'; ctx.fillRect(-550,-500,1100,1000);
  for (let i=0;i<22;i++) {
    ctx.strokeStyle = i%2 ? 'rgba(129,153,148,.025)' : 'rgba(0,0,0,.06)';
    ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-530,-450+i*43); ctx.lineTo(530,-450+i*43); ctx.stroke();
  }
  ctx.fillStyle = '#0a2933';
  ctx.beginPath();
  if (track.waterSide > 0) {
    ctx.moveTo(45,-330); ctx.lineTo(500,-330); ctx.lineTo(500,350); ctx.lineTo(100,350); ctx.lineTo(82,190); ctx.lineTo(110,40); ctx.closePath();
  } else {
    ctx.moveTo(-500,-350); ctx.lineTo(-42,-350); ctx.lineTo(-73,-150); ctx.lineTo(-108,10); ctx.lineTo(-66,190); ctx.lineTo(-500,350); ctx.closePath();
  }
  ctx.fill();
  for(let i=0;i<70;i++) {
    const x=track.waterSide>0 ? 100 + ((i*71)%360) : -470+((i*67)%360);
    const y=-300+((i*113 + Math.floor(time*7)%113)%600);
    ctx.strokeStyle=`rgba(101,210,215,${0.045+(i%5)*0.009})`;
    ctx.lineWidth=0.45; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+8+(i%4)*3,y+((i%3)-1)); ctx.stroke();
  }
  for (let i=0;i<12;i++) {
    ctx.strokeStyle='rgba(88,124,125,.08)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(-410+i*75,-280); ctx.lineTo(-390+i*75,285); ctx.stroke();
  }
}

function drawCircuit(ctx, track) {
  pathTrack(ctx,track); ctx.strokeStyle='#111a1e'; ctx.lineWidth=track.width*2+10; ctx.lineJoin='round'; ctx.lineCap='round'; ctx.stroke();
  pathTrack(ctx,track); ctx.strokeStyle='#a89270'; ctx.lineWidth=track.width*2+3; ctx.stroke();
  pathTrack(ctx,track); ctx.strokeStyle='#29373c'; ctx.lineWidth=track.width*2; ctx.stroke();
  pathTrack(ctx,track); ctx.strokeStyle='rgba(148,190,183,.17)'; ctx.lineWidth=track.width*0.7; ctx.stroke();
  pathTrack(ctx,track); ctx.strokeStyle='rgba(147,207,200,.12)'; ctx.lineWidth=2; ctx.setLineDash([3,8]); ctx.stroke(); ctx.setLineDash([]);
  for(let gate=1;gate<8;gate++) {
    const p=track.samples[track.gates[gate]];ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.tangent);
    ctx.strokeStyle='rgba(183,211,197,.14)';ctx.lineWidth=.65;ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(0,-track.width/2+2);ctx.lineTo(0,track.width/2-2);ctx.stroke();ctx.setLineDash([]);ctx.restore();
  }
  for(let i=0;i<track.samples.length;i+=9) {
    const p=track.samples[i];
    ctx.fillStyle=i%18===0?'#f0b66e':'#e9e2d2';
    for(const side of [-1,1]) { ctx.save(); ctx.translate(p.x+p.nx*side*(track.width/2+2),p.y+p.ny*side*(track.width/2+2)); ctx.rotate(p.tangent); ctx.fillRect(-1.9,-2.4,3.8,4.8); ctx.restore(); }
  }
  const start=track.samples[0];
  ctx.save(); ctx.translate(start.x,start.y); ctx.rotate(start.tangent);
  for(let i=0;i<8;i++) { ctx.fillStyle=i%2?'#10191c':'#ddd9c9'; ctx.fillRect(-3+i*0.8,-track.width/2-2,0.8,track.width+4); }
  ctx.restore();
  for(const index of track.pads) {
    const p=track.samples[index]; ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.tangent);
    ctx.fillStyle='rgba(61,229,231,.25)'; ctx.fillRect(-7,-track.width/2+2,14,track.width-4);
    ctx.strokeStyle='#65f6f0'; ctx.lineWidth=1.6;
    for(let y=-track.width/2+5;y<track.width/2-4;y+=8) { ctx.beginPath(); ctx.moveTo(-3,y-2); ctx.lineTo(0,y+1); ctx.lineTo(3,y-2); ctx.stroke(); }
    ctx.restore();
  }
  for(const puddle of track.puddles) {
    const p=track.samples[puddle.index]; const x=p.x+p.nx*puddle.lateral, y=p.y+p.ny*puddle.lateral;
    ctx.fillStyle='rgba(40,181,195,.28)'; ctx.beginPath(); ctx.ellipse(x,y,puddle.radius,puddle.radius*.48,p.tangent,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='rgba(175,247,237,.28)'; ctx.lineWidth=.7; ctx.beginPath(); ctx.ellipse(x-1,y-1,puddle.radius*.58,puddle.radius*.25,p.tangent,Math.PI,Math.PI*1.85); ctx.stroke();
  }
}

function drawStructures(ctx, track, time) {
  for(const building of track.warehouses) {
    ctx.save(); ctx.translate(building.x,building.y); ctx.rotate(building.angle);
    ctx.fillStyle='#202b2d'; ctx.fillRect(-building.w/2+2,-building.h/2+4,building.w,building.h);
    ctx.fillStyle='#485254'; ctx.fillRect(-building.w/2,-building.h/2,building.w,building.h);
    ctx.fillStyle='#354246'; ctx.fillRect(-building.w/2+4,-building.h/2+4,building.w-8,5);
    ctx.strokeStyle='rgba(202,198,169,.12)'; ctx.lineWidth=1; ctx.strokeRect(-building.w/2,-building.h/2,building.w,building.h);
    for(let x=-building.w/2+9;x<building.w/2-4;x+=13){ctx.fillStyle='#a27949';ctx.fillRect(x,building.h/2-9,6,5);}
    ctx.restore();
  }
  for(const decoration of track.decorations) {
    ctx.save(); ctx.translate(decoration.x,decoration.y);
    if(decoration.kind==='container') {
      ctx.rotate(decoration.angle); ctx.fillStyle='rgba(0,0,0,.3)'; ctx.fillRect(-decoration.w/2+2,-decoration.h/2+3,decoration.w,decoration.h);
      ctx.fillStyle=decoration.color; roundRect(ctx,-decoration.w/2,-decoration.h/2,decoration.w,decoration.h,1.4); ctx.fill();
      ctx.strokeStyle='rgba(11,24,27,.48)'; ctx.lineWidth=.8;
      for(let r=0;r<decoration.ribs;r++){const x=-decoration.w/2+decoration.w*(r+1)/(decoration.ribs+1);ctx.beginPath();ctx.moveTo(x,-decoration.h/2+1);ctx.lineTo(x,decoration.h/2-1);ctx.stroke();}
      ctx.restore(); continue;
    }
    if(decoration.kind==='lamp') {
      const glow=ctx.createRadialGradient(0,0,1,0,0,29); glow.addColorStop(0,'rgba(255,205,139,.18)'); glow.addColorStop(1,'rgba(255,205,139,0)');
      ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,29,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#8e8067';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(0,2);ctx.lineTo(0,-11);ctx.lineTo(3,-13);ctx.stroke();
      ctx.fillStyle='#ffe0a7';ctx.beginPath();ctx.arc(3,-13,1.6,0,Math.PI*2);ctx.fill();
    } else {
      ctx.rotate(decoration.angle); ctx.fillStyle='#263234';ctx.fillRect(-8,-3,16,6);
      ctx.shadowBlur=8;ctx.shadowColor=decoration.color;ctx.fillStyle=decoration.color;ctx.fillRect(-7,-2,14,4);ctx.shadowBlur=0;
      ctx.fillStyle='#10181b';ctx.font='bold 2.4px sans-serif';ctx.textAlign='center';ctx.fillText(decoration.text,0,.8);
    }
    ctx.restore();
  }
  for(const crane of track.cranes) {
    ctx.save();ctx.translate(crane.x,crane.y);ctx.scale(crane.scale,crane.scale);
    ctx.strokeStyle='#374447';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(-18,9);ctx.lineTo(-18,-13);ctx.lineTo(26,-13);ctx.lineTo(26,9);ctx.moveTo(-25,-13);ctx.lineTo(27,-13);ctx.moveTo(-18,-12);ctx.lineTo(0,-24);ctx.lineTo(20,-12);ctx.stroke();
    ctx.strokeStyle='#b27f48';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(6,-13);ctx.lineTo(6,4);ctx.stroke();
    ctx.fillStyle='#242f31';ctx.fillRect(-25,8,56,3);ctx.restore();
  }
  if(track.lighthouse) {
    const {x,y}=track.lighthouse;ctx.save();ctx.translate(x,y);
    ctx.fillStyle='rgba(232,246,207,.1)';ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(165,-75+Math.sin(time*.65)*8);ctx.lineTo(166,-48+Math.sin(time*.65)*8);ctx.closePath();ctx.fill();
    ctx.fillStyle='#d0c8b4';ctx.beginPath();ctx.moveTo(-8,12);ctx.lineTo(-5,-9);ctx.lineTo(5,-9);ctx.lineTo(8,12);ctx.closePath();ctx.fill();
    ctx.fillStyle='#843e36';ctx.fillRect(-6,-5,12,3);ctx.fillStyle='#ffeab5';ctx.fillRect(-3,-14,6,5);ctx.restore();
  }
}

function drawCar(ctx, car, time) {
  ctx.save();ctx.translate(car.x,car.y);ctx.rotate(car.heading);
  const beam=ctx.createRadialGradient(10,0,1,17,0,48);beam.addColorStop(0,'rgba(255,248,210,.14)');beam.addColorStop(1,'rgba(255,248,210,0)');
  ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(3,-2);ctx.lineTo(50,-18);ctx.lineTo(52,18);ctx.lineTo(3,2);ctx.closePath();ctx.fill();
  if(car.boost>0){ctx.shadowColor='#4bf2ed';ctx.shadowBlur=11;}
  ctx.fillStyle='#0b1316';roundRect(ctx,-4,-3.3,9,6.6,1.5);ctx.fill();
  ctx.fillStyle=car.color;roundRect(ctx,-4.7,-2.7,9,5.4,1.4);ctx.fill();ctx.shadowBlur=0;
  ctx.fillStyle='rgba(14,30,34,.86)';ctx.beginPath();ctx.moveTo(-1.6,-1.9);ctx.lineTo(2.3,-1.5);ctx.lineTo(3.1,0);ctx.lineTo(2.3,1.5);ctx.lineTo(-1.6,1.9);ctx.closePath();ctx.fill();
  ctx.fillStyle='#fff4d3';ctx.fillRect(3.8,-1.8,1.1,1);ctx.fillRect(3.8,.8,1.1,1);
  ctx.fillStyle='#f45d59';ctx.fillRect(-4.5,-1.9,.8,1);ctx.fillRect(-4.5,.9,.8,1);
  if(car.index===0){ctx.strokeStyle='#f3f6e8';ctx.lineWidth=.45;ctx.strokeRect(-4.7,-2.7,9,5.4);}
  if(car.splash>0) {
    const alpha=Math.min(.45,car.splash);
    ctx.strokeStyle=`rgba(131,231,236,${alpha})`;ctx.lineWidth=.55;ctx.beginPath();ctx.ellipse(-3,0,5+Math.sin(time*30)*1.5,3.2,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
}

function drawMinimap(ctx, track, cars) {
  const x=28,y=555,w=181,h=122;
  ctx.fillStyle='rgba(6,15,19,.92)';roundRect(ctx,x,y,w,h,11);ctx.fill();
  ctx.strokeStyle='rgba(147,191,184,.22)';ctx.lineWidth=1;ctx.stroke();
  const xs=track.samples.map(p=>p.x),ys=track.samples.map(p=>p.y);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const scale=Math.min((w-26)/(maxX-minX),(h-24)/(maxY-minY));
  const ox=x+w/2-(minX+maxX)*scale/2,oy=y+h/2-(minY+maxY)*scale/2;
  ctx.beginPath();track.samples.forEach((p,i)=>i?ctx.lineTo(ox+p.x*scale,oy+p.y*scale):ctx.moveTo(ox+p.x*scale,oy+p.y*scale));ctx.closePath();
  ctx.strokeStyle='rgba(179,191,174,.45)';ctx.lineWidth=track.width*scale;ctx.stroke();
  ctx.strokeStyle='rgba(79,227,222,.9)';ctx.lineWidth=1.2;ctx.stroke();
  for(const car of cars){ctx.fillStyle=car.index===0?'#fff7dc':car.color;ctx.beginPath();ctx.arc(ox+car.x*scale,oy+car.y*scale,car.index===0?3:2,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='rgba(232,245,239,.58)';ctx.font='9px sans-serif';ctx.textAlign='left';ctx.fillText('CIRCUIT MAP',x+12,y+15);
}

function panel(ctx,x,y,w,h,alpha=.75){ctx.fillStyle=`rgba(7,16,20,${alpha})`;roundRect(ctx,x,y,w,h,13);ctx.fill();ctx.strokeStyle='rgba(148,191,183,.18)';ctx.lineWidth=1;ctx.stroke();}
function text(ctx,value,x,y,size,color,weight='500',align='left',font='sans-serif') {ctx.font=`${weight} ${size}px ${font}`;ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,x,y);}

function drawHud(ctx, game) {
  const player=game.cars[0];
  panel(ctx,28,24,220,82,.78);
  text(ctx,`LAP ${Math.min(3,player.lap+1)}/3`,47,57,19,COLORS.paper,'700');
  text(ctx,formatTime(game.raceTime),47,84,16,'#afc8bf','500','left','monospace');
  if(Number.isFinite(player.bestLap))text(ctx,`BEST ${formatTime(player.bestLap)}`,47,98,9,'#79d3c9','500','left','monospace');
  panel(ctx,1050,24,202,78,.78);
  text(ctx,'POSITION',1070,47,10,'#91aaa4','700');
  text(ctx,`${player.rank}`,1070,81,30,COLORS.paper,'700');text(ctx,'/ 8',1111,80,15,'#a3b7b1','500');
  text(ctx,game.track.name.toUpperCase(),1234,96,9,'#85a39e','600','right');
  drawMinimap(ctx,game.track,game.cars);
  panel(ctx,1047,555,205,122,.78);
  text(ctx,'SPEED',1067,579,10,'#91aaa4','700');
  text(ctx,String(speedKmh(player)).padStart(3,'0'),1066,641,51,COLORS.paper,'700','left','monospace');
  text(ctx,'KM/H',1190,639,11,'#90aaa3','700');
  ctx.fillStyle='#25373a';roundRect(ctx,1067,651,162,4,2);ctx.fill();
  ctx.fillStyle=player.boost>0?'#f6c376':'#62dcd7';roundRect(ctx,1067,651,162*clamp(player.speed/66,0,1),4,2);ctx.fill();
  text(ctx,game.audio.muted?'M  SOUND OFF':'M  SOUND ON',1233,18,9,'#91aaa4','500','right');
  text(ctx,'P / ESC  PAUSE',1233,116,9,'#91aaa4','500','right');
  ctx.fillStyle='rgba(228,240,233,.55)';ctx.font='9px sans-serif';ctx.textAlign='center';ctx.fillText('WASD / ARROWS   DRIVE   •   P PAUSE   •   R RESTART',640,700);
  if(game.flashUntil>game.raceTime){
    const age=game.raceTime-(game.flashAt||0),alpha=Math.min(1,(game.flashUntil-game.raceTime)*2.4);
    ctx.save();ctx.globalAlpha=alpha;
    ctx.fillStyle='rgba(5,14,17,.58)';roundRect(ctx,474,290,332,89,18);ctx.fill();
    text(ctx,game.flash,640,346,35,'#f5efdc','700','center');ctx.restore();
  }
}

function drawOverlay(ctx,title,subtitle,items){
  ctx.fillStyle='rgba(3,9,12,.58)';ctx.fillRect(0,0,WIDTH,HEIGHT);panel(ctx,420,222,440,276,.94);
  text(ctx,title,640,292,31,COLORS.paper,'700','center');text(ctx,subtitle,640,325,14,'#a3beb5','500','center');
  items.forEach((item,index)=>text(ctx,item,640,377+index*28,13,index===0?'#67e4dc':'#d6e1d8','600','center'));
}

function drawButtons(ctx,buttons,active) {
  buttons.forEach((button,index)=>{
    const selected=index===active;ctx.fillStyle=selected?'rgba(91,218,211,.19)':'rgba(8,19,22,.72)';roundRect(ctx,button.x,button.y,button.w,button.h,8);ctx.fill();
    ctx.strokeStyle=selected?'rgba(97,238,228,.65)':'rgba(173,201,188,.2)';ctx.lineWidth=1;ctx.stroke();
    text(ctx,button.label,button.x+17,button.y+26,13,selected?'#dffff7':'#c6d8ce',selected?'700':'600');
    if(button.suffix)text(ctx,button.suffix,button.x+button.w-14,button.y+25,10,'#85d6cf','600','right');
  });
}

function drawTitle(ctx,game,buttons) {
  ctx.fillStyle='rgba(4,11,15,.32)';ctx.fillRect(0,0,WIDTH,HEIGHT);
  panel(ctx,54,74,477,568,.88);
  text(ctx,'NIGHT CIRCUIT  /  01',82,111,10,'#73d8d0','700');
  text(ctx,'MONSOON',78,177,45,'#f0eee1','800','left','sans-serif');
  text(ctx,'HARBOUR GP',78,224,36,'#f0eee1','700','left','sans-serif');
  ctx.fillStyle='#65ddd6';ctx.fillRect(82,246,57,2);
  text(ctx,'A midnight sprint through the salt-lit docks.',82,274,13,'#acc3b8','500');
  drawButtons(ctx,buttons,game.menuIndex);
  text(ctx,'RAIN / REFLECTIONS / RUBBER',82,600,9,'#68867e','700');
  text(ctx,'ENTER TO RACE  •  CLICK TO SELECT',500,690,9,'rgba(225,237,226,.55)','600','right');
  if(game.helpOpen)drawOverlay(ctx,'HOW TO PLAY','Hold throttle through the long harbour sweepers',['W / ↑  throttle     S / ↓  brake & reverse','A / ←  steer left     D / →  steer right','P / ESC  pause     R  restart     M  mute','Stay on the dark tarmac; cyan chevrons boost.']);
}

function drawResults(ctx,game) {
  ctx.fillStyle='rgba(4,11,15,.36)';ctx.fillRect(0,0,WIDTH,HEIGHT);
  panel(ctx,352,78,576,565,.95);
  text(ctx,game.championship?'CHAMPIONSHIP':'RACE CLASSIFICATION',640,119,10,'#76dcd2','700','center');
  text(ctx,game.championship?'HARBOUR TROPHY':'FINISH',640,164,31,COLORS.paper,'700','center');
  text(ctx,game.track.name.toUpperCase(),640,188,10,'#8ca9a1','600','center');
  const finishProjection=(car)=>{
    const completedLaps=car.lapTimes.reduce((total,lapTime)=>total+lapTime,0);
    if(car.finished&&car.lapTimes.length>=3)return completedLaps;
    if(car.finished&&Number.isFinite(car.finishTime))return Math.max(car.finishTime,completedLaps);
    const nearest=game.track.nearest(car,car.nearestIndex);
    const remainingDistance=Math.max(0,(3-car.lap)*game.track.length-nearest.along);
    return game.raceTime+remainingDistance/Math.max(10,car.speed);
  };
  const sorted=[...game.cars].sort((a,b)=>finishProjection(a)-finishProjection(b));
  const winnerTime=finishProjection(sorted[0]);
  sorted.forEach((car,index)=>{
    const y=229+index*41;
    if(car.index===0){ctx.fillStyle='rgba(91,218,211,.12)';roundRect(ctx,386,y-22,508,34,7);ctx.fill();}
    text(ctx,String(index+1).padStart(2,'0'),402,y,12,'#83aaa1','700','left','monospace');
    ctx.fillStyle=car.color;ctx.beginPath();ctx.arc(444,y-4,4,0,Math.PI*2);ctx.fill();
    text(ctx,car.name,460,y,13,COLORS.paper,'700');
    text(ctx,Number.isFinite(car.bestLap)?`BEST ${formatTime(car.bestLap)}`:'BEST --',460,y+12,8,'#819d95','500','left','monospace');
    const time=finishProjection(car);
    const projected=!car.finished;
    const result=index===0?`${projected?'~':''}${formatTime(time)}`:`${projected?'~':''}+${Math.max(0,time-winnerTime).toFixed(3)}`;
    text(ctx,result,870,y,12,index===0?'#baf4e5':'#b1c4ba','600','right','monospace');
  });
  const player=game.cars[0];
  text(ctx,`YOUR BEST LAP  ${formatTime(player.bestLap)}`,640,574,12,'#92dcd0','600','center','monospace');
  text(ctx,game.championship?'ENTER  NEXT ROUND':'ENTER  BACK TO DOCKS',640,614,10,'#a8bdb2','600','center');
  if(game.championship && game.championshipRound>=3) {
    text(ctx,`TROPHY LEADER  ${game.standings[0]?.name ?? 'YOU'}`,640,537,14,'#ffd17d','700','center');
  }
}

function drawChampionship(ctx,game) {
  ctx.fillStyle='rgba(4,11,15,.38)';ctx.fillRect(0,0,WIDTH,HEIGHT);
  panel(ctx,368,86,544,548,.96);
  text(ctx,game.championshipFinal?'THE HARBOUR TROPHY':'CHAMPIONSHIP STANDINGS',640,129,10,'#76dcd2','700','center');
  text(ctx,game.championshipFinal?'SEASON CHAMPION':`ROUND ${game.championshipRound} / 3`,640,174,30,COLORS.paper,'700','center');
  if(game.championshipFinal)text(ctx,game.standings[0]?.name??'YOU',640,210,16,'#ffd17d','700','center');
  else text(ctx,`NEXT  /  ${['Harbour Loop','Crane Yard Run','Lighthouse Bend'][game.championshipRound]??'Finale'}`,640,211,11,'#9bb6ad','600','center');
  const standings=[...game.standings].sort((a,b)=>b.points-a.points);
  standings.forEach((entry,index)=>{
    const y=255+index*39;
    if(entry.name==='YOU'){ctx.fillStyle='rgba(91,218,211,.11)';roundRect(ctx,402,y-22,476,33,7);ctx.fill();}
    text(ctx,String(index+1).padStart(2,'0'),418,y,11,'#80a69d','700','left','monospace');
    text(ctx,entry.name,460,y,13,COLORS.paper,'700');
    text(ctx,`${entry.points} PTS`,850,y,12,'#a9dbcd','700','right','monospace');
  });
  text(ctx,game.championshipFinal?'ENTER  BACK TO DOCKS':'ENTER  NEXT ROUND',640,603,10,'#a8bdb2','600','center');
}

export function createRenderer(canvas) {
  const ctx=canvas.getContext('2d');
  const camera={x:0,y:0};
  return {
    draw(game,dt=0) {
      if(!ctx)return [];
      const player=game.cars[0];
      const targetX=player.x+(player.vx||0)*0.25,targetY=player.y+(player.vy||0)*0.25;
      const blend=1-Math.exp(-dt*2.8);camera.x+=(targetX-camera.x)*blend;camera.y+=(targetY-camera.y)*blend;
      if(game.state==='TITLE' && !game.shot) {camera.x=Math.sin(game.realTime*.08)*10;camera.y=Math.cos(game.realTime*.06)*7;}
      const scale=2.08;
      ctx.clearRect(0,0,WIDTH,HEIGHT);
      ctx.save();ctx.translate(WIDTH/2-camera.x*scale,HEIGHT/2-camera.y*scale);ctx.scale(scale,scale);
      drawGround(ctx,game.track,game.realTime);drawStructures(ctx,game.track,game.realTime);drawCircuit(ctx,game.track);
      for(const car of game.cars)drawCar(ctx,car,game.realTime);
      ctx.restore();
      const rainCount=game.state==='TITLE'?80:140;
      ctx.save();ctx.strokeStyle='rgba(183,229,230,.19)';ctx.lineWidth=.75;
      for(let i=0;i<rainCount;i++){
        const x=(i*137.17+game.realTime*72)%WIDTH,y=(i*79.73+game.realTime*214)%HEIGHT;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3,y+12+(i%5));ctx.stroke();
      }
      const vignette=ctx.createRadialGradient(WIDTH/2,HEIGHT/2,150,WIDTH/2,HEIGHT/2,720);
      vignette.addColorStop(0,'rgba(3,10,13,0)');vignette.addColorStop(1,'rgba(3,10,13,.48)');ctx.fillStyle=vignette;ctx.fillRect(0,0,WIDTH,HEIGHT);ctx.restore();
      const buttons=[];
      if(game.state==='TITLE'){
        const labels=game.championship?['Championship','Quick Race','Track select','How to Play']:['Quick Race','Championship','Track select','How to Play'];
        const baseX=82,baseY=324;
        const trackNames=['HARBOUR LOOP','CRANE YARD RUN','LIGHTHOUSE BEND'];
        labels.forEach((label,index)=>buttons.push({x:baseX,y:baseY+index*57,w:425,h:42,label,suffix:label==='Track select'?`${trackNames[game.selectedTrack]}  ${game.selectedTrack+1}/3`:''}));
        drawTitle(ctx,game,buttons);
      } else if(game.state==='RACE' || game.state==='PAUSED' || game.state==='COUNTDOWN') {
        drawHud(ctx,game);
        if(game.state==='COUNTDOWN'){
          const n=Math.max(1,3-Math.floor(game.countdownElapsed));
          ctx.fillStyle='rgba(4,10,13,.4)';ctx.fillRect(0,0,WIDTH,HEIGHT);
          text(ctx,n>0?String(n):'GO',640,368,74,n===1?'#ffd17d':'#f5f0df','800','center');
          text(ctx,'LIGHTS OUT IN THE HARBOUR',640,418,11,'#a5beb2','700','center');
        }
        if(game.state==='PAUSED')drawOverlay(ctx,'RACE PAUSED','Press P or Escape to continue',['R  RESTART RACE','M  TOGGLE SOUND']);
      } else if(game.state==='RESULTS') drawResults(ctx,game);
      else if(game.state==='CHAMPIONSHIP') drawChampionship(ctx,game);
      return buttons;
    },
  };
}
