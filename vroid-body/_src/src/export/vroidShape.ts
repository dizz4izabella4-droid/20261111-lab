import { Vector3 } from 'three';
import { BONE_NAMES, type BoneName } from '../model/body';
import { FIXED_CHEST_SECTIONS, createFixedChestWarp, normalizeFixedChest, type FixedChestSettings } from '../model/fixedChest';
import { createFixedShapeWarp, FIXED_SHAPE_GROUPS, fixedShapeBoneKind, fixedShapeParams } from '../model/fixedShape';
import { clamp, lerp, smoothstep } from '../model/interp';
import type { BodyParams, Group, ParamDef } from '../model/params';
import type { V3 } from '../model/parts';
import { tissueNormals } from '../model/tissueDeform';

const base: BodyParams = {...fixedShapeParams(), armAngle: 90};
const ratios = new Set(['neckBaseWidth', 'chestDepth', 'underbustCirc', 'waistCirc', 'hipCirc', 'upperArmCirc', 'elbowCirc',
 'forearmCirc', 'wristCirc', 'thighCirc', 'kneeCirc', 'calfCirc', 'ankleCirc', 'footLength', 'footWidth']);
const rawMillimeters = new Set(['pelvisRootLift', 'pelvisBack', 'lumbarForward', 'chestJointLift', 'chestBack', 'neckBack',
 'hipJointForward', 'kneeInset', 'kneeForward', 'ankleForward', 'thighFront', 'calfBack']);

function uiDefinition(def: ParamDef): ParamDef {
 const center = base[def.key];
 if (ratios.has(def.key)) {
  return {...def, unit: 'index', label: def.label + '（％）', min: Math.max(65, Math.round(100 * def.min / center)),
   max: Math.min(145, Math.round(100 * def.max / center)), def: 100, note: '元の寸法を100'};
 }
 if (def.unit === 'index' || def.unit === 'deg') return {...def, def: center};
 const scale = rawMillimeters.has(def.key) ? .001 : 1;
 return {...def, def: 0, min: (def.min - center) * scale, max: (def.max - center) * scale, note: '元の形からの変化量'};
}

export const vroidShapeGroups: Group[] = FIXED_SHAPE_GROUPS.map(group => ({
 ...group,
 sections: group.sections.map(section => ({...section, params: section.params.map(uiDefinition)})),
}));
export const vroidShapeDefaults: BodyParams = Object.fromEntries(vroidShapeGroups.flatMap(group =>
 group.sections.flatMap(section => section.params.map(def => [def.key, def.def]))));

export const vroidChestGroups = [{key: 'fixedChest', label: '胸の細部', sections: FIXED_CHEST_SECTIONS}];

function detailedValues(input: BodyParams = {}) {
 const values = {...base};
 for (const group of vroidShapeGroups) for (const section of group.sections) for (const def of section.params) {
  const key = def.key;
  const value = Number.isFinite(input[key]) ? clamp(input[key], def.min, def.max) : def.def;
  if (value === def.def) continue;
  values[key] = ratios.has(key) ? base[key] * value / 100
   : def.unit === 'index' || def.unit === 'deg' ? value
   : base[key] + value * (rawMillimeters.has(key) ? 1000 : 1);
 }
 return values;
}

export function normalizeVroidDetail(detail: BodyParams | undefined, chest: FixedChestSettings | undefined) {
 const values = detailedValues(detail);
 const chestValues = normalizeFixedChest(chest);
 const bodyActive = Object.keys(base).some(key => base[key] !== values[key]);
 const chestWarp = createFixedChestWarp(chestValues);
 return {values, chestValues, bodyActive, chestWarp, active: bodyActive || chestWarp.chestActive || chestWarp.reliefActive};
}
export type DetailedValues = ReturnType<typeof normalizeVroidDetail>;

