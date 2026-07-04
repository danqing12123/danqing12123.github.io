/**
 * SCENE_B1.js — 手术日·进手术室（纯感受）
 *
 * 执行版细则（对应 脑机接口剧本_最后的赌注_执行版.md SCENE_B1）：
 *   2.1.1  走廊灯掠过效果（间距渐窄）— GSAP timeline
 *   2.1.2  手术门打开动画 + 无影灯亮起（画面过曝 0.5s）
 *   2.1.3  Web Audio API 合成环境音（轮子隆隆 / 口罩说话水底感 / 金属器械清脆）
 *   2.1.4  无操作，纯感受，15秒后自动转场 SCENE_B2
 *
 * Phase 2.1 子任务：全部 📌 → ✅
 * 依赖：Phase 0（SceneManager + State + audioManager 就绪）
 * 音频：assets/audio/ 下 or_ambient.mp3（环境底噪）、metal_clink.mp3（器械）
 */

(function () {
  'use strict';

  // ============================================================
  // 场景私有状态
  // ============================================================
  let timeline = null;       // GSAP 主时间线
  let audioCtx = null;      // Web Audio 上下文（延迟创建）
  let ambientGain = null;   // 环境底噪 GainNode
  let voicesGain = null;    // "口罩说话" 增益（低通滤波）
  let metalOsc = null;      // 金属器械振荡器
  let metalGain = null;
  let autoTimer = null;      // 15秒自动转场定时器
  let destroyed = false;     // exit 防护

  // ----------------------------------------------------------
  //  Web Audio 初始化（用户首次交互后创建，规避 autoplay 策略）
  // ----------------------------------------------------------
  function initAudio() {
    if (audioCtx) return;   // 已初始化
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      // —— 1. 轮子滚动声（低频隆隆）——
      const wheelOsc = audioCtx.createOscillator();
      const wheelGain = audioCtx.createGain();
      wheelOsc.type = 'sawtooth';
      wheelOsc.frequency.value = 55;            // 低音
      wheelGain.gain.value = 0;
      wheelOsc.connect(wheelGain);
      wheelGain.connect(audioCtx.destination);
      wheelOsc.start();
      // 渐入（前 3 秒）
      wheelGain.gain.linearRampToValueAtTime(0.12, audioCtx.currentTime + 3);

      // —— 2. 口罩说话声（听不清，水底感）——
      // 用白噪声 + 低通滤波（800Hz 以下）模拟
      const voiceBufferSize = 2 * audioCtx.sampleRate; // 2秒缓冲
      const voiceNoise = audioCtx.createBufferSource();
      const voiceBuf = audioCtx.createBuffer(1, voiceBufferSize, audioCtx.sampleRate);
      const voiceData = voiceBuf.getChannelData(0);
      for (let i = 0; i < voiceBufferSize; i++) {
        voiceData[i] = (Math.random() * 2 - 1) * 0.3;
      }
      voiceNoise.buffer = voiceBuf;
      voiceNoise.loop = true;
      const voiceFilter = audioCtx.createBiquadFilter();
      voiceFilter.type = 'lowpass';
      voiceFilter.frequency.value = 600;         // 低通，水底感
      voiceFilter.Q.value = 1;
      voicesGain = audioCtx.createGain();
      voicesGain.gain.value = 0;
      voiceNoise.connect(voiceFilter);
      voiceFilter.connect(voicesGain);
      voicesGain.connect(audioCtx.destination);
      voiceNoise.start();
      // 5秒后渐入说话声
      voicesGain.gain.linearRampToValueAtTime(0.06, audioCtx.currentTime + 5);

      // —— 3. 金属器械碰撞声（高频，随机触发）——
      metalOsc = audioCtx.createOscillator();
      metalGain = audioCtx.createGain();
      metalOsc.type = 'sine';
      metalOsc.frequency.value = 3200;
      metalGain.gain.value = 0;
      const metalFilter = audioCtx.createBiquadFilter();
      metalFilter.type = 'highpass';
      metalFilter.frequency.value = 2000;
      metalOsc.connect(metalFilter);
      metalFilter.connect(metalGain);
      metalGain.connect(audioCtx.destination);
      metalOsc.start();
      // 随机触发（每 2~4 秒一次，持续 0.08 秒）
      scheduleMetalClick();

      // 保存引用以便 exit 时清理
      ambientGain = wheelGain;

      console.log('[SCENE_B1] Web Audio 初始化完成');
    } catch (e) {
      console.warn('[SCENE_B1] Web Audio 初始化失败（非致命）：', e.message);
    }
  }

  // 随机触发金属器械声
  function scheduleMetalClick() {
    if (destroyed) return;
    const delay = 2000 + Math.random() * 2000;  // 2~4 秒
    setTimeout(() => {
      if (destroyed || !metalGain) return;
      // 短促点击
      const now = audioCtx.currentTime;
      metalGain.gain.cancelScheduledValues(now);
      metalGain.gain.setValueAtTime(0, now);
      metalGain.gain.linearRampToValueAtTime(0.15, now + 0.01);
      metalGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      scheduleMetalClick();
    }, delay);
  }

  // ----------------------------------------------------------
  //  走廊灯掠过效果（SVG <circle> + GSAP 间距渐窄）
  // ----------------------------------------------------------
  function createCorridorLights(svg) {
    // 灯：SVG <circle>，初始在 viewBox 右侧外方，逐一向左掠过
    // 间距用 GSAP 逐步缩小，模拟"接近感"
    const LIGHT_COUNT = 7;
    const lights = [];
    const INITIAL_GAP = 600;   // 初始灯间距（大 = 远）
    const FINAL_GAP = 120;      // 最终灯间距（小 = 近）

    for (let i = 0; i < LIGHT_COUNT; i++) {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('r', 18 - i * 1.5);  // 远的较小
      circle.setAttribute('fill', '#ffffff');
      circle.setAttribute('opacity', 0.9 - i * 0.1);
      circle.setAttribute('cx', 1920 + i * 200);   // 从右侧外开始
      circle.setAttribute('cy', 200 + Math.random() * 100);
      svg.appendChild(circle);
      lights.push(circle);
    }

    // GSAP timeline：灯向左飞入，间距逐步缩小
    // 注意：赋值给外层 timeline 变量，以便 exit() 时 kill
    timeline = gsap.timeline({ defaults: { ease: 'none' } });
    lights.forEach((light, i) => {
      const startX = 2200 + i * INITIAL_GAP;
      const endX   = 1600 - i * FINAL_GAP;   // 间距缩小
      const duration = 2.5 + i * 0.15;
      gsap.set(light, { attr: { cx: startX } });
      timeline.to(light, {
        attr: { cx: endX },
        duration: duration,
        ease: 'power2.in',
      }, i * 0.35);                          // 交错启动
    });

    return timeline;
  }

  // ----------------------------------------------------------
  //  手术门打开 + 无影灯亮（过曝 0.5 秒）
  // ----------------------------------------------------------
  let doorTimeline = null;   // 门的 GSAP timeline（exit 时需 kill）

  function createDoorAndLights(svg, onComplete) {
    // 门：SVG <rect>，初始闭合（width=1920 覆盖画面），然后向左/右滑开
    const doorLeft = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    doorLeft.setAttribute('x', 0);
    doorLeft.setAttribute('y', 0);
    doorLeft.setAttribute('width', 960);
    doorLeft.setAttribute('height', 1080);
    doorLeft.setAttribute('fill', '#0a0a14');
    svg.appendChild(doorLeft);

    const doorRight = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    doorRight.setAttribute('x', 960);
    doorRight.setAttribute('y', 0);
    doorRight.setAttribute('width', 960);
    doorRight.setAttribute('height', 1080);
    doorRight.setAttribute('fill', '#0a0a14');
    svg.appendChild(doorRight);

    // 无影灯：SVG <circle> + 高斯模糊，门开后亮起
    const shadowLamp = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    shadowLamp.setAttribute('cx', 960);
    shadowLamp.setAttribute('cy', 300);
    shadowLamp.setAttribute('r', 200);
    shadowLamp.setAttribute('fill', '#ffffff');
    shadowLamp.setAttribute('opacity', 0);
    // 复用 SVG filter 定义（在 createDefs 中创建）
    svg.appendChild(shadowLamp);

    // 过曝白色覆盖层
    const overexpose = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    overexpose.setAttribute('width', 1920);
    overexpose.setAttribute('height', 1080);
    overexpose.setAttribute('fill', '#ffffff');
    overexpose.setAttribute('opacity', 0);
    svg.appendChild(overexpose);

    // 门打开动画（在走廊灯动画约 8 秒后触发）
    doorTimeline = gsap.timeline({
      delay: 8,
      onComplete: () => {
        // 无影灯亮起
        gsap.to(shadowLamp, {
          attr: { r: 350 },
          opacity: 0.95,
          duration: 0.4,
          ease: 'power2.in',
        });
        // 过曝 0.5 秒
        gsap.to(overexpose, {
          opacity: 0.85,
          duration: 0.15,
          yoyo: true,
          repeat: 1,
          ease: 'power2.inOut',
          onComplete: () => {
            gsap.to(overexpose, { opacity: 0, duration: 0.3 });
            if (typeof onComplete === 'function') onComplete();
          },
        });
      },
    });

    doorTimeline
      .to(doorLeft,  { attr: { x: -960 },  duration: 1.2, ease: 'power3.inOut' }, 0)
      .to(doorRight, { attr: { x: 1920 },  duration: 1.2, ease: 'power3.inOut' }, 0);

    return doorTimeline;
  }

  // ----------------------------------------------------------
  //  SVG defs（filter 定义：高斯模糊供无影灯使用）
  // ----------------------------------------------------------
  function createDefs(svg) {
    // 避免重复创建
    if (svg.querySelector('#lamp-glow')) return;

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');

    // 无影灯光晕 filter
    const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
    filter.setAttribute('id', 'lamp-glow');
    filter.setAttribute('x', '-50%');
    filter.setAttribute('y', '-50%');
    filter.setAttribute('width', '200%');
    filter.setAttribute('height', '200%');

    const blur = document.createElementNS('http://www.w3.org/2000/svg', 'feGaussianBlur');
    blur.setAttribute('stdDeviation', '40');
    filter.appendChild(blur);

    defs.appendChild(filter);
    svg.insertBefore(defs, svg.firstChild);
  }

  // ----------------------------------------------------------
  //  enter() — 场景入口
  // ----------------------------------------------------------
  async function enter() {
    destroyed = false;
    const svg = document.getElementById('app');
    if (!svg) {
      console.error('[SCENE_B1] 找不到 #app SVG 元素');
      return;
    }
    // 清理上一场景内容（SceneManager 已调 clearSceneContent，但保险起见）
    while (svg.firstChild) svg.firstChild.remove();

    // 1. 创建 defs（filter）
    createDefs(svg);

    // 2. 深蓝背景（替代 ICU 天花板）
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', 1920);
    bg.setAttribute('height', 1080);
    bg.setAttribute('fill', '#0a0a14');
    svg.appendChild(bg);

    
    // ★ 背景图
    const bgImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    bgImg.setAttribute('href', 'assets/images/backgrounds/bj/bg_05.png');
    bgImg.setAttribute('x', 0);
    bgImg.setAttribute('y', 0);
    bgImg.setAttribute('width', 1920);
    bgImg.setAttribute('height', 1080);
    bgImg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.appendChild(bgImg);

  console.log('[SCENE_B1] 进入场景（完整实现）');

    // 3. 初始化 Web Audio（用户已有交互，直接创建）
    initAudio();

    // 4. 走廊灯掠过动画
    createCorridorLights(svg);

    // 5. 手术门打开 + 无影灯 + 过曝
    createDoorAndLights(svg);

    // 6. 文字提示（可选：很淡的"手术室"字样，约第 5 秒出现）
    const hint = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    hint.setAttribute('x', 960);
    hint.setAttribute('y', 540);
    hint.setAttribute('text-anchor', 'middle');
    hint.setAttribute('dominant-baseline', 'middle');
    hint.setAttribute('fill', 'rgba(255,255,255,0.08)');
    hint.setAttribute('font-size', '36');
    hint.setAttribute('font-family', 'Noto Sans SC, sans-serif');
    hint.setAttribute('opacity', 0);
    hint.textContent = '手术准备中';
    svg.appendChild(hint);
    gsap.to(hint, { opacity: 1, duration: 2, delay: 5, yoyo: true, repeat: 1, ease: 'power1.inOut' });

    // 7. 15 秒后自动转场 SCENE_B2
    autoTimer = setTimeout(() => {
      if (destroyed) return;
      console.log('[SCENE_B1] 15秒到，自动转场 → B2');
      if (typeof SceneManager !== 'undefined') {
        SceneManager.goToScene('B2');
      }
    }, 15000);
  }

  // ----------------------------------------------------------
  //  exit() — 场景退出清理
  // ----------------------------------------------------------
  async function exit() {
    destroyed = true;
    console.log('[SCENE_B1] 退出场景，清理资源');

    // 清理 GSAP timeline
    if (timeline) {
      timeline.kill();
      timeline = null;
    }
    if (doorTimeline) {
      doorTimeline.kill();
      doorTimeline = null;
    }

    // 清理 Web Audio 节点
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    ambientGain = null;
    voicesGain = null;
    metalOsc = null;
    metalGain = null;

    // 清理定时器
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
  }

  // ============================================================
  //  注册场景
  // ============================================================
  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('B1', { enter, exit });
    console.log('[SCENE_B1] 已注册 — 手术日·进手术室（完整实现）');
  } else {
    console.error('[SCENE_B1] SceneManager 未找到，注册失败');
  }
})();
