import { DRIVERS, PHYSICS } from './config.js';
import { startGrid } from './track.js';

const wrap = (n, size) => (n % size + size) % size;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const angleDiff = (target, current) => Math.atan2(Math.sin(target-current), Math.cos(target-current));

export function createCars(track) {
  return DRIVERS.map((driver, index) => {
    const slot = startGrid(track, index);
    const nearest = track.nearest(slot);
    return {
      ...driver, index, x: slot.x, y: slot.y, heading: slot.tangent, vx: 0, vy: 0,
      speed: 0, nearestIndex: nearest.index, lastIndex: nearest.index, lateral: nearest.lateral,
      lap: 0, nextGate: 1, finished: false, finishTime: null, lapStart: 0, lapTimes: [],
      bestLap: Infinity, boost: 0, boostCooldown: 0, puddleTimer: 0, splash: 0,
      progress: 0, rank: index + 1, offTrack: false, steer: 0, throttle: 0,
    };
  });
}

function inPuddle(track, car) {
  for (const puddle of track.puddles) {
    const sample = track.samples[puddle.index];
    const px = sample.x + sample.nx * puddle.lateral;
    const py = sample.y + sample.ny * puddle.lateral;
    if ((car.x-px)**2 + (car.y-py)**2 < (puddle.radius + 3) ** 2) return true;
  }
  return false;
}

function onBoost(track, car) {
  return track.pads.some((index) => {
    const sample = track.samples[index];
    return (car.x-sample.x)**2 + (car.y-sample.y)**2 < 8 ** 2;
  });
}

export function aiControls(car, cars, track, playerProgress) {
  const nearest = track.nearest(car, car.nearestIndex);
  const speed = Math.hypot(car.vx, car.vy);
  let line = car.line;
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x-car.x, dy = other.y-car.y;
    const ahead = dx*Math.cos(car.heading)+dy*Math.sin(car.heading);
    const lateral = -dx*Math.sin(car.heading)+dy*Math.cos(car.heading);
    if (ahead > 0 && ahead < 20 && Math.abs(lateral) < 8) line += lateral > 0 ? -7 : 7;
  }
  line = clamp(line, -track.width*0.32, track.width*0.32);
  const lookahead = 18 + speed * 0.62;
  const target = track.pointAt(nearest.along + lookahead, line);
  const desired = Math.atan2(target.y-car.y, target.x-car.x);
  const steering = clamp(angleDiff(desired, car.heading) * 1.75, -1, 1);
  const bend = Math.abs(track.samples[(nearest.index + 28) % track.samples.length].curvature);
  let targetSpeed = PHYSICS.topSpeed * car.skill * clamp(1.08 - bend * 18, 0.48, 1);
  targetSpeed *= 1 + (car.aggression - 0.6) * 0.06;
  const rubberBand = clamp((playerProgress-car.progress) / track.length * 0.025, -0.04, 0.04);
  targetSpeed *= 1 + rubberBand;
  const throttle = speed < targetSpeed - 2 ? 1 : speed > targetSpeed + 5 ? -0.2 : 0.24;
  return { steer: steering, throttle };
}

function passGates(car, track, previousIndex, currentIndex, raceTime) {
  const n = track.samples.length;
  const travelled = wrap(currentIndex - previousIndex, n);
  if (travelled > n * 0.3) return;
  let cursor = previousIndex;
  let remaining = travelled;
  let checks = 0;
  while (checks++ < 2) {
    const target = track.gates[car.nextGate] % n;
    const distanceToGate = wrap(target - cursor, n);
    if (distanceToGate > remaining + 1) break;
    if (car.nextGate === 0) {
      car.lap++;
      const lapTime = raceTime - car.lapStart;
      if (car.lap > 0) { car.lapTimes.push(lapTime); car.bestLap = Math.min(car.bestLap, lapTime); }
      car.lapStart = raceTime;
      if (car.lap >= 3) { car.finished = true; car.finishTime = raceTime; }
    }
    car.nextGate = (car.nextGate + 1) % 8;
    remaining -= Math.max(0, distanceToGate);
    cursor = target;
  }
}

