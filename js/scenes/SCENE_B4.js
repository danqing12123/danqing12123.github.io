// -*- coding: utf-8 -*-
/**
 * SCENE_B4.js — 手术·电极植入（高潮·下）
 *
 * 子任务：
 *  2.4.1 SVG 滑杆控制电极深度（0-100%，40-85% 为正确区间）
 *  2.4.2 Canvas 波形图（信号质量颜色编码：红→黄→绿）
 *  2.4.3 意外2触发：画面抖动 + 电极归零（深度 40-85% 首次到达时触发）
 *  2.4.4 呼吸节奏游戏（SVG circle scale 循环，圆最大时点击）
 *  2.4.5 校准进度（4次正确点击 = 100%，stroke-dashoffset 动画）
 *  2.4.6 操作质量判定（一次通过 +15，失败/超时 -10）
 */
(function () {
  'use strict';

  // ── 常量 ────────────────────────────────────────────────────────────────
  const W = 1920, H = 1080;
  const ELECTRODE_MIN = 40, ELECTRODE_MAX = 85;   // 正确深度区间 (%)
  const BREATH_PERIOD = 3000;   // 呼吸周期 ms
  const BREATH_CLICKS_NEEDED = 4;
  const BREATH_HIT_WINDOW = 0.25; // scale ≥ (1 - HIT_WINDOW) 算命中（scale ∈[0.5,1.5]）
  const CALIBRATE_RADIUS = 60;    // 校准进度圆半径

  // ── 场景内部状态 ──────────────────────────────────────────────────────
  let svg = null, waveCanvas = null, waveCtx = null;
  let sliderGroup = null, sliderThumb = null, depthLabel = null;
  let waveRAF = null, breathRAF = null;
  let currentDepth = 0;       // 0-100
  let incident2Triggered = false;
  let incident2Done = false;   // 用户完成呼吸校准
  let breathClickCount = 0;
  let breathScale = 0.5;
  let breathStartTime = 0;
  let breathCircle = null;
  let breathHitArea = null;   // 透明命中区（解决圆最大时不好点击）
  let calibrateArc = null;
  let calibrateCircle = null;
  let doctorText = null;
  let hint = null;
  let sliderDragging = false;
  let sliderStartY = 0, sliderStartDepth = 0;
  let sliderTrackTop = 0, sliderTrackHeight = 0;
  let cleaned = false;
  let incident2Timer = null;
  let phase = 'slider';   // 'slider' | 'incident2' | 'breathing' | 'done'
  let breathFirstPass = true;  // 是否首次完成（用于 operationQuality）
  let breathTimeout = null;

  // ── 辅助：创建 SVG 元素 ───────────────────────────────────────────────
  function _svgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  // ── Web Audio：抖动声音（低频冲击） ────────────────────────────────────
  function _playShockSound() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.05));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.8, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      src.connect(gain); gain.connect(ctx.destination);
      src.start();
      setTimeout(() => ctx.close(), 500);
    } catch (e) {}
  }

  // ── Web Audio：呼吸提示音（柔和正弦） ─────────────────────────────────
  function _playBreathTone(freq = 220, duration = 0.15) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + duration);
      setTimeout(() => ctx.close(), duration * 1000 + 100);
    } catch (e) {}
  }

  // ── 波形图绘制（Canvas） ──────────────────────────────────────────────
  function _startWaveform() {
    if (!waveCtx) return;
    let offset = 0;
    function draw() {
      if (cleaned) return;
      waveRAF = requestAnimationFrame(draw);
      waveCtx.clearRect(0, 0, 320, 160);
      const depth = currentDepth;
      let quality, color;
      if (depth < ELECTRODE_MIN) {
        quality = 'poor'; color = '#e87a7a';
      } else if (depth > ELECTRODE_MAX) {
        quality = 'over'; color = '#ffffff';
      } else {
        const t = (depth - ELECTRODE_MIN) / (ELECTRODE_MAX - ELECTRODE_MIN);
        if (t < 0.5) {
          color = `rgb(${Math.round(232 + (245-232)*t*2)},${Math.round(122+(245-122)*t*2)},${Math.round(122+(149-122)*t*2)})`;
          quality = 'mid';
        } else {
          color = '#95c590';
          quality = 'good';
        }
      }

      offset = (offset + 2) % 320;
      waveCtx.strokeStyle = color;
      waveCtx.lineWidth = 2;
      waveCtx.beginPath();

      for (let x = 0; x < 320; x++) {
        let y;
        if (quality === 'poor') {
          // 杂乱
          y = 80 + (Math.random() * 80 - 40) + Math.sin((x + offset) * 0.5) * 30;
        } else if (quality === 'over') {
          // 过深：平滑白线
          y = 80 + Math.sin((x + offset) * 0.2) * 60;
        } else if (quality === 'mid') {
          y = 80 + Math.sin((x + offset) * 0.15) * 35 + (Math.random() * 10 - 5);
        } else {
          // 好：清晰神经元放电
          const px = (x + offset) % 80;
          if (px < 10) {
            y = 80 - Math.sin(px / 10 * Math.PI) * 50;
          } else {
            y = 80 + (Math.random() * 6 - 3);
          }
        }
        x === 0 ? waveCtx.moveTo(x, y) : waveCtx.lineTo(x, y);
      }
      waveCtx.stroke();

      // 信号质量文字
      waveCtx.fillStyle = color;
      waveCtx.font = '12px monospace';
      const label = quality === 'poor' ? '信号差 — 再深一点' :
                    quality === 'over' ? '过深！ — 退一点' :
                    quality === 'mid'  ? '信号中等' : '信号良好 ✓';
      waveCtx.fillText(label, 8, 150);
    }
    draw();
  }

  // ── 更新医生画外音 ─────────────────────────────────────────────────────
  function _updateDoctorVoice(depth) {
    if (!doctorText || phase !== 'slider') return;
    if (depth < ELECTRODE_MIN) {
      doctorText.textContent = '医生："信号不行，再深一点。"';
    } else if (depth > ELECTRODE_MAX) {
      doctorText.textContent = '医生："过深了，退一点！"';
    } else {
      doctorText.textContent = '医生："好，这个通道可以——"';
    }
  }

  // ── 滑杆事件 ──────────────────────────────────────────────────────────
  function _onSliderMouseDown(e) {
    if (phase !== 'slider') return;
    sliderDragging = true;
    sliderStartY = e.clientY;
    sliderStartDepth = currentDepth;
    e.preventDefault();
  }
  function _onSliderTouchStart(e) {
    if (phase !== 'slider') return;
    sliderDragging = true;
    sliderStartY = e.touches[0].clientY;
    sliderStartDepth = currentDepth;
    e.preventDefault();
  }
  function _onSliderMove(e) {
    if (!sliderDragging || phase !== 'slider') return;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const dy = clientY - sliderStartY;
    // 正方向向下 = 深度增加（向脑深层）
    const svgEl = document.getElementById('app');
    const scaleY = svgEl ? svgEl.getBoundingClientRect().height / H : 1;
    const delta = (dy / (sliderTrackHeight * scaleY)) * 100;
    currentDepth = Math.max(0, Math.min(100, sliderStartDepth + delta));
    _updateSliderUI();
    _updateDoctorVoice(currentDepth);

    // 闪白：过深
    if (currentDepth > ELECTRODE_MAX) {
      if (svg) svg.style.filter = `brightness(${1 + (currentDepth - ELECTRODE_MAX) * 0.03})`;
    } else {
      if (svg) svg.style.filter = '';
    }
  }
  function _onSliderUp() {
    sliderDragging = false;
    if (svg) svg.style.filter = '';
    // 进入正确区间 → 触发意外2
    if (phase === 'slider' && currentDepth >= ELECTRODE_MIN && currentDepth <= ELECTRODE_MAX && !incident2Triggered) {
      incident2Triggered = true;
      incident2Timer = setTimeout(_triggerIncident2, 800);
    }
  }

  function _updateSliderUI() {
    if (!sliderThumb || !depthLabel) return;
    const thumbY = sliderTrackTop + (currentDepth / 100) * sliderTrackHeight;
    sliderThumb.setAttribute('cy', thumbY);
    depthLabel.textContent = `深度: ${Math.round(currentDepth)}%`;

    // 滑道颜色
    const trackFill = document.getElementById('b4SliderFill');
    if (trackFill) {
      const color = currentDepth < ELECTRODE_MIN ? '#e87a7a' :
                    currentDepth > ELECTRODE_MAX ? '#ffffff' : '#95c590';
      const fillH = (currentDepth / 100) * sliderTrackHeight;
      trackFill.setAttribute('height', fillH);
      trackFill.setAttribute('y', sliderTrackTop + sliderTrackHeight - fillH);
      trackFill.setAttribute('fill', color);
    }
  }

  // ── 意外2：咳嗽 + 画面抖动 ────────────────────────────────────────────
  function _triggerIncident2() {
    phase = 'incident2';
    _playShockSound();
    if (hint) hint.textContent = '林辰突然剧烈咳嗽——电极偏移！';
    if (doctorText) doctorText.textContent = '医生："别动！深呼吸——我们很快就好！"';

    // 画面抖动（GSAP）
    const target = svg || document.getElementById('app');
    if (typeof gsap !== 'undefined' && target) {
      gsap.to(target, {
        duration: 0.08, x: '+=12', y: '+=8', repeat: 6, yoyo: true,
        onComplete: () => {
          gsap.set(target, { x: 0, y: 0 });
          // 电极归零
          currentDepth = 0;
          _updateSliderUI();
          if (depthLabel) depthLabel.textContent = '深度: 0% — 重新校准';
          _showBreathingGame();
        }
      });
    } else {
      // fallback：CSS shake
      const appEl = document.getElementById('app');
      if (appEl) {
        appEl.style.transition = 'transform 0.08s';
        let count = 0;
        const shake = setInterval(() => {
          const x = (Math.random() * 20 - 10).toFixed(1);
          const y = (Math.random() * 14 - 7).toFixed(1);
          appEl.style.transform = `translate(${x}px,${y}px)`;
          count++;
          if (count >= 6) {
            clearInterval(shake);
            appEl.style.transform = '';
            currentDepth = 0;
            _updateSliderUI();
            _showBreathingGame();
          }
        }, 80);
      } else {
        currentDepth = 0;
        _updateSliderUI();
        _showBreathingGame();
      }
    }
  }

  // ── 呼吸节奏游戏 ──────────────────────────────────────────────────────
  function _showBreathingGame() {
    phase = 'breathing';
    breathClickCount = 0;
    breathFirstPass = true;

    if (hint) hint.textContent = '跟随呼吸圆节奏——超过一半大小时点击！';

    // 隐藏上一个交互的滑杆
    if (sliderGroup) {
      sliderGroup.setAttribute('opacity', '0');
      sliderGroup.setAttribute('pointer-events', 'none');
    }
    // 清理滑杆的 document 事件监听，防止泄露
    document.removeEventListener('mousemove', _onSliderMove);
    document.removeEventListener('touchmove', _onSliderMove);
    document.removeEventListener('mouseup', _onSliderUp);
    document.removeEventListener('touchend', _onSliderUp);

    // 显示呼吸圆
    if (breathCircle) breathCircle.setAttribute('opacity', '1');
    // 显示命中区（透明但可点击）
    if (breathHitArea) breathHitArea.setAttribute('opacity', '1');
    // 显示校准进度圆
    if (calibrateArc) calibrateArc.setAttribute('opacity', '1');
    if (calibrateCircle) calibrateCircle.setAttribute('opacity', '1');

    // 启动呼吸动画（GSAP）
    breathStartTime = performance.now();
    if (typeof gsap !== 'undefined' && breathCircle) {
      _startBreathGSAP();
    } else {
      _startBreathRAF();
    }

    // 绑定点击（同时绑到视觉圆和透明命中区）
    if (breathCircle) breathCircle.addEventListener('click', _onBreathClick);
    if (breathCircle) breathCircle.addEventListener('touchend', _onBreathClick);
    if (breathHitArea) breathHitArea.addEventListener('click', _onBreathClick);
    if (breathHitArea) breathHitArea.addEventListener('touchend', _onBreathClick);

    // 30秒超时
    breathTimeout = setTimeout(() => {
      if (phase === 'breathing') {
        breathFirstPass = false;
        _finishBreathing(false);
      }
    }, 30000);
  }

  function _startBreathGSAP() {
    if (!breathCircle) return;
    gsap.to(breathCircle, {
      duration: BREATH_PERIOD / 1000 / 2,
      attr: { r: 90 },
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
    });
  }

  function _startBreathRAF() {
    function loop(ts) {
      if (cleaned || phase !== 'breathing') return;
      breathRAF = requestAnimationFrame(loop);
      const t = (ts % BREATH_PERIOD) / BREATH_PERIOD; // 0→1
      // 0→0.5: 0.5→1.5，0.5→1: 1.5→0.5
      const scale = t < 0.5 ? 0.5 + t * 2 : 1.5 - (t - 0.5) * 2;
      breathScale = scale;
      if (breathCircle) {
        const r = 30 + scale * 60;
        breathCircle.setAttribute('r', r);
      }
    }
    breathRAF = requestAnimationFrame(loop);
  }

  function _onBreathClick() {
    if (phase !== 'breathing') return;
    // 超过一半大小（r≥60）即可命中，不要求最大
    const r = parseFloat(breathCircle.getAttribute('r')) || 30;
    const hit = r >= 60;

    if (hit) {
      breathClickCount++;
      _playBreathTone(440, 0.12);
      _updateCalibrateArc();
      if (hint) hint.textContent = `✓ 节奏正确 — ${breathClickCount}/${BREATH_CLICKS_NEEDED}`;

      if (breathClickCount >= BREATH_CLICKS_NEEDED) {
        _finishBreathing(true);
      }
    } else {
      if (breathFirstPass) breathFirstPass = false;
      _playBreathTone(220, 0.2);
      if (hint) hint.textContent = '呼吸不对，再来——';
      // 退一步
      if (breathClickCount > 0) breathClickCount--;
      _updateCalibrateArc();
    }
  }

  function _updateCalibrateArc() {
    if (!calibrateArc) return;
    const pct = breathClickCount / BREATH_CLICKS_NEEDED;
    const circ = 2 * Math.PI * CALIBRATE_RADIUS;
    calibrateArc.setAttribute('stroke-dashoffset', circ * (1 - pct));
    calibrateArc.setAttribute('stroke', pct >= 1 ? '#95c590' : '#f5c542');
  }

  function _finishBreathing(success) {
    phase = 'done';
    if (breathTimeout) clearTimeout(breathTimeout);
    breathTimeout = null;

    // 停止动画
    if (typeof gsap !== 'undefined' && breathCircle) {
      gsap.killTweensOf(breathCircle);
    }
    if (breathRAF) { cancelAnimationFrame(breathRAF); breathRAF = null; }

    // 解绑
    if (breathCircle) {
      breathCircle.removeEventListener('click', _onBreathClick);
      breathCircle.removeEventListener('touchend', _onBreathClick);
    }
    if (breathHitArea) {
      breathHitArea.removeEventListener('click', _onBreathClick);
      breathHitArea.removeEventListener('touchend', _onBreathClick);
    }

    // 更新 State
    const firstPass = success && breathFirstPass;
    State.set('electrodeDepth', Math.round(currentDepth));
    State.set('breathRhythmCorrect', firstPass);
    if (firstPass) {
      State.adjustQuality(15);
    } else {
      State.adjustQuality(-10);
    }

    // UI
    if (hint) hint.textContent = success ? '呼吸校准完成！电极重新定位成功。' : '校准超时——电极位置已固定（次优位置）。';
    if (doctorText) doctorText.textContent = success ? '医生："好，稳住。电极到位了。"' : '医生："算了，这个位置也可以，继续。"';

    // 3秒后转场 B5
    setTimeout(() => {
      if (typeof SceneManager !== 'undefined') {
        try {
          SceneManager.goToScene('B5');
        } catch (e) {
          console.error('[SCENE_B4] B5转场失败:', e);
          // 保底：至少显示提示，不让用户面对空白屏幕
          if (hint) hint.textContent = '转场异常，请刷新页面重试。';
        }
      }
    }, 3000);
  }

  // ── 场景入口 ──────────────────────────────────────────────────────────
  function enter() {
    cleaned = false;
    incident2Triggered = false;
    incident2Done = false;
    breathClickCount = 0;
    currentDepth = 0;
    phase = 'slider';
    breathFirstPass = true;

    // ── 获取 SVG 容器 ──
    svg = document.getElementById('app');
    if (!svg) { console.error('[SCENE_B4] 找不到 #app SVG'); return; }
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    // ★ 背景图
    (function(){
      var bgImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      bgImg.setAttribute('href', 'assets/images/backgrounds/bj/bg_08.png');
      bgImg.setAttribute('x', '0');
      bgImg.setAttribute('y', '0');
      bgImg.setAttribute('width', '1920');
      bgImg.setAttribute('height', '1080');
      bgImg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      svg.appendChild(bgImg);
    })();


    // ── 背景 ──
    const bg = _svgEl('rect', { x:0, y:0, width:W, height:H, fill:'#0a0e14' });
    svg.appendChild(bg);

    // ── 大脑表面（粉色椭圆 + 血管） ──
    const brainBg = _svgEl('ellipse', { cx: 960, cy: 460, rx: 520, ry: 360, fill:'#f0b8a8', opacity:'0.9' });
    svg.appendChild(brainBg);
    // 血管（搏动）
    for (let i = 0; i < 8; i++) {
      const x1 = 600 + Math.random() * 720;
      const y1 = 200 + Math.random() * 520;
      const x2 = x1 + (Math.random() * 200 - 100);
      const y2 = y1 + (Math.random() * 200 - 100);
      const v = _svgEl('line', {
        id: `b4vessel${i}`,
        x1, y1, x2, y2,
        stroke:'#c07060', 'stroke-width': 2 + Math.random() * 3,
        opacity: 0.6,
      });
      svg.appendChild(v);
      if (typeof gsap !== 'undefined') {
        gsap.to(`#b4vessel${i}`, {
          duration: 0.8 + Math.random() * 0.4,
          'stroke-width': 1 + Math.random() * 2,
          repeat: -1, yoyo: true,
          ease: 'sine.inOut',
          delay: Math.random() * 0.8,
        });
      }
    }

    // ── 电极（从顶部向下） ──
    const electrodeGroup = _svgEl('g', { id: 'electrodeGroup' });
    const electrodeShaft = _svgEl('line', {
      id: 'electrodeShaft',
      x1: 960, y1: 0, x2: 960, y2: 100 + currentDepth * 4,
      stroke:'#c8c8d8', 'stroke-width': 3,
    });
    const electrodeTip = _svgEl('circle', {
      id: 'electrodeTip',
      cx: 960, cy: 100 + currentDepth * 4,
      r: 6, fill:'#a0b8e8',
    });
    electrodeGroup.appendChild(electrodeShaft);
    electrodeGroup.appendChild(electrodeTip);
    svg.appendChild(electrodeGroup);

    // 更新电极位置函数（复用于 sliderMove）
    function updateElectrode(depth) {
      const tipY = 100 + depth * 3.8;
      electrodeShaft.setAttribute('y2', tipY);
      electrodeTip.setAttribute('cy', tipY);
    }
    // 覆写 _updateSliderUI 来同步电极
    const origUpdate = _updateSliderUI;

    // ── 滑杆（右侧竖向） ──
    const SLIDER_X = 1750, SLIDER_TOP = 200, SLIDER_H = 680;
    sliderTrackTop = SLIDER_TOP;
    sliderTrackHeight = SLIDER_H;

    const sliderBg = _svgEl('rect', {
      x: SLIDER_X - 8, y: SLIDER_TOP,
      width: 16, height: SLIDER_H,
      rx: 8, fill:'#2a3a4a',
    });
    const sliderFill = _svgEl('rect', {
      id: 'b4SliderFill',
      x: SLIDER_X - 8, y: SLIDER_TOP + SLIDER_H,
      width: 16, height: 0, rx: 8, fill:'#e87a7a',
    });
    sliderThumb = _svgEl('circle', {
      id: 'b4SliderThumb',
      cx: SLIDER_X, cy: SLIDER_TOP,
      r: 20, fill:'#c8d8f0', cursor:'ns-resize',
    });

    // 深度标签区间标记
    const markLow = _svgEl('text', {
      x: SLIDER_X + 30, y: SLIDER_TOP + (ELECTRODE_MIN / 100) * SLIDER_H,
      fill:'#e87a7a', 'font-size':16,
    });
    markLow.textContent = '40% ▶ 最浅安全值';
    const markHigh = _svgEl('text', {
      x: SLIDER_X + 30, y: SLIDER_TOP + (ELECTRODE_MAX / 100) * SLIDER_H,
      fill:'#f5c542', 'font-size':16,
    });
    markHigh.textContent = '85% ▶ 最深安全值';

    depthLabel = _svgEl('text', {
      id: 'b4DepthLabel',
      x: SLIDER_X - 80, y: SLIDER_TOP - 20,
      fill:'#e8e8f0', 'font-size': 22,
      'text-anchor': 'middle',
    });
    depthLabel.textContent = '深度: 0%';

    sliderGroup = _svgEl('g', { id: 'b4SliderGroup', cursor:'ns-resize' });
    sliderGroup.appendChild(sliderBg);
    sliderGroup.appendChild(sliderFill);
    sliderGroup.appendChild(markLow);
    sliderGroup.appendChild(markHigh);
    sliderGroup.appendChild(sliderThumb);
    sliderGroup.appendChild(depthLabel);
    // 注意：sliderGroup 不在这里 appendChild，等波形图之后再 append 到最后
    // 这样滑杆的 z-index 最高，不会被右下角波形图遮挡

    // 绑定滑杆事件（mouseup/touchend 绑在 document 上，防止拖出边界后卡住）
    sliderThumb.addEventListener('mousedown', _onSliderMouseDown);
    sliderThumb.addEventListener('touchstart', _onSliderTouchStart, { passive: false });
    document.addEventListener('mousemove', _onSliderMove);
    document.addEventListener('touchmove', _onSliderMove, { passive: false });
    document.addEventListener('mouseup', _onSliderUp);
    document.addEventListener('touchend', _onSliderUp);

    // 同步 updateElectrode 到 slider 移动
    document.addEventListener('mousemove', () => updateElectrode(currentDepth));
    document.addEventListener('touchmove', () => updateElectrode(currentDepth));

    // ── 波形图（Canvas，右下角） ──
    const foreignObj = document.createElementNS('http://www.w3.org/2000/svg', 'foreignObject');
    foreignObj.setAttribute('x', 1520);
    foreignObj.setAttribute('y', 780);
    foreignObj.setAttribute('width', 340);
    foreignObj.setAttribute('height', 200);
    waveCanvas = document.createElement('canvas');
    waveCanvas.id = 'b4WaveCanvas';
    waveCanvas.width = 320;
    waveCanvas.height = 160;
    waveCanvas.style.cssText = 'background:#0a1020; border: 1px solid #2a3a4a; border-radius: 4px; pointer-events: none;';
    foreignObj.appendChild(waveCanvas);
    svg.appendChild(foreignObj);
    waveCtx = waveCanvas.getContext('2d');
    _startWaveform();

    // ── 滑杆组放到最后（z-index 最高），防止被波形图遮挡 ──
    svg.appendChild(sliderGroup);

    // ── 波形图标签 ──
    const waveLabel = _svgEl('text', {
      x: 1690, y: 775,
      fill: '#8898a8', 'font-size': 18, 'text-anchor': 'middle',
    });
    waveLabel.textContent = '神经信号质量';
    svg.appendChild(waveLabel);

    // ── 医生画外音 ──
    doctorText = _svgEl('text', {
      id: 'b4DoctorText',
      x: 960, y: 900,
      fill:'#c8d8e8', 'font-size': 28,
      'text-anchor': 'middle',
      'font-style': 'italic',
    });
    doctorText.textContent = '医生："调整电极植入深度——找最佳信号位置。"';
    svg.appendChild(doctorText);

    // ── 提示文字 ──
    hint = _svgEl('text', {
      id: 'b4Hint',
      x: 960, y: 960,
      fill:'#f5f5e0', 'font-size': 26,
      'text-anchor': 'middle',
    });
    hint.textContent = '上下拖动右侧滑杆，调整电极深度至信号良好区（40%-85%）';
    svg.appendChild(hint);

    // ── 场景标题 ──
    const title = _svgEl('text', {
      x: 100, y: 80,
      fill:'#6878a8', 'font-size': 28,
      'font-style': 'italic',
    });
    title.textContent = '手术当天 08:45 — 电极植入';
    svg.appendChild(title);

    // ── 开篇科普文字（剧本要求） ──
    const introText = _svgEl('text', {
      x: 960, y: 130,
      fill:'rgba(200,216,232,0.85)', 'font-size': 24,
      'text-anchor': 'middle',
    });
    introText.textContent = '现在植入电极。会在运动皮层放16个电极点，每个比头发丝还细。你需要配合，我们找信号最好的位置。';
    svg.appendChild(introText);

    // ── 呼吸节奏游戏元素（初始隐藏） ──
    // 透明命中区（实心大圆，解决"圆最大时不好点击"的问题）
    breathHitArea = _svgEl('circle', {
      id: 'b4BreathHitArea',
      cx: 960, cy: 460,
      r: 120,  // 最大半径时的命中范围，覆盖整个呼吸动画区域
      fill: 'transparent',
      stroke: 'none',
      opacity: 0,
      cursor: 'pointer',
    });
    svg.appendChild(breathHitArea);

    breathCircle = _svgEl('circle', {
      id: 'b4BreathCircle',
      cx: 960, cy: 460,
      r: 30, fill:'none',
      stroke:'#a0c8f0', 'stroke-width': 6,
      opacity: 0, cursor: 'pointer',
    });
    svg.appendChild(breathCircle);

    const breathLabel = _svgEl('text', {
      id: 'b4BreathLabel',
      x: 960, y: 620,
      fill:'#a0c8f0', 'font-size': 24,
      'text-anchor': 'middle',
      opacity: 0,
    });
    breathLabel.textContent = '跟随节奏，圆最大时点击';
    svg.appendChild(breathLabel);
    // 呼吸标签随 breathCircle 同步显示
    const origAttr = breathCircle.setAttribute.bind(breathCircle);
    breathCircle.setAttribute = function(k, v) {
      origAttr(k, v);
      if (k === 'opacity') breathLabel.setAttribute('opacity', v);
    };

    // ── 校准进度圆弧 ──
    const circ = 2 * Math.PI * CALIBRATE_RADIUS;
    calibrateCircle = _svgEl('circle', {
      id: 'b4CalibrateCircle',
      cx: 960, cy: 460,
      r: CALIBRATE_RADIUS + 16,
      fill:'none', stroke:'#2a3a4a', 'stroke-width': 8,
      opacity: 0,
    });
    calibrateArc = _svgEl('circle', {
      id: 'b4CalibrateArc',
      cx: 960, cy: 460,
      r: CALIBRATE_RADIUS + 16,
      fill:'none', stroke:'#f5c542', 'stroke-width': 8,
      'stroke-dasharray': circ,
      'stroke-dashoffset': circ,
      'stroke-linecap': 'round',
      transform: 'rotate(-90 960 460)',
      opacity: 0,
    });
    svg.appendChild(calibrateCircle);
    svg.appendChild(calibrateArc);

    // 校准进度文字
    const calibrateText = _svgEl('text', {
      id: 'b4CalibrateText',
      x: 960, y: 475,
      fill:'#f5c542', 'font-size': 22,
      'text-anchor': 'middle',
      opacity: 0,
    });
    calibrateText.textContent = '0/4';
    svg.appendChild(calibrateText);
    // 同步更新
    const origUpdateArc = _updateCalibrateArc;
    _updateCalibrateArc = function() {
      origUpdateArc.call(this);
      calibrateText.textContent = `${breathClickCount}/${BREATH_CLICKS_NEEDED}`;
      calibrateText.setAttribute('opacity', calibrateArc.getAttribute('opacity'));
    };

    console.log('[SCENE_B4] enter — 电极植入场景已加载');
  }

  // ── 场景退出 ──────────────────────────────────────────────────────────
  function exit() {
    cleaned = true;
    if (waveRAF) { cancelAnimationFrame(waveRAF); waveRAF = null; }
    if (breathRAF) { cancelAnimationFrame(breathRAF); breathRAF = null; }
    if (incident2Timer) { clearTimeout(incident2Timer); incident2Timer = null; }
    if (breathTimeout) { clearTimeout(breathTimeout); breathTimeout = null; }
    if (typeof gsap !== 'undefined') {
      gsap.killTweensOf('#app');
      if (breathCircle) gsap.killTweensOf(breathCircle);
      for (let i = 0; i < 8; i++) gsap.killTweensOf(`#b4vessel${i}`);
    }
    console.log('[SCENE_B4] exit');
  }

  // ── 注册场景 ───────────────────────────────────────────────────────────
  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('B4', { enter, exit });
    console.log('[SCENE_B4] 已注册 — 手术·电极植入');
  }

  // ── 测试钩子 ──────────────────────────────────────────────────────────
  window.__B4_TEST__ = {
    /** 模拟滑杆拉到正确区间（60%），触发意外2 */
    simulateCorrectDepth: function () {
      if (phase !== 'slider') return false;
      currentDepth = 60;
      _updateSliderUI();
      _updateDoctorVoice(60);
      incident2Triggered = true;
      clearTimeout(incident2Timer);
      incident2Timer = setTimeout(_triggerIncident2, 600);
      return true;
    },
    /** 跳过抖动动画，直接进入呼吸游戏 */
    skipToBreathing: function () {
      clearTimeout(incident2Timer);
      if (typeof gsap !== 'undefined') gsap.killTweensOf('#app');
      currentDepth = 0;
      _showBreathingGame();
      return true;
    },
    /** 模拟 N 次正确节奏点击 */
    simulateBreathClicks: function (n = 4) {
      if (phase !== 'breathing') return false;
      for (let i = 0; i < n; i++) {
        breathClickCount = Math.min(breathClickCount + 1, BREATH_CLICKS_NEEDED);
        _updateCalibrateArc();
      }
      if (breathClickCount >= BREATH_CLICKS_NEEDED) _finishBreathing(true);
      return true;
    },
    getPhase: () => phase,
    getDepth: () => currentDepth,
    getBreathClicks: () => breathClickCount,
    isCleaned: () => cleaned,
  };
})();
