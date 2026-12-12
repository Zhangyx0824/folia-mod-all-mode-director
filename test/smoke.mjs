// Smoke test for AI 歌词动画导演 Plus: runs client.mjs against a mock Folium whose
// host offers builtin modes *and* two modes installed mods contribute, then
// checks that
//   1. the live mode list is read with `kind` and the host's tuning schema;
//   2. a mod mode can be chosen and applied, without parameters (the host keeps
//      another mod's knobs to itself);
//   3. an undescribed mod mode is described once, cached, and never asked again;
//   4. a builtin mode this mod has no hand-written spec for still gets
//      parameters — taken from the host's schema;
//   5. a mode that appears later (a mod published after this one) is picked up
//      from the live list, described once, and applied;
//   6. with "describe mod modes" off, a new mode is left undescribed but is
//      still choosable;
//   7. the panel lists the mod modes and says whether each one is described.
//
//   node test/smoke.mjs
//
// Needs jsdom; the workspace copy is resolved through createRequire.

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire('/Users/pomepii/.workbuddy/binaries/node/workspace/node_modules/');
const { JSDOM } = require('jsdom');

const here = path.dirname(fileURLToPath(import.meta.url));
const clientPath = path.resolve(here, '../lyric-ai-director-plus/client.mjs');

const dom = new JSDOM('<!doctype html><html><body><div id="panel"></div></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --------------------------------------------------------------------- mock host

// Modes installed *after* the director started: a mod published later, or a newer
// Folia adding a builtin. The tests below add to this to check that a live list
// is enough, with nothing to update in this mod.
const extraModes = [];

const hostModes = () => [
  ...extraModes,
  {
    id: 'classic', label: '流光', kind: 'builtin', beatEffects: [],
    tuning: {
      breathingFloatMultiplier: { type: 'number', min: 0, max: 2, defaultValue: 1 },
      enableWordRotation: { type: 'boolean', defaultValue: true },
    },
  },
  {
    id: 'tempera', label: '凝彩', kind: 'builtin', beatEffects: [{ id: 'tempera.inkFlash', mode: 'tempera', label: '墨染奥行' }],
    tuning: {
      cameraIntensity: { type: 'number', min: 0, max: 2, defaultValue: 1 },
      colorMode: { type: 'choice', options: ['duo', 'mono', 'gradient'], defaultValue: 'duo' },
    },
  },
  // A builtin mode this mod's own table does not cover: only the host schema describes it.
  {
    id: 'machi', label: '町景', kind: 'builtin', beatEffects: [],
    tuning: {
      cameraSpeed: { type: 'number', min: 0.55, max: 1.85, defaultValue: 1 },
      motionAmount: { type: 'number', min: 0.4, max: 1.6, defaultValue: 1 },
    },
  },
  // From installed mods: no tuning keys and no beat effects (another mod's knobs are its own).
  { id: 'mod:huajian:stage', label: '花笺', kind: 'mod', tuning: {}, beatEffects: [] },
  { id: 'mod:unknown-mod:sparkle', label: '闪烁', kind: 'mod', tuning: {}, beatEffects: [] },
];

const makeHost = () => {
  const data = new Map();
  const calls = { setMode: [], setTuning: [], setBeatEffects: [], fetch: [], toast: [] };
  const state = { mode: 'classic', tunings: {}, effects: [] };
  const events = new Map();
  const commands = new Map();
  const picks = { mode: 'mod:unknown-mod:sparkle', params: {} };
  let panel = null;
  let section = null;

  const lyrics = [
    { startTime: 0, endTime: 4, fullText: '第一句歌词在这里' },
    { startTime: 4.5, endTime: 9, fullText: '第二句歌词在这里' },
  ];
  const song = { id: '424242', title: '测试曲', artist: '测试歌手', album: '测试专辑', source: 'qq', ref: 'song-a' };

  const answer = (system, user = '') => {
    if (system.includes('画像')) {
      // Echo every id the request asked about, the way a model would.
      const asked = [...user.matchAll(/^- (\S+?)｜/gm)].map((match) => match[1]);
      return {
        // A phantom id the model made up: it must not reach the cache.
        modes: [...(asked.length > 0 ? asked : ['mod:unknown-mod:sparkle']), 'mod:ghost:phantom'].map((id) => ({
          id,
          host: '满屏细碎光点随拍闪烁，歌词像被点亮',
          axes: { motion: 0.7, density: 0.6, warmth: 0.6, space: 0.4, story: 0.3 },
          energy: [0.4, 0.95],
          fit: ['流行', '电子'],
          avoid: [],
          keywords: ['光', '闪'],
        })),
      };
    }
    if (system.includes('音乐分析师')) {
      return {
        summary: '一个人在深夜的窗前想起过去', mood: ['孤独'], tags: ['抒情', '夜晚'], arc: '低开后收',
        contrast: '', imagery: ['窗', '灯'], energy: { overall: 0.35, verse: 0.3, chorus: 0.4 },
        visual: { motion: 0.5, density: 0.5, warmth: 0.6, space: 0.4, story: 0.7 }, known: false, confidence: 0.8,
      };
    }
    if (system.includes('歌词动画导演')) {
      return { mode: picks.mode, params: picks.params, reason: '测试用选择', confidence: 0.7 };
    }
    return { ok: true, word: '夜' };
  };

  const folium = {
    modId: 'lyric-ai-director-plus',
    host: { folium: { major: 1, minor: 10 }, folia: '0.8.0' },
    env: { context: 'main' },
    log: { info: () => {}, warn: () => {}, error: () => {} },
    ui: { toast: (text) => calls.toast.push(String(text)), openPlayerPanel: () => {} },
    events: { on: (name, fn) => { events.set(name, fn); return () => events.delete(name); } },
    lyrics: { getLines: () => lyrics },
    secrets: { get: async () => 'test-key', subscribe: () => () => {} },
    storage: {
      get: async (key) => (data.has(key) ? data.get(key) : null),
      set: async (key, value) => { data.set(key, value); },
      delete: async (key) => { data.delete(key); },
    },
    playback: {
      // Paused: a switch on a still frame interrupts nothing, so the director applies at once.
      getState: () => ({ song, state: 'paused', position: 0, duration: 200, liked: false, canLike: false }),
      getQueue: ({ offset = 0 } = {}) => ({ items: offset === 0 ? [{ song, index: 0 }] : [], length: 1, currentIndex: 0, kind: 'queue', version: 1 }),
      getLoopMode: () => 'off',
    },
    omni: { getLyrics: async () => ({ lines: lyrics }) },
    registries: {
      settingsSections: {
        register: (def) => {
          const values = Object.fromEntries((def.settings ?? []).map((item) => [item.key, item.defaultValue]));
          section = {
            def,
            settings: { get: () => ({ ...values }), onChange: () => () => {} },
          };
          return section;
        },
      },
      playerPanelTabs: { register: (def) => { panel = def; return () => { panel = null; }; } },
      commands: { register: (def) => { commands.set(def.id, def); return { unregister: () => commands.delete(def.id) }; } },
    },
    visualizer: {
      listModes: () => hostModes(),
      getMode: () => state.mode,
      setMode: (mode) => {
        calls.setMode.push(mode);
        if (!hostModes().some((item) => item.id === mode)) throw new Error(`"${mode}" is not a lyric animation mode`);
        state.mode = mode;
        return { ok: true, mode };
      },
      getTuning: (mode) => {
        const info = hostModes().find((item) => item.id === mode);
        if (!info) throw new Error(`"${mode}" is not a lyric animation mode`);
        if (Object.keys(info.tuning).length === 0) throw new Error(`"${mode}" has no tuning`);
        return {
          ...Object.fromEntries(Object.entries(info.tuning).map(([key, spec]) => [key, spec.defaultValue])),
          ...(state.tunings[mode] ?? {}),
        };
      },
      setTuning: (mode, patch) => {
        const known = hostModes().find((item) => item.id === mode)?.tuning ?? {};
        for (const [key, value] of Object.entries(patch)) {
          const spec = known[key];
          if (!spec) throw new Error(`tuning key ${key} is not open to mods on ${mode}`);
          if (spec.type === 'number' && (typeof value !== 'number' || value < spec.min || value > spec.max)) throw new Error(`bad number ${key}`);
          if (spec.type === 'boolean' && typeof value !== 'boolean') throw new Error(`bad boolean ${key}`);
          if (spec.type === 'choice' && !spec.options.includes(value)) throw new Error(`bad choice ${key}`);
        }
        calls.setTuning.push({ mode, patch });
        state.tunings[mode] = { ...(state.tunings[mode] ?? {}), ...patch };
        return { ok: true, tuning: state.tunings[mode] };
      },
      getBeatEffects: () => ({ smartBeat: 'on', effects: state.effects }),
      setBeatEffects: (patch) => {
        calls.setBeatEffects.push(patch);
        return { ok: true, state: { smartBeat: 'on', effects: state.effects } };
      },
    },
    net: {
      fetch: async (url, init) => {
        const body = JSON.parse(String(init?.body ?? '{}'));
        const system = String(body.messages?.[0]?.content ?? '');
        calls.fetch.push({ url, system, user: String(body.messages?.[1]?.content ?? '') });
        const payload = {
          choices: [{ message: { content: JSON.stringify(answer(system, String(body.messages?.[1]?.content ?? ''))) } }],
          usage: { prompt_tokens: 100, completion_tokens: 50 },
        };
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          headers: { get: () => 'application/json' },
          text: () => JSON.stringify(payload),
          json: () => payload, // the host's response is sync (see folium-api.md)
        };
      },
    },
  };

  return { folium, calls, data, state, picks, panel: () => panel, commands, section: () => section };
};

