export const WIDTH = 1280;
export const HEIGHT = 720;
export const TAU = Math.PI * 2;
export const COLORS = {
  ink: '#081116', asphalt: '#27343a', asphaltLight: '#36464b', water: '#09232c',
  cyan: '#5ce5ea', mint: '#a3f3de', amber: '#ffc274', coral: '#ff705f', paper: '#e8f5ef',
};
export const PHYSICS = {
  topSpeed: 62, acceleration: 43, brake: 78, reverse: 23, steering: 2.2,
  grip: 6.5, puddleGrip: 2, offGrip: 4, offDrag: 0.91,
};
export const DRIVERS = [
  { name: 'YOU', color: '#f7f4e9', skill: 1, aggression: 0.62, line: 0 },
  { name: 'SABLE', color: '#f46a61', skill: 0.95, aggression: 0.72, line: -5 },
  { name: 'MISTRAL', color: '#62d8d0', skill: 0.94, aggression: 0.54, line: 5 },
  { name: 'KOBALT', color: '#568bea', skill: 0.97, aggression: 0.76, line: -2 },
  { name: 'VESPER', color: '#d789de', skill: 0.92, aggression: 0.6, line: 3 },
  { name: 'ONYX', color: '#b9c6bf', skill: 0.96, aggression: 0.67, line: 7 },
  { name: 'MARLIN', color: '#f2a454', skill: 0.91, aggression: 0.58, line: -7 },
  { name: 'JUNIPER', color: '#91c75e', skill: 0.93, aggression: 0.64, line: 2 },
];