export function createDetailedVroidWarp(bone: (name: BoneName) => Vector3 | undefined, settings: DetailedValues) {
 const origin = bone('hips')!;
 const local = (p: Vector3): V3 => [p.x - origin.x, p.y, p.z - origin.z];
 const center = (name: BoneName) => local(bone(name)!);
 const thigh = center('thigh_l'), oppositeThigh = center('thigh_r');
 const hip = (thigh[1] + oppositeThigh[1]) * .5;
 const knee = center('shin_l')[1], ankle = center('foot_l')[1];
 const neck = center('neck'), head = center('head'), chest = center('chest');
 const shoulder = Math.min(center('upperarm_l')[1], center('upperarm_r')[1]);
 const shoulderWidth = Math.abs(center('upperarm_l')[0] - center('upperarm_r')[0]);
 const levels = [0, ankle, knee, thigh[1], neck[1], head[1]];
 if (levels.some((level, i) => i && level <= levels[i - 1])) throw Error('細部調整には、足首・ひざ・股関節・首の高さを判別できる直立モデルが必要です。');
 const waist = lerp(hip, chest[1], .57);
 const underbust = lerp(chest[1], shoulder, .20);
 const rig = {
  bones: BONE_NAMES.map(name => ({name, parent: -1, head: bone(name) ? center(name) : [0, 0, 0] as V3})),
  height: head[1], crotchY: hip - shoulderWidth * .18,
  keyY: {hip, waist, underbust, shoulderJoint: shoulder, neckBase: neck[1]},
 };
 const body = settings.bodyActive ? createFixedShapeWarp(rig, settings.values, base, true) : undefined;
 const headDisplacement = new Vector3(...(body?.joint('head', head) ?? head)).sub(new Vector3(...head));
 const profileY = lerp(underbust, shoulder, .18);
 const shapeScale = clamp(shoulderWidth / .315, .55, 1.75);
 const chestRelief = settings.chestWarp.chestActive || settings.chestWarp.reliefActive;

 function refines(p: Vector3) {
  const [x,y,z]=local(p);
  const u=Math.abs(x)/shapeScale-settings.chestWarp.centerX;
  const v=(y-profileY)/shapeScale+1.2652-settings.chestWarp.centerY;
  return z>chest[2] && Math.hypot(u,v)<.065;
 }

 function point(p: Vector3, arm: number, leg: number, keepHead: boolean, skin: boolean) {
  if (keepHead) return p.add(headDisplacement);
  const [x, y, z] = local(p);
  const move = body?.point(x, y, z, arm, leg) ?? [x, y, z];
  if (chestRelief && y < shoulder + .03 && y > profileY - .2 * shapeScale && (arm + leg) < 1) {
   const u = x / shapeScale, v = (y - profileY) / shapeScale + 1.2652, w = (z - chest[2]) / shapeScale + .07;
   const shaped = settings.chestWarp.deform(u, v, w, skin);
   const factor = 1 - arm - leg;
   move[0] += (shaped[0] - u) * factor;
   move[1] += (shaped[1] - v) * factor;
   move[2] += (shaped[2] - w) * factor;
  }
  const headBlend = smoothstep(neck[1], head[1], y) * (1 - arm - leg);
  p.set(
   lerp(move[0] + origin.x, p.x + headDisplacement.x, headBlend),
   lerp(move[1], p.y + headDisplacement.y, headBlend),
   lerp(move[2] + origin.z, p.z + headDisplacement.z, headBlend),
  );
  return p;
 }

 function joint(p: Vector3, name: string) {
  if (!body) return p;
  if (name === 'head' || name === 'eye_l' || name === 'eye_r') return p.add(headDisplacement);
  const mapped = body.joint(name as BoneName, local(p));
  return p.set(mapped[0] + origin.x, mapped[1], mapped[2] + origin.z);
 }

 return {point, joint, refines};
}

export function jointRegion(name: string | undefined) {
 return name ? fixedShapeBoneKind(name) : 'torso';
}

export function vroidSeamSettings(values: BodyParams) {
 const width = lerp(.38, 1, values.seamWidth / 100);
 const baseWidth = lerp(.38, 1, base.seamWidth / 100);
 const blend = values.jointBlend - base.jointBlend;
 return {
  smooth: values.seamCorrection,
  width,
  exponent: Math.exp(-.012 * blend * width / baseWidth - .28 * (width - baseWidth)),
  active: values.seamCorrection !== 0 || blend !== 0 || width !== baseWidth,
 };
}

export function adjustVroidSeam(positions: Float32Array, weights: Float32Array, joints: Float32Array, fingers: boolean[],
 settings: ReturnType<typeof vroidSeamSettings>, faces?: Uint32Array) {
 const unsmoothed = settings.smooth && faces?.length ? positions.slice() : undefined;
 const outputWeights = settings.exponent === 1 ? undefined : weights.slice();
 const neighbors = new Map<number, Set<number>>();
 if (unsmoothed && faces) {
  const connect = (a: number, b: number) => {
   const links = neighbors.get(a) ?? new Set<number>();
   links.add(b);
   neighbors.set(a, links);
  };
  for (let i = 0; i + 2 < faces.length; i += 3) for (let edge = 0; edge < 3; edge++) {
   const a = faces[i + edge], b = faces[i + (edge + 1) % 3];
   connect(a, b);
   connect(b, a);
  }
 }
 for (let i = 0; i < weights.length; i += 4) {
  const w = weights.subarray(i, i + 4);
  const mixed = 1 - Math.max(...w);
  if (mixed < .004 || w.some((weight, k) => weight > .02 && fingers[joints[i + k]])) continue;
  if (outputWeights) {
   const adjusted = [...w].map(weight => weight ** settings.exponent);
   const sum = adjusted.reduce((total, weight) => total + weight, 0);
   if (sum) outputWeights.set(adjusted.map(weight => weight / sum), i);
  }
  const vertex = i / 4;
  const links = neighbors.get(vertex);
  if (!unsmoothed || !links?.size) continue;
  const amount = settings.smooth * .0018 * smoothstep(.003, .2, mixed * settings.width);
  for (let axis = 0; axis < 3; axis++) {
   let total = 0;
   for (const neighbor of links) total += unsmoothed[neighbor * 3 + axis];
   const at = vertex * 3 + axis;
   positions[at] += amount * (total / links.size - unsmoothed[at]);
  }
 }
 const normals = unsmoothed && faces ? tissueNormals(positions, faces) : undefined;
 if (normals && unsmoothed && faces) {
  const before = tissueNormals(unsmoothed, faces);
  for (let i = 0; i < normals.length; i++) normals[i] -= before[i];
 }
 return {weights:outputWeights, unsmoothed, normals};
}
