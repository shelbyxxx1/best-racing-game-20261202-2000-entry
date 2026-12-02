import { WIDTH, HEIGHT } from './config.js';
import { createTrack } from './track.js';
import { createCars, stepCars } from './car.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';

const canvas=document.getElementById('game');
const renderer=createRenderer(canvas);
const audio=createAudio();
const query=new URLSearchParams(window.location.search);
const shot=query.get('shot');
const seedValue=Number.parseInt(query.get('seed')??'7',10);
const seed=Number.isFinite(seedValue)?seedValue:7;
const game={
  state:'TITLE',trackIndex:0,selectedTrack:0,track:null,cars:[],raceTime:0,realTime:0,
  countdownElapsed:0,countdownBeat:-1,menuIndex:0,helpOpen:false,championship:false,
  championshipRound:0,championshipFinal:false,standings:[],shot:Boolean(shot),shotName:shot,
  flash:'',flashAt:0,flashUntil:0,wrongWay:0,lastProgress:0,buttons:[],lastTime:0,
  muteState:false,resultsHandled:false,
};
const keys=new Set();

function prepareTrack(index) {
  game.trackIndex=index%3;
  game.track=createTrack(game.trackIndex,seed);
  game.cars=createCars(game.track);
  game.raceTime=0;game.countdownElapsed=0;game.countdownBeat=-1;
  game.resultsHandled=false;game.wrongWay=0;game.lastProgress=0;
  game.flash='';game.flashUntil=0;
}

function startRace(championship=false,index=game.selectedTrack) {
  audio.resume();
  game.championship=championship;
  if(championship && game.championshipRound===0 && game.standings.length===0) {
    game.standings=[{name:'YOU',points:0},...['SABLE','MISTRAL','KOBALT','VESPER','ONYX','MARLIN','JUNIPER'].map(name=>({name,points:0}))];
  }
  game.selectedTrack=index;
  prepareTrack(index);
  game.state='COUNTDOWN';
}

function updateStandings() {
  const points=[10,8,6,5,4,3,2,1];
  [...game.cars].sort((a,b)=>a.rank-b.rank).forEach((car,rank)=>{
    const row=game.standings.find((entry)=>entry.name===car.name);
    if(row)row.points+=points[rank]??0;
  });
  game.standings.sort((a,b)=>b.points-a.points);
}

function completeRace() {
  if(game.resultsHandled)return;
  game.resultsHandled=true;
  if(game.championship){updateStandings();game.championshipRound++;game.championshipFinal=game.championshipRound>=3;game.state='CHAMPIONSHIP';}
  else game.state='RESULTS';
}

function beginChampionshipRound() {
  if(game.championshipFinal){game.state='TITLE';game.championship=false;game.championshipFinal=false;game.championshipRound=0;game.standings=[];return;}
  startRace(true,game.championshipRound);
}

function moveToTitle() {
  game.state='TITLE';game.championship=false;game.helpOpen=false;game.selectedTrack=game.trackIndex;
  prepareTrack(game.selectedTrack);
}

prepareTrack(0);

function playerControls() {
  const up=keys.has('ArrowUp')||keys.has('w')||keys.has('W');
  const down=keys.has('ArrowDown')||keys.has('s')||keys.has('S');
  const left=keys.has('ArrowLeft')||keys.has('a')||keys.has('A');
  const right=keys.has('ArrowRight')||keys.has('d')||keys.has('D');
  return {steer:(right?1:0)-(left?1:0),throttle:up?(down?0.2:1):down?-1:0};
}

function simulationStep(dt) {
  game.realTime+=dt;
  if(game.state==='COUNTDOWN') {
    game.countdownElapsed+=dt;
    const beat=Math.floor(game.countdownElapsed);
    if(beat!==game.countdownBeat && beat<3){game.countdownBeat=beat;audio.countdown(3-beat);}
    if(game.countdownElapsed>=3){game.state='RACE';game.flash='GO!';game.flashAt=0;game.flashUntil=1.1;audio.countdown(0);}
    return;
  }
  if(game.state!=='RACE')return;
  game.raceTime+=dt;
  const oldProgress=game.cars[0].progress;
  const scripted=game.shot?{steer:0,throttle:1}:playerControls();
  if(game.shot) {
    const car=game.cars[0],near=game.track.nearest(car,car.nearestIndex);
    const target=game.track.pointAt(near.along+20+car.speed*.58,0);
    const desired=Math.atan2(target.y-car.y,target.x-car.x);
    const delta=Math.atan2(Math.sin(desired-car.heading),Math.cos(desired-car.heading));
    scripted.steer=Math.max(-1,Math.min(1,delta*1.7));
    scripted.throttle=car.speed<27?1:-1;
  }
  const player=game.cars[0],hadBoost=player.boost>0,hadSplash=player.splash>0;
  stepCars(game.cars,game.track,dt,scripted,game.raceTime,game.cars[0].progress);
  if(!hadBoost&&player.boost>0)audio.boost();
  if(!hadSplash&&player.splash>0)audio.splash();
  const lateralSpeed=Math.abs(-player.vx*Math.sin(player.heading)+player.vy*Math.cos(player.heading));
  audio.skid(Math.min(1,lateralSpeed/18));
  if(player.progress<oldProgress-0.03)game.wrongWay+=dt;else game.wrongWay=Math.max(0,game.wrongWay-dt*1.6);
  if(game.wrongWay>1.25){game.flash='WRONG WAY';game.flashAt=game.raceTime;game.flashUntil=game.raceTime+.8;}
  else if(player.lap===2 && game.lastProgress<2) {game.flash='FINAL LAP';game.flashAt=game.raceTime;game.flashUntil=game.raceTime+2.2;}
  if(player.finished){game.flash='FINISH';game.flashAt=game.raceTime;game.flashUntil=game.raceTime+2;completeRace();}
  if(game.cars.some((car)=>car.splash>0))audio.update(player,true);else audio.update(player,false);
  game.lastProgress=player.lap;
}

