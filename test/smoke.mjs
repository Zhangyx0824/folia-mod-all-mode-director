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
//   7. the panel lists the mod modes and says whether each one is described;
//   8. another install's preferences are imported from a file the user picks,
//      filling only what is missing and dropping modes this player lacks.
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
const clientPath = path.resolve(here, '../all-mode-director/client.mjs');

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
  const calls = { setMode: [], setTuning: [], setBeatEffects: [], fetch: [], toast: [], pickFile: [] };
  const state = { mode: 'classic', tunings: {}, effects: [] };
  const events = new Map();
  const commands = new Map();
  const picks = {
    mode: 'mod:unknown-mod:sparkle', params: {},
    file: { url: 'folia-mod://_files/tok/legacy-mod-data.json', name: 'mod-data.json', size: 900 },
  };
  let panel = null;
  let section = null;

  const lyrics = [
    { startTime: 0, endTime: 4, fullText: '第一句歌词在这里' },
    { startTime: 4.5, endTime: 9, fullText: '第二句歌词在这里' },
  ];
  const song = { id: '424242', title: '测试曲', artist: '测试歌手', album: '测试专辑', source: 'qq', ref: 'song-a' };
  // Mutable playback, so a test can hand the director a *playing* song with a
  // timeline that has real gaps (the paused mock above never waits for one).
  const play = { song, state: 'paused', position: 0, lines: lyrics };
  const setSong = (nextSong, { lines: nextLines = [], state: nextState = 'paused', position: pos = 0 } = {}) => {
    play.song = nextSong;
    play.state = nextState;
    play.position = pos;
    play.lines = nextLines;
  };
  const advance = (delta) => { play.position += delta; };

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
    modId: 'all-mode-director',
    host: { folium: { major: 1, minor: 10 }, folia: '0.8.0' },
    env: { context: 'main' },
    log: { info: () => {}, warn: () => {}, error: () => {} },
    ui: {
      toast: (text) => calls.toast.push(String(text)),
      openPlayerPanel: () => {},
      // The user picks a file; the host hands the mod a URL to read.
      pickFile: async (options) => {
        calls.pickFile.push(options ?? {});
        return picks.file;
      },
    },
    events: { on: (name, fn) => { events.set(name, fn); return () => events.delete(name); } },
    lyrics: { getLines: () => play.lines },
    secrets: { get: async () => 'test-key', subscribe: () => () => {} },
    storage: {
      get: async (key) => (data.has(key) ? data.get(key) : null),
      set: async (key, value) => { data.set(key, value); },
      delete: async (key) => { data.delete(key); },
    },
    playback: {
      // Paused by default: a switch on a still frame interrupts nothing, so the
      // director applies at once. `setSong` switches it to a playing song.
      getState: () => ({ song: play.song, state: play.state, position: play.position, duration: 200, liked: false, canLike: false }),
      getQueue: ({ offset = 0 } = {}) => ({ items: offset === 0 ? [{ song: play.song, index: 0 }] : [], length: 1, currentIndex: 0, kind: 'queue', version: 1 }),
      getLoopMode: () => 'off',
    },
    omni: { getLyrics: async () => ({ lines: play.lines }) },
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
        // A tuning call takes a while on a real endpoint; a slow one is what
        // used to lock the panel's "换成" buttons.
        if (system.includes('用户已经亲自为这首歌选定了')) await sleep(400);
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

  return { folium, calls, data, state, picks, panel: () => panel, commands, section: () => section, events, play, setSong, advance };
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

  // ---- 0. the "safe moment" rule: only line boundaries, never mid-line.
  //      The 1.2.x version wanted a >= 1.5 s gap between lines, which left
  //      1.5 % of a normal song usable (i.e. only the tail of the song).
  {
    const body = source.slice(source.indexOf('const SAFE_EDGE'), source.indexOf('const createDirector'));
    const isSafeMoment = new Function(`${body}; return isSafeMoment;`)();
    const pair = [{ startTime: 10, endTime: 13, fullText: 'a' }, { startTime: 13.4, endTime: 16.4, fullText: 'b' }];
    assert.equal(isSafeMoment(pair, 11.5), false, '唱在一句中间不算安全');
    assert.equal(isSafeMoment(pair, 13.0), true, '这一句刚唱完算安全');
    assert.equal(isSafeMoment(pair, 13.2), true, '两句之间的空隙算安全');
    assert.equal(isSafeMoment(pair, 13.5), true, '刚换到下一句算安全');
    assert.equal(isSafeMoment(pair, 15), false, '第二句中间不算安全');
    assert.equal(isSafeMoment(pair, 17), true, '最后一句之后随便切');
    assert.equal(isSafeMoment([], 5), true, '没有时间轴就不用等');

    const denseLike = [];
    for (let start = 8, i = 0; i < 12; i += 1, start += 3) denseLike.push({ startTime: start, endTime: start + 2.6, fullText: `l${i}` });
    let safe = 0;
    let total = 0;
    for (let t = 9; t < 42; t += 0.1) { total += 1; if (isSafeMoment(denseLike, t)) safe += 1; }
    assert.ok(safe / total > 0.2, `3 s 一句、句间 0.4 s 时要有一大段时间可切（实测 ${(safe / total * 100).toFixed(1)}%）`);
  }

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

  // ---- 8. importing another install's preferences (a file the user picks)
  //      Both shapes in the wild: `song:` (brief + decision) and the first
  //      build's `decisions:online:...` (decision only). Missing-only merge:
  //      what this install already paid for stays, a mode this player no longer
  //      offers is dropped.
  const legacy = {
    'decisions:online:qq:111111': {
      mode: 'tempera', params: { cameraIntensity: 1.2 }, reason: '以前的理由', at: 1700000000000,
    },
    'decisions:online:qq:333333': { mode: 'ghost-mode', params: {}, reason: '这个模式已经没了', at: 1700000001000 },
    'song:qq:444444': {
      b: { summary: '搬过来的歌曲理解', mood: ['温柔'], tags: ['抒情'], arc: '', contrast: '', imagery: [], energy: { overall: 0.3 }, visual: { motion: 0.3, density: 0.4, warmth: 0.7, space: 0.4, story: 0.6 }, known: true, confidence: 0.8 },
      bAt: 1700000002000,
      d: { mode: 'classic', params: {}, reason: '搬过来的选择', confidence: 0.7, at: 1700000002000 },
    },
    // The song on screen: already decided here, must not be overwritten.
    'song:qq:424242': { b: { summary: '不该覆盖' }, d: { mode: 'mod:huajian:stage', reason: '不该覆盖' } },
    modeProfiles: {
      'mod:later-mod:prism': { label: '棱镜', at: 1700000003000, p: { name: '棱镜', host: '搬过来的画像', axes: { motion: 0.5, density: 0.5, warmth: 0.5, space: 0.5, story: 0.5 }, energy: [0, 1], fit: [], avoid: [], keywords: [], knobs: {}, penalty: 0, source: 'ai' } },
      'mod:unknown-mod:sparkle': { label: '闪烁', at: 1700000003000, p: { name: '闪烁', host: '不该覆盖', axes: { motion: 0, density: 0, warmth: 0, space: 0, story: 0 }, energy: [0, 1], fit: [], avoid: [], keywords: [], knobs: {}, penalty: 0, source: 'ai' } },
    },
    taste: { v: 1, items: [{ k: 'qq:555555', kind: 'up', to: 'nebbia', t: '', at: 1700000004000 }] },
    recentModes: ['tempera', 'classic'],
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.ok(String(url).startsWith('folia-mod://_files/'), `the picked file is read through its URL (${url})`);
    return { ok: true, status: 200, text: async () => JSON.stringify(legacy) };
  };
  try {
    const pick = [...container.querySelectorAll('button')].find((node) => node.textContent.includes('选择旧模组的数据文件'));
    assert.ok(pick, 'the panel offers the import button');
    pick.click();
    await sleep(300);
    assert.equal(host.calls.pickFile.length, 1, 'the file dialog was opened once');
    const imported = host.data.get('song:qq:111111');
    assert.ok(imported?.d, 'a decision-only song is taken');
    assert.equal(imported.d.mode, 'tempera', 'the old decision keeps its mode');
    assert.equal(imported.d.params.cameraIntensity, 1.2, 'its parameters are kept');
    assert.ok(!imported.b, 'it has no brief, so the first play still understands the song');
    assert.ok(!host.data.get('song:qq:333333'), 'a decision for a mode this player lacks is dropped');
    const both = host.data.get('song:qq:444444');
    assert.ok(both?.b && both?.d, 'a brief and a decision come together when the file has both');
    const onScreen = host.data.get('song:qq:424242');
    assert.notEqual(onScreen?.b?.summary, '不该覆盖', 'a song this install already knows is not overwritten');
    assert.equal(host.data.get('modeProfiles')['mod:later-mod:prism']?.p?.host, '搬过来的画像', 'an undescribed mode takes the imported profile');
    assert.notEqual(host.data.get('modeProfiles')['mod:unknown-mod:sparkle']?.p?.host, '不该覆盖', 'a profile this install wrote is not overwritten');
    const text2 = container.textContent;
    assert.ok(/已从|都已经有了/.test(text2), `the panel reports the import (${text2.slice(-160)})`);
  } finally {
    globalThis.fetch = realFetch;
  }

  // ---- 9. a *playing* song with dense lyrics still gets its mode switched.
  //      The old gap rule asked for a 1.5 s silence between lines, which almost
  //      no song has, so the director sat on 等歌词空隙 until the last line of
  //      the song (measured: 1.5 % of playback qualified as safe).
  const dense = [];
  let at = 8;
  for (let i = 0; i < 12; i += 1) {
    dense.push({ startTime: at, endTime: at + 2.6, fullText: `第 ${i + 1} 句歌词` });
    at += 3.0; // 0.4 s of silence between lines: the normal case
  }
  host.picks.mode = 'mod:huajian:stage';
  host.picks.params = {};
  host.setSong(
    { id: '999999', title: '密集歌词', artist: '测试歌手', album: '测试专辑', source: 'qq', ref: 'song-b' },
    { lines: dense, state: 'playing', position: 9.2 }, // mid-line
  );
  host.calls.setMode.length = 0;
  host.events.get('playback.songChanged')?.({ song: host.play.song });
  // The host announces the lyrics right after the song; without it the director
  // waits for its lyrics timeout before it can rank anything.
  host.events.get('lyrics.loaded')?.({ song: host.play.song, lines: dense });
  for (let i = 0; i < 40; i += 1) { // ~2 s of wall clock
    host.advance(0.1);
    await sleep(50);
  }
  assert.ok(
    host.calls.setMode.includes('mod:huajian:stage'),
    `等待歌词空隙不该把切换拖到整首放完（setMode: ${JSON.stringify(host.calls.setMode)}）`,
  );

  // ---- 10. the panel mounts with the ctx a player-panel tab really gets:
  //      a frozen { locale, getTheme, subscribe } — no `every`. Asking for it
  //      blindly threw inside mount, which left the tab half-built and unwired.
  const panel2 = host.panel();
  const box = document.createElement('div');
  document.body.append(box);
  let stop2;
  assert.doesNotThrow(() => {
    stop2 = panel2.mount(box, { locale: 'zh-CN', getTheme: () => ({}), subscribe: () => () => {} });
  }, '面板在没有 ctx.every 的页签上下文里也要挂得上');
  assert.ok(box.querySelectorAll('button').length >= 5, '面板按钮都建出来了');

  // ---- 11. an idle panel is not rebuilt: a press that spans a rebuild loses
  //      its click (the node under the pointer is replaced between mousedown
  //      and mouseup), which is why buttons "worked once, then stopped".
  await sleep(400); // let the running decision settle
  const anchor = box.querySelector('.ad > .row > button');
  assert.ok(anchor, 'there is an action row');
  await sleep(1300); // a tick fires in here
  assert.equal(box.querySelector('.ad > .row > button'), anchor, '状态没变时不该重建按钮');

  // ---- 12. a click still runs and reports, and later clicks are not blocked
  const resultLine = () => box.querySelector('.ad').children[2]?.textContent ?? '';
  const decide = [...box.querySelectorAll('.ad > .row > button')].find((node) => node.textContent === '为这首歌决策');
  assert.ok(decide, 'the decide button is there');
  decide.click();
  await sleep(1200);
  assert.ok(resultLine().length > 0, `点按钮要有回复（得到 ${JSON.stringify(resultLine())}）`);
  const again = [...box.querySelectorAll('.ad > .row > button')].find((node) => node.textContent === '为这首歌决策');
  assert.ok(again && !again.disabled, '上一次点完之后按钮要恢复可点');
  again.click();
  await sleep(800);
  assert.ok(resultLine().length > 0, '第二次点同样的按钮也要有回复');

  // ---- 13. "换成" twice in a row. The first click asks the AI to tune the
  //      mode for this song (slow); holding `busy` for that made every later
  //      click answer "正在决策中，请稍候" — the button looked dead.
  const tuneCalls = () => host.calls.fetch.filter((call) => call.system.includes('用户已经亲自为这首歌选定了'));
  const switchButton = () => [...box.querySelectorAll('.ad table tr')]
    .filter((row) => /（classic）|（tempera）|（machi）/.test(row.textContent))
    .map((row) => [...row.querySelectorAll('button')].find((node) => node.textContent === '换成'))
    .find(Boolean);
  const tuneBefore = tuneCalls().length;
  const modeBefore = host.calls.setMode.length;
  const firstSwitch = switchButton();
  assert.ok(firstSwitch, '本地打分里有一个自带模式可以手动换');
  firstSwitch.click();
  await sleep(80); // the tuning call is still running (mock: 400 ms)
  const secondSwitch = switchButton();
  assert.ok(secondSwitch, '换完一个之后还有别的可换');
  secondSwitch.click();
  await sleep(700);
  assert.ok(tuneCalls().length > tuneBefore, '第一次换模式要真的去调参数（否则这个用例没测到锁）');
  assert.ok(
    host.calls.setMode.length > modeBefore + 1,
    `上一次换模式还在调参数时，下一次也要立刻生效（setMode: ${JSON.stringify(host.calls.setMode.slice(modeBefore))}）`,
  );
  if (typeof stop2 === 'function') stop2();
  box.remove();

  dispose();
  console.log('smoke: ok');
};

main().then(
  () => process.exit(0), // a failed assert leaves the panel's tick running; do not hang on it
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
