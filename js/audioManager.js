/**
 * audioManager.js — Howler.js 音效管理
 *
 * 职责：
 * 1. 预加载所有音频素材
 * 2. 空间音效：pos(x, y, z) 控制 3D 定位
 * 3. 音量控制（全局 + 单个）
 * 4. 暂停/恢复/停止
 *
 * 音频素材清单（assets/audio/）:
 * - ambulance.mp3      — 救护车声
 * - heartbeat.mp3      — 心跳声（全程氛围）
 * - drill.mp3          — 钻头声（SCENE_B3）
 * - metal_clink.mp3    — 器械碰撞声（SCENE_B1）→ 实际文件: clamp.mp3
 * - breathing.mp3      — 呼吸声（SCENE_B4）
 * - success_chime.mp3  — 成功音效
 * - fail_buzz.mp3      — 失败音效 → 实际文件: fail_dark.mp3
 * - or.mp3             — 手术室环境音
 * - voice_placeholder.mp3 — 语音占位
 */

const audioManager = (() => {
  // 音频池：{ name: { howl, howlId, isPlaying } }
  const pool = {};
  // 全局音量（0.0 ~ 1.0）
  let globalVolume = 0.7;
  // 是否静音
  let muted = false;

  // 音频定义：别名 → 实际文件名
  const AUDIO_MAP = {
    ambulance:      'ambulance.mp3',
    heartbeat:      'heartbeat.mp3',
    drill:          'drill.mp3',
    metal_clink:    'clamp.mp3',        // 实际文件是 clamp.mp3
    breathing:      'breathing.mp3',
    success_chime:  'success_chime.mp3',
    fail_buzz:      'fail_dark.mp3',    // 实际文件是 fail_dark.mp3
    or_ambient:     'or.mp3',
    voice:          'voice_placeholder.mp3',
  };

  /**
   * 加载单个音频
   * @param {string} name — 音频别名
   * @param {Object} options — Howler 额外选项
   * @returns {Howl}
   */
  function load(name, options = {}) {
    const filename = AUDIO_MAP[name];
    if (!filename) {
      console.error(`[audioManager] 未知音频: "${name}"`);
      return null;
    }

    // 避免重复加载
    if (pool[name]) {
      console.log(`[audioManager] "${name}" 已加载，跳过`);
      return pool[name].howl;
    }

    const howl = new Howl({
      src: [`assets/audio/${filename}`],
      volume: globalVolume,
      html5: true,       // 流式加载大文件
      preload: true,
      ...options,
    });

    pool[name] = {
      howl,
      howlId: null,
      isPlaying: false,
      isLooping: false,
    };

    howl.on('load', () => {
      console.log(`[audioManager] 已加载: ${name} (${filename})`);
    });

    howl.on('loaderror', (id, err) => {
      console.warn(`[audioManager] 加载失败: ${name} (${filename})`, err);
    });

    howl.on('end', () => {
      if (pool[name]) pool[name].isPlaying = false;
    });

    return howl;
  }

  /**
   * 批量加载全部音频
   */
  function loadAll() {
    const results = [];
    for (const name of Object.keys(AUDIO_MAP)) {
      results.push(load(name));
    }
    console.log(`[audioManager] 批量加载 ${results.length} 个音频`);
    return results;
  }

  /**
   * 播放音频
   * @param {string} name — 音频别名
   * @param {Object} opts — 播放选项
   *   - loop: boolean      是否循环
   *   - volume: number     音量（0-1，相对于全局音量）
   *   - pos: [x, y, z]     3D 空间位置（-1 ~ 1）
   *   - rate: number       播放速度
   * @returns {number} Howler ID
   */
  function play(name, opts = {}) {
    if (muted) return -1;

    const entry = pool[name];
    if (!entry) {
      console.warn(`[audioManager] 播放失败：未找到音频 "${name}"`);
      return -1;
    }

    // 如果已经在循环播放且再次请求，不重复创建
    if (opts.loop && entry.isPlaying && entry.isLooping) {
      return entry.howlId;
    }

    const { howl } = entry;
    const vol = (opts.volume !== undefined ? opts.volume : 1.0) * globalVolume;

    // 停止之前的播放（同一音频不叠加，除非是新实例）
    if (entry.isPlaying && !opts.loop) {
      howl.stop(entry.howlId);
    }

    const id = howl.play();

    howl.volume(vol, id);

    if (opts.loop) {
      howl.loop(true, id);
      entry.isLooping = true;
    } else {
      howl.loop(false, id);
      entry.isLooping = false;
    }

    if (opts.pos) {
      setPosition(name, opts.pos[0], opts.pos[1], opts.pos[2]);
    }

    if (opts.rate) {
      howl.rate(opts.rate, id);
    }

    entry.howlId = id;
    entry.isPlaying = true;

    console.log(`[audioManager] ▶ ${name}${opts.loop ? ' (循环)' : ''}${opts.pos ? ` [${opts.pos}]` : ''}`);
    return id;
  }

  /**
   * 暂停音频
   */
  function pause(name) {
    const entry = pool[name];
    if (!entry || !entry.isPlaying) return;
    entry.howl.pause(entry.howlId);
    entry.isPlaying = false;
    console.log(`[audioManager] ⏸ ${name}`);
  }

  /**
   * 恢复音频
   */
  function resume(name) {
    const entry = pool[name];
    if (!entry || entry.isPlaying) return;
    entry.howl.play(entry.howlId);
    entry.isPlaying = true;
    console.log(`[audioManager] ▶ ${name} (恢复)`);
  }

  /**
   * 停止音频
   */
  function stop(name) {
    const entry = pool[name];
    if (!entry || !entry.isPlaying) return;
    entry.howl.stop(entry.howlId);
    entry.isPlaying = false;
    entry.isLooping = false;
  }

  /**
   * 停止所有正在播放的音频
   */
  function stopAll() {
    for (const [name, entry] of Object.entries(pool)) {
      if (entry.isPlaying) {
        entry.howl.stop(entry.howlId);
        entry.isPlaying = false;
        entry.isLooping = false;
      }
    }
    console.log('[audioManager] ■ 全部停止');
  }

  /**
   * 设置 3D 空间位置（要求 Howler.js 使用 Web Audio API）
   * 使用 Howler 内置的空间音频：pos(x, y, z)
   * @param {string} name — 音频别名
   * @param {number} x — 左(-1) ~ 右(+1)
   * @param {number} y — 上(-1) ~ 下(+1)
   * @param {number} z — 前(-1) ~ 后(+1)
   */
  function setPosition(name, x = 0, y = 0, z = 0) {
    const entry = pool[name];
    if (!entry || !entry.isPlaying) return;

    try {
      entry.howl.pos(x, y, z, entry.howlId);
      console.log(`[audioManager] 🔊 ${name} pos(${x}, ${y}, ${z})`);
    } catch (err) {
      console.warn(`[audioManager] 空间音效设置失败 (${name}):`, err.message);
    }
  }

  /**
   * 淡入
   * @param {string} name — 音频别名
   * @param {number} duration — 淡入时长（毫秒）
   * @param {number} targetVolume — 目标相对音量
   */
  function fadeIn(name, duration = 1000, targetVolume = 1.0) {
    const entry = pool[name];
    if (!entry) return;

    if (!entry.isPlaying) {
      play(name, { volume: 0, loop: entry.isLooping });
    }

    const finalVol = targetVolume * globalVolume;
    entry.howl.fade(0, finalVol, duration, entry.howlId);
    console.log(`[audioManager] 🔼 ${name} 淡入 ${duration}ms → ${finalVol}`);
  }

  /**
   * 淡出
   * @param {string} name — 音频别名
   * @param {number} duration — 淡出时长（毫秒）
   */
  function fadeOut(name, duration = 1000) {
    const entry = pool[name];
    if (!entry || !entry.isPlaying) return;

    entry.howl.fade(entry.howl.volume(entry.howlId), 0, duration, entry.howlId);
    setTimeout(() => stop(name), duration);
    console.log(`[audioManager] 🔽 ${name} 淡出 ${duration}ms`);
  }

  /**
   * 设置全局音量
   */
  function setGlobalVolume(vol) {
    globalVolume = Math.max(0, Math.min(1, vol));
    Howler.volume(globalVolume);
    console.log(`[audioManager] 全局音量: ${globalVolume}`);
  }

  /**
   * 静音切换
   */
  function toggleMute() {
    muted = !muted;
    Howler.mute(muted);
    console.log(`[audioManager] 静音: ${muted ? 'ON' : 'OFF'}`);
    return muted;
  }

  /**
   * 检查音频是否正在播放
   */
  function isPlaying(name) {
    return pool[name] && pool[name].isPlaying;
  }

  // 公开 API
  return {
    load, loadAll,
    play, pause, resume, stop, stopAll,
    setPosition,
    fadeIn, fadeOut,
    setGlobalVolume, toggleMute,
    isPlaying,
    AUDIO_MAP,
  };
})();