// --------------------------------------------------------------------- the run

const main = async () => {
  const host = makeHost();
  // The real mod reads settings through section.settings.get(): give it the
  // endpoint the mock network answers for.
  const register = host.folium.registries.settingsSections.register;
  host.folium.registries.settingsSections.register = (def) => {
    const section = register(def);
    const values = {
      ...section.settings.get(),
      provider: 'deepseek',
      baseUrl: 'https://api.deepseek.com',
      model: 'deepseek-chat',
      temperature: 0.3,
    };
    section.settings.get = () => ({ ...values });
    host.values = values; // mutable: a test flips a setting mid-run
    return section;
  };

  const source = readFileSync(clientPath, 'utf8');
  const file = pathToFileURL(clientPath).href;
  const mod = await import(`${file}?run=${Date.now()}-${Buffer.from(source).length}`);
  const dispose = await mod.default(host.folium);
  assert.equal(typeof dispose, 'function', 'activate returns a dispose function');

  // ---- 1. the live list, with kind and the host's tuning schema
  const modes = host.folium.visualizer.listModes();
  assert.ok(modes.some((mode) => mode.kind === 'mod'), 'the host offers mod modes');

  // ---- 2/3. a decision reaches the mod mode the AI picked, and pays for one description
  const commands = host.commands;
  assert.ok(commands.get('decide'), 'decide command registered');
  // Activating decides for the song already on screen; give that flow time to land.
  await sleep(3000);

  const describeCalls = () => host.calls.fetch.filter((call) => call.system.includes('画像'));
  assert.equal(describeCalls().length, 1, 'an undescribed mod mode is described once');
  const described = describeCalls()[0].user;
  assert.ok(described.includes('mod:unknown-mod:sparkle'), 'the unknown mod mode is in the describe request');
  assert.ok(!described.includes('mod:huajian:stage'), 'a hand-written profile is not asked about');
  assert.ok(!described.includes('machi'), 'a builtin mode with a hand-written profile is not asked about');

  assert.ok(host.calls.setMode.includes('mod:unknown-mod:sparkle'), `the AI choice was applied (got ${JSON.stringify(host.calls.setMode)})`);
  assert.equal(host.calls.setTuning.length, 0, 'a mod mode is never handed parameters');
  assert.ok(host.data.get('modeProfiles')?.['mod:unknown-mod:sparkle'], 'the written profile is stored');
  assert.ok(!host.data.get('modeProfiles')?.['mod:ghost:phantom'], 'a mode id the model invented is dropped');

  const redecide = commands.get('redecide');
  await redecide.run();
  await sleep(2500);
  assert.equal(describeCalls().length, 1, 'the stored profile is reused, not paid for twice');

  // ---- 4. a builtin the table does not cover still gets parameters, from the host schema
  host.calls.setTuning.length = 0;
  host.picks.mode = 'machi';
  host.picks.params = { cameraSpeed: 1.4, motionAmount: 1.1, unknownKnob: 1 };
  await redecide.run();
  await sleep(2500);
  const machiWrite = host.calls.setTuning.find((call) => call.mode === 'machi');
  assert.ok(machiWrite, `parameters were written for machi (got ${JSON.stringify(host.calls.setTuning)})`);
  assert.equal(machiWrite.patch.cameraSpeed, 1.4, 'a host-schema number is written as given');
  assert.ok(!('unknownKnob' in machiWrite.patch), 'a key the host does not expose is dropped');

  // ---- 5. a mod installed later needs no change here: the live list is enough
  extraModes.push({ id: 'mod:later-mod:aurora', label: '极光', kind: 'mod', tuning: {}, beatEffects: [] });
  host.picks.mode = 'mod:later-mod:aurora';
  host.picks.params = { anything: 1 };
  await redecide.run();
  await sleep(2500);
  assert.equal(describeCalls().length, 2, 'a mode that appeared later is described once');
  assert.ok(describeCalls()[1].user.includes('mod:later-mod:aurora'), 'the later mode is in the second request');
  assert.ok(!describeCalls()[1].user.includes('mod:unknown-mod:sparkle'), 'already described modes are not asked again');
  assert.ok(host.data.get('modeProfiles')?.['mod:later-mod:aurora'], 'the later profile is cached too');
  assert.ok(host.calls.setMode.includes('mod:later-mod:aurora'), 'the later mode can be applied');

  // ---- 6. with the switch off, a new mode is left undescribed but stays choosable
  host.values.describeMods = false;
  extraModes.push({ id: 'mod:later-mod:prism', label: '棱镜', kind: 'mod', tuning: {}, beatEffects: [] });
  host.picks.mode = 'mod:later-mod:prism';
  await redecide.run();
  await sleep(2500);
  assert.equal(describeCalls().length, 2, 'the switch off means no call for the new mode');
  assert.ok(!host.data.get('modeProfiles')?.['mod:later-mod:prism'], 'nothing is stored for it either');
  assert.ok(host.calls.setMode.includes('mod:later-mod:prism'), 'but it is still applied when chosen');
  host.values.describeMods = true;

  // ---- 7. the panel lists the mod modes and says whether each is described
  const panel = host.panel();
  assert.ok(panel, 'player panel tab registered');
  const container = document.getElementById('panel');
  const stop = panel.mount(container, { every: () => () => {}, locale: 'zh-CN' });
  const text = container.textContent;
  assert.ok(text.includes('模组的动画模式'), `the panel shows the mod modes section (${text.slice(0, 80)})`);
  assert.ok(text.includes('花笺'), 'the panel lists the huajian mode');
  assert.ok(text.includes('闪烁'), 'the panel lists the described mod mode');
  assert.ok(text.includes('AI 已认识') || text.includes('还没描述'), 'the panel says whether a mode is described');
  if (typeof stop === 'function') stop();

  dispose();
  console.log('smoke: ok');
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