function resetRace() {
  if(game.state==='TITLE')return;
  prepareTrack(game.trackIndex);game.state='COUNTDOWN';game.championship=false;
}

function activateMenu(index=game.menuIndex) {
  if(game.helpOpen){game.helpOpen=false;return;}
  if(index===0)startRace(false,game.selectedTrack);
  if(index===1){game.championship=true;game.championshipRound=0;game.championshipFinal=false;game.standings=[];beginChampionshipRound();}
  if(index===2)game.selectedTrack=(game.selectedTrack+1)%3;
  if(index===3)game.helpOpen=true;
}

function handleKeyDown(event) {
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(event.key))event.preventDefault();
  if((event.key==='m'||event.key==='M')){game.muteState=audio.toggleMute();return;}
  if(event.key==='r'||event.key==='R'){resetRace();return;}
  if(event.key==='p'||event.key==='P'||event.key==='Escape'){
    if(game.state==='RACE')game.state='PAUSED';else if(game.state==='PAUSED')game.state='RACE';
    else if(game.helpOpen)game.helpOpen=false;
    return;
  }
  keys.add(event.key);
  if(event.repeat)return;
  if(game.state==='TITLE'){
    if(game.helpOpen){if(event.key==='Enter'||event.key==='Escape')game.helpOpen=false;return;}
    if(event.key==='ArrowDown')game.menuIndex=(game.menuIndex+1)%4;
    else if(event.key==='ArrowUp')game.menuIndex=(game.menuIndex+3)%4;
    else if(event.key==='ArrowLeft'&&game.menuIndex===2)game.selectedTrack=(game.selectedTrack+2)%3;
    else if(event.key==='ArrowRight'&&game.menuIndex===2)game.selectedTrack=(game.selectedTrack+1)%3;
    else if(event.key==='Enter'||event.key===' ')activateMenu();
  } else if((game.state==='RESULTS'||game.state==='CHAMPIONSHIP')&&(event.key==='Enter'||event.key===' ')) {
    if(game.state==='CHAMPIONSHIP')beginChampionshipRound();else moveToTitle();
  }
}

function pointerPosition(event) {
  const bounds=canvas.getBoundingClientRect();
  return {x:(event.clientX-bounds.left)*WIDTH/bounds.width,y:(event.clientY-bounds.top)*HEIGHT/bounds.height};
}

canvas.addEventListener('pointerdown',(event)=>{
  const point=pointerPosition(event);audio.resume();
  if(game.state==='TITLE'){
    const button=game.buttons.findIndex((item)=>point.x>=item.x&&point.x<=item.x+item.w&&point.y>=item.y&&point.y<=item.y+item.h);
    if(button>=0){game.menuIndex=button;activateMenu(button);}
  } else if(game.state==='RACE'||game.state==='PAUSED') {
    if(point.x>1200&&point.y<24)game.muteState=audio.toggleMute();
    else if(point.x>1050&&point.y<132)game.state=game.state==='RACE'?'PAUSED':'RACE';
  } else if(game.state==='RESULTS'||game.state==='CHAMPIONSHIP') {
    if(game.state==='CHAMPIONSHIP')beginChampionshipRound();else moveToTitle();
  }
});
window.addEventListener('keydown',handleKeyDown);
window.addEventListener('keyup',(event)=>keys.delete(event.key));
window.addEventListener('blur',()=>keys.clear());

function prerollShot() {
  if(!shot)return;
  if(shot==='title'){
    game.state='TITLE';game.realTime=0;
  } else if(shot==='race'||shot==='finish'){
    game.state='RACE';game.shot=true;game.raceTime=0;game.realTime=0;
    const target=shot==='race'?55:220;
    const cap=Math.ceil(target*60);
    for(let frame=0;frame<cap;frame++){
      simulationStep(1/60);
      if(shot==='finish'&&game.state==='RESULTS'){game.realTime+=3;break;}
      if(shot==='race'&&game.raceTime>=55)break;
    }
    if(shot==='finish'&&game.state!=='RESULTS'){
      game.cars[0].finished=true;game.cars[0].finishTime=game.raceTime;game.cars[0].lap=3;game.cars[0].rank=1;
      game.state='RESULTS';game.realTime+=3;
    }
  }
}

let shotAccumulator=0;
let lastShotDraw=0;
function frame(timestamp) {
  const elapsed=game.lastTime?Math.max(0,Math.min(.25,(timestamp-game.lastTime)/1000)):1/60;
  game.lastTime=timestamp;
  if(game.shot) {
    shotAccumulator+=elapsed;
    while(shotAccumulator>=1/60) {
      if(game.state==='RACE'||game.state==='COUNTDOWN')simulationStep(1/60);
      else game.realTime+=1/60;
      shotAccumulator-=1/60;
    }
    if(timestamp-lastShotDraw>=250) {game.buttons=renderer.draw(game,elapsed);lastShotDraw=timestamp;}
    window.setTimeout(()=>frame(performance.now()),250);
    return;
  }
  const dt=Math.min(.04,elapsed||1/60);
  if(game.state==='RACE'||game.state==='COUNTDOWN')simulationStep(dt);
  else game.realTime+=dt;
  game.buttons=renderer.draw(game,dt);
  window.requestAnimationFrame(frame);
}

prerollShot();
game.buttons=renderer.draw(game,1/60);
if(shot)window.__shotReady=true;
if(game.shot)window.setTimeout(()=>frame(performance.now()),250);
else window.requestAnimationFrame(frame);