export function stepCars(cars, track, dt, controls, raceTime, playerProgress = 0) {
  const player = cars[0];
  for (const car of cars) {
    if (car.finished) continue;
    const oldIndex = car.nearestIndex;
    const nearest = track.nearest(car, oldIndex);
    const command = car.index === 0 ? controls : aiControls(car, cars, track, playerProgress);
    car.steer = command.steer;
    car.throttle = command.throttle;
    const forwardX = Math.cos(car.heading), forwardY = Math.sin(car.heading);
    const forwardSpeed = car.vx*forwardX + car.vy*forwardY;
    const turnScale = clamp(Math.abs(forwardSpeed) / 15, 0.2, 1.4);
    car.heading += car.steer * PHYSICS.steering * turnScale * dt * Math.sign(forwardSpeed || 1);
    const boostAcceleration = car.boost > 0 ? 1.35 : 1;
    const accel = car.throttle >= 0 ? PHYSICS.acceleration * car.throttle * boostAcceleration : PHYSICS.brake * car.throttle;
    car.vx += Math.cos(car.heading) * accel * dt;
    car.vy += Math.sin(car.heading) * accel * dt;
    if (car.throttle < -0.7 && forwardSpeed < 0) {
      car.vx += Math.cos(car.heading) * PHYSICS.reverse * dt;
      car.vy += Math.sin(car.heading) * PHYSICS.reverse * dt;
    }
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    const after = track.nearest(car, nearest.index);
    car.nearestIndex = after.index;
    car.lateral = after.lateral;
    car.offTrack = after.distance > track.width / 2;
    const puddle = inPuddle(track, car);
    car.puddleTimer = Math.max(0, car.puddleTimer - dt);
    if (puddle && car.puddleTimer <= 0) { car.splash = 0.45; car.puddleTimer = 0.6; }
    car.splash = Math.max(0, car.splash - dt);
    const grip = puddle ? PHYSICS.puddleGrip : car.offTrack ? PHYSICS.offGrip : PHYSICS.grip;
    const forward = car.vx*Math.cos(car.heading)+car.vy*Math.sin(car.heading);
    const lateral = -car.vx*Math.sin(car.heading)+car.vy*Math.cos(car.heading);
    const damp = Math.exp(-grip * dt);
    const lateralAfter = lateral * damp;
    const drag = Math.pow(car.offTrack ? PHYSICS.offDrag : 0.995, dt);
    car.vx = (Math.cos(car.heading)*forward - Math.sin(car.heading)*lateralAfter) * drag;
    car.vy = (Math.sin(car.heading)*forward + Math.cos(car.heading)*lateralAfter) * drag;
    car.boostCooldown = Math.max(0, car.boostCooldown - dt);
    car.boost = Math.max(0, car.boost - dt);
    if (onBoost(track, car) && car.boostCooldown <= 0) { car.boost = 1.1; car.boostCooldown = 3.2; }
    const maxSpeed = PHYSICS.topSpeed * car.skill * (car.boost > 0 ? 1.28 : 1);
    const speed = Math.hypot(car.vx, car.vy);
    if (speed > maxSpeed) { car.vx *= maxSpeed/speed; car.vy *= maxSpeed/speed; }
    car.speed = Math.hypot(car.vx, car.vy);
    passGates(car, track, oldIndex, after.index, raceTime);
    car.progress = track.progress(after, car.lap);
  }
  for (let i = 0; i < cars.length; i++) for (let j = i+1; j < cars.length; j++) {
    const a = cars[i], b = cars[j];
    const dx=b.x-a.x, dy=b.y-a.y, distance=Math.hypot(dx,dy);
    if (distance < 8 && distance > 0.001) {
      const nx=dx/distance, ny=dy/distance, push=(8-distance)*0.52;
      a.x-=nx*push; a.y-=ny*push; b.x+=nx*push; b.y+=ny*push;
      const av=a.vx*nx+a.vy*ny, bv=b.vx*nx+b.vy*ny;
      const exchange=(bv-av)*0.42;
      a.vx+=nx*exchange; a.vy+=ny*exchange; b.vx-=nx*exchange; b.vy-=ny*exchange;
    }
  }
  for (const car of cars) {
    const maxSpeed=PHYSICS.topSpeed*car.skill*(car.boost>0?1.28:1);
    const speed=Math.hypot(car.vx,car.vy);
    if(speed>maxSpeed){car.vx*=maxSpeed/speed;car.vy*=maxSpeed/speed;car.speed=maxSpeed;}
  }
  const ranked = [...cars].sort((a,b) => b.progress-a.progress);
  ranked.forEach((car, position) => { car.rank=position+1; });
  player.progress = track.progress(track.nearest(player, player.nearestIndex), player.lap);
}

export function speedKmh(car) { return Math.round(car.speed * 3.4); }
