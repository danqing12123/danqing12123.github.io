/**
 * SCENE_B3.js — 手术日·开颅（高潮·上）
 *
 * Phase 2.3 — 全部6个子任务：
 *   2.3.1 钻头挖空骨窗动画（Canvas clearRect 圆形渐扩，约30秒自动）
 *   2.3.2 骨瓣拖拽移除（SVG 原生 Drag，snap 到侧边）
 *   2.3.3 意外1触发：出血量比预期多（画面闪红 + 警报声 Web Audio）
 *   2.3.4 快速点击止血交互（3个止血点，各需点5次）
 *   2.3.5 止血成功/失败判定（10秒时限，state.bleedingFixed）
 *   2.3.6 止血成功后生命体征图（SVG <path> GSAP 绘制心率曲线）
 *
 * 转场：止血完成（成功或超时失败）→ 自动转场 SCENE_B4
 */

(function () {
  'use strict';

  // ── 常量 ──────────────────────────────────────────────────────────────
  const W = 1920, H = 1080;
  const BONE_WINDOW_CX = 960, BONE_WINDOW_CY = 480;  // 骨窗圆心
  const BONE_WINDOW_R  = 120;                          // 最终半径（硬币大）
  const DRILL_DURATION = 30000;                        // 30秒挖空

  const BLEED_TIMEOUT  = 10000;  // 止血时限 10秒
  const CLICK_NEED     = 5;      // 每个止血点需点击次数

  // ── 模块级变量 ─────────────────────────────────────────────────────────
  let svg           = null;
  let canvas        = null;
  let ctx           = null;
  let audioCtx      = null;
  let drillTimer    = null;   // requestAnimationFrame handle
  let drillStart    = 0;
  let bleedTimer    = null;   // 止血倒计时 setTimeout
  let alarmOsc      = null;   // 警报音 oscillator
  let alarmGain     = null;
  let gsapTimelines = [];     // 所有 timeline，exit 时统一 kill
  let boneFlap      = null;   // 骨瓣 SVG element（拖拽目标）
  let isDragging    = false;
  let dragOffsetX   = 0, dragOffsetY = 0;
  let cleaned       = false;

  // ── enter ─────────────────────────────────────────────────────────────
  async function enter() {
    cleaned = false;
    svg = document.getElementById('app');
    if (!svg) return;
    while (svg.firstChild) svg.firstChild.remove();

    
    // ★ 背景图
    const bgImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    bgImg.setAttribute('href', 'assets/images/backgrounds/bj/bg_07.png');
    bgImg.setAttribute('x', 0);
    bgImg.setAttribute('y', 0);
    bgImg.setAttribute('width', 1920);
    bgImg.setAttribute('height', 1080);
    bgImg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.appendChild(bgImg);

  console.log('[SCENE_B3] 进入场景 — 开颅');

    // 0. 重置状态
    State.set('bleedingFixed', false);
    State.set('heartRate', 70);

    // 1. 背景（深灰医疗环境）
    _appendRect(0, 0, W, H, '#0d1017');

    // 2. 顶部文字提示
    _appendText(960, 80, '"现在要开一个硬币大小的骨窗。局麻下能感觉到震动和压力，但不会太痛。大概3分钟。"',
      { fontSize: 28, fill: 'rgba(255,255,255,0.75)', maxWidth: 1600 });

    // 3. 头顶视图 — 头部轮廓（椭圆 + 头皮层）
    _buildHeadTopView();

    // 4. 放置 Canvas 覆盖层（骨窗挖空用）
    _buildBoneCanvas();

    // 5. 启动钻头动画
    _startDrillAnimation();
  }

  // ── 构建头顶视图 ──────────────────────────────────────────────────────
  function _buildHeadTopView() {
    // 头皮（米色椭圆）
    const scalp = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    scalp.setAttribute('cx', BONE_WINDOW_CX);
    scalp.setAttribute('cy', BONE_WINDOW_CY);
    scalp.setAttribute('rx', 280);
    scalp.setAttribute('ry', 340);
    scalp.setAttribute('fill', '#c8a882');
    scalp.setAttribute('opacity', '0.6');
    svg.appendChild(scalp);

    // 骨骼层（半透明白色椭圆）
    const skull = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    skull.setAttribute('cx', BONE_WINDOW_CX);
    skull.setAttribute('cy', BONE_WINDOW_CY);
    skull.setAttribute('rx', 240);
    skull.setAttribute('ry', 300);
    skull.setAttribute('fill', 'none');
    skull.setAttribute('stroke', 'rgba(230,220,200,0.5)');
    skull.setAttribute('stroke-width', '18');
    svg.appendChild(skull);

    // 钻头位置标注（红色圆点）
    const drillMark = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    drillMark.setAttribute('cx', BONE_WINDOW_CX);
    drillMark.setAttribute('cy', BONE_WINDOW_CY);
    drillMark.setAttribute('r', BONE_WINDOW_R);
    drillMark.setAttribute('fill', 'none');
    drillMark.setAttribute('stroke', '#ff4444');
    drillMark.setAttribute('stroke-width', '3');
    drillMark.setAttribute('stroke-dasharray', '8 4');
    drillMark.setAttribute('opacity', '0.8');
    drillMark.id = 'drillMark';
    svg.appendChild(drillMark);

    // 钻头目标标注文字
    _appendText(BONE_WINDOW_CX, BONE_WINDOW_CY - BONE_WINDOW_R - 20, '骨窗位置',
      { fontSize: 22, fill: '#ff6666' });

    // 底部进度提示
    _appendText(960, H - 60, '钻头进行中… 请保持静止',
      { fontSize: 26, fill: 'rgba(255,255,255,0.5)', id: 'drillHint' });
  }

  // ── 构建骨窗 Canvas ────────────────────────────────────────────────────
  function _buildBoneCanvas() {
    // 骨瓣 SVG（圆形，浅黄色，初始覆盖骨窗位置）
    boneFlap = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    boneFlap.setAttribute('cx', BONE_WINDOW_CX);
    boneFlap.setAttribute('cy', BONE_WINDOW_CY);
    boneFlap.setAttribute('r', BONE_WINDOW_R);
    boneFlap.setAttribute('fill', '#e8d4a0');
    boneFlap.setAttribute('stroke', '#b8962a');
    boneFlap.setAttribute('stroke-width', '4');
    boneFlap.setAttribute('opacity', '0');  // 初始不可见，挖空后才显示
    boneFlap.id = 'boneFlap';
    boneFlap.style.cursor = 'grab';
    svg.appendChild(boneFlap);

    // 钻头中心十字准星（确保视觉对齐）
    const crosshair = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    crosshair.id = 'drillCrosshair';
    crosshair.setAttribute('opacity', '0.6');
    const chH = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    chH.setAttribute('x1', BONE_WINDOW_CX - 20); chH.setAttribute('y1', BONE_WINDOW_CY);
    chH.setAttribute('x2', BONE_WINDOW_CX + 20); chH.setAttribute('y2', BONE_WINDOW_CY);
    chH.setAttribute('stroke', '#ff6666'); chH.setAttribute('stroke-width', '2');
    const chV = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    chV.setAttribute('x1', BONE_WINDOW_CX); chV.setAttribute('y1', BONE_WINDOW_CY - 20);
    chV.setAttribute('x2', BONE_WINDOW_CX); chV.setAttribute('y2', BONE_WINDOW_CY + 20);
    chV.setAttribute('stroke', '#ff6666'); chV.setAttribute('stroke-width', '2');
    crosshair.appendChild(chH);
    crosshair.appendChild(chV);
    svg.appendChild(crosshair);

    // HTML Canvas 覆盖层（用于动态绘制骨窗挖空效果）
    canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;';
    canvas.id = 'boneCanvas';
    // 直接插入到 svg 前面（同层级），确保坐标系完全对齐
    const svgParent = svg.parentElement;
    if (svgParent) {
      svgParent.style.position = 'relative';
      svgParent.insertBefore(canvas, svg);
    } else {
      document.body.appendChild(canvas);
    }
    ctx = canvas.getContext('2d');

    // 初始状态：画一个完整骨窗遮盖（米色圆形）
    _drawBoneWindowState(0);
  }

  // ── 绘制骨窗状态（ratio: 0=完整, 1=挖空）───────────────────────────────
  function _drawBoneWindowState(ratio) {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);

    const currentR = BONE_WINDOW_R * ratio;
    if (ratio < 1) {
      // 画实心骨窗（未挖空部分）
      ctx.beginPath();
      ctx.arc(BONE_WINDOW_CX, BONE_WINDOW_CY, BONE_WINDOW_R, 0, Math.PI * 2);
      ctx.fillStyle = '#e0cfa0';
      ctx.fill();

      // 画已挖空区域（深色，显示大脑）
      if (ratio > 0) {
        ctx.beginPath();
        ctx.arc(BONE_WINDOW_CX, BONE_WINDOW_CY, currentR, 0, Math.PI * 2);
        ctx.fillStyle = '#1a0d0d';
        ctx.fill();
      }

      // 震动效果（钻头在运转时）
      if (ratio > 0 && ratio < 0.95) {
        const jitter = Math.sin(Date.now() / 50) * 2;
        ctx.beginPath();
        ctx.arc(BONE_WINDOW_CX + jitter, BONE_WINDOW_CY + jitter, currentR * 0.3, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(180,140,80,0.6)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }

  // ── 钻头动画 ──────────────────────────────────────────────────────────
  function _startDrillAnimation() {
    drillStart = performance.now();
    console.log('[SCENE_B3] 钻头动画开始（30秒）');

    // 播放钻头声（Web Audio 合成）
    _startDrillSound();

    function animate(now) {
      if (cleaned) return;
      const elapsed = now - drillStart;
      const ratio = Math.min(elapsed / DRILL_DURATION, 1);
      _drawBoneWindowState(ratio);

      if (ratio < 1) {
        drillTimer = requestAnimationFrame(animate);
      } else {
        // 挖空完成 → 显示骨瓣，提示拖拽
        _onDrillComplete();
      }
    }

    drillTimer = requestAnimationFrame(animate);
  }

  // ── 钻头完成 → 骨瓣可拖拽 ────────────────────────────────────────────
  function _onDrillComplete() {
    if (cleaned) return;
    console.log('[SCENE_B3] 骨窗挖空完成，骨瓣松动');

    // 停止钻头声
    _stopDrillSound();

    // 清空 Canvas 覆盖（只剩 SVG 骨瓣）
    ctx.clearRect(0, 0, W, H);

    // 骨瓣渐显
    gsap.to(boneFlap, { attr: { opacity: 1 }, duration: 0.8 });

    // 提示文字更新
    const hint = document.getElementById('drillHint');
    if (hint) {
      hint.textContent = '骨瓣已松动 — 拖拽骨瓣移开';
      gsap.to(hint, { attr: { opacity: 1 }, duration: 0.3 });
      // 闪烁提示
      const tl = gsap.timeline({ repeat: 3 });
      tl.to(hint, { attr: { opacity: 0.3 }, duration: 0.4 })
        .to(hint, { attr: { opacity: 1 }, duration: 0.4 });
      gsapTimelines.push(tl);
    }

    // 移除 drillMark
    const drillMark = document.getElementById('drillMark');
    if (drillMark) gsap.to(drillMark, { attr: { opacity: 0 }, duration: 0.5 });

    // 启动骨瓣拖拽
    _initBoneFlapDrag();
  }

  // ── 骨瓣拖拽 ──────────────────────────────────────────────────────────
  function _initBoneFlapDrag() {
    if (!boneFlap || cleaned) return;

    boneFlap.addEventListener('mousedown', _onBoneFlapDown);
    boneFlap.addEventListener('touchstart', _onBoneFlapTouchStart, { passive: false });
    svg.addEventListener('mousemove', _onBoneFlapMove);
    svg.addEventListener('mouseup',   _onBoneFlapUp);
    svg.addEventListener('touchmove', _onBoneFlapTouchMove, { passive: false });
    svg.addEventListener('touchend',  _onBoneFlapTouchEnd);
  }

  function _getSVGPoint(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top)  * scaleY,
    };
  }

  function _onBoneFlapDown(e) {
    e.preventDefault();
    isDragging = true;
    boneFlap.style.cursor = 'grabbing';
    const pt = _getSVGPoint(e.clientX, e.clientY);
    const cx = parseFloat(boneFlap.getAttribute('cx'));
    const cy = parseFloat(boneFlap.getAttribute('cy'));
    dragOffsetX = pt.x - cx;
    dragOffsetY = pt.y - cy;
  }

  function _onBoneFlapTouchStart(e) {
    e.preventDefault();
    if (e.touches.length === 0) return;
    isDragging = true;
    const touch = e.touches[0];
    const pt = _getSVGPoint(touch.clientX, touch.clientY);
    const cx = parseFloat(boneFlap.getAttribute('cx'));
    const cy = parseFloat(boneFlap.getAttribute('cy'));
    dragOffsetX = pt.x - cx;
    dragOffsetY = pt.y - cy;
  }

  function _onBoneFlapMove(e) {
    if (!isDragging || cleaned) return;
    const pt = _getSVGPoint(e.clientX, e.clientY);
    boneFlap.setAttribute('cx', pt.x - dragOffsetX);
    boneFlap.setAttribute('cy', pt.y - dragOffsetY);
    _checkBoneFlapSnap(pt.x - dragOffsetX);
  }

  function _onBoneFlapTouchMove(e) {
    e.preventDefault();
    if (!isDragging || cleaned || e.touches.length === 0) return;
    const touch = e.touches[0];
    const pt = _getSVGPoint(touch.clientX, touch.clientY);
    boneFlap.setAttribute('cx', pt.x - dragOffsetX);
    boneFlap.setAttribute('cy', pt.y - dragOffsetY);
    _checkBoneFlapSnap(pt.x - dragOffsetX);
  }

  function _onBoneFlapUp() {
    if (!isDragging) return;
    isDragging = false;
    boneFlap.style.cursor = 'grab';
    const cx = parseFloat(boneFlap.getAttribute('cx'));
    if (cx < 600 || cx > 1320) {
      _snapBoneFlap(cx < 960);
    }
  }

  function _onBoneFlapTouchEnd() {
    _onBoneFlapUp();
  }

  // snap 吸附到左或右侧
  function _checkBoneFlapSnap(cx) {
    if (cx < 500 || cx > 1420) {
      _snapBoneFlap(cx < 960);
    }
  }

  function _snapBoneFlap(toLeft) {
    if (cleaned) return;
    const targetX = toLeft ? 200 : 1720;
    gsap.to(boneFlap, {
      attr: { cx: targetX, cy: BONE_WINDOW_CY },
      duration: 0.4,
      ease: 'back.out(1.5)',
      onComplete: () => {
        if (!cleaned) _triggerBleedingIncident();
      }
    });
    // 移除事件监听
    boneFlap.removeEventListener('mousedown', _onBoneFlapDown);
    boneFlap.removeEventListener('touchstart', _onBoneFlapTouchStart);
    svg.removeEventListener('mousemove', _onBoneFlapMove);
    svg.removeEventListener('mouseup',   _onBoneFlapUp);
    svg.removeEventListener('touchmove', _onBoneFlapTouchMove);
    svg.removeEventListener('touchend',  _onBoneFlapTouchEnd);
  }

  // ── 意外1：出血量比预期多 ──────────────────────────────────────────────
  function _triggerBleedingIncident() {
    if (cleaned) return;
    console.log('[SCENE_B3] 意外1触发 — 出血量比预期多');

    // 画面闪红（SVG 全屏红色覆盖层）
    const redOverlay = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    redOverlay.setAttribute('x', 0);
    redOverlay.setAttribute('y', 0);
    redOverlay.setAttribute('width', W);
    redOverlay.setAttribute('height', H);
    redOverlay.setAttribute('fill', '#ff0000');
    redOverlay.setAttribute('opacity', '0');
    redOverlay.id = 'redOverlay';
    svg.appendChild(redOverlay);

    // 闪红动画（3次）
    const flashTl = gsap.timeline({
      onComplete: () => {
        gsap.to(redOverlay, { attr: { opacity: 0.25 }, duration: 0.5 }); // 保持低透明红
      }
    });
    flashTl
      .to(redOverlay, { attr: { opacity: 0.8 }, duration: 0.12 })
      .to(redOverlay, { attr: { opacity: 0.1 }, duration: 0.15 })
      .to(redOverlay, { attr: { opacity: 0.7 }, duration: 0.12 })
      .to(redOverlay, { attr: { opacity: 0.1 }, duration: 0.15 })
      .to(redOverlay, { attr: { opacity: 0.6 }, duration: 0.12 })
      .to(redOverlay, { attr: { opacity: 0.15 }, duration: 0.2 });
    gsapTimelines.push(flashTl);

    // 警报声（Web Audio 高频正弦波）
    _startAlarmSound();

    // 医生画外音文字
    _appendText(960, 200, '止血钳！压迫止血！',
      { fontSize: 48, fill: '#ff3333', id: 'doctorVoice', bold: true });
    const voiceEl = document.getElementById('doctorVoice');
    if (voiceEl) {
      gsap.fromTo(voiceEl, { attr: { opacity: 0 } }, { attr: { opacity: 1 }, duration: 0.3 });
    }

    // 2秒后进入止血交互
    setTimeout(() => {
      if (!cleaned) _startHemostasisInteraction();
    }, 2000);
  }

  // ── 止血交互 ───────────────────────────────────────────────────────────
  let hemoPoints        = [];   // 止血点数据 [{el, clicks, svgEl}, ...]
  let hemoProgress      = 0;    // 止血进度（0~3点完成）
  let hemoIntervalId    = null; // 倒计时更新
  let hemoTimerStart    = 0;

  function _startHemostasisInteraction() {
    if (cleaned) return;
    console.log('[SCENE_B3] 止血交互开始，10秒内完成3个止血点');

    // 更新提示
    const hint = document.getElementById('drillHint');
    if (hint) hint.textContent = '快速点击止血点！（每个点击5次）';

    // 清除医生画外音
    const voiceEl = document.getElementById('doctorVoice');
    if (voiceEl) gsap.to(voiceEl, { attr: { opacity: 0 }, duration: 0.3 });

    // 生成3个止血点（骨窗边缘随机角度）
    hemoPoints = [];
    hemoProgress = 0;
    const angles = [Math.PI * 0.1, Math.PI * 0.7, Math.PI * 1.4];
    angles.forEach((angle, i) => {
      const cx = BONE_WINDOW_CX + Math.cos(angle) * (BONE_WINDOW_R + 15);
      const cy = BONE_WINDOW_CY + Math.sin(angle) * (BONE_WINDOW_R + 15);

      // 止血点圆圈（红色脉冲）
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', cx);
      circle.setAttribute('cy', cy);
      circle.setAttribute('r', 35);
      circle.setAttribute('fill', 'rgba(255,50,50,0.7)');
      circle.setAttribute('stroke', '#ff0000');
      circle.setAttribute('stroke-width', '3');
      circle.style.cursor = 'crosshair';
      circle.id = `hemo_${i}`;
      svg.appendChild(circle);

      // 脉冲动画
      const pulseTl = gsap.timeline({ repeat: -1 });
      pulseTl
        .to(circle, { attr: { r: 45 }, duration: 0.4 })
        .to(circle, { attr: { r: 35 }, duration: 0.4 });
      gsapTimelines.push(pulseTl);

      // 进度文字（1/5 等）
      const countText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      countText.setAttribute('x', cx);
      countText.setAttribute('y', cy);
      countText.setAttribute('text-anchor', 'middle');
      countText.setAttribute('dominant-baseline', 'middle');
      countText.setAttribute('fill', '#fff');
      countText.setAttribute('font-size', '20');
      countText.setAttribute('font-family', 'Noto Sans SC, sans-serif');
      countText.setAttribute('pointer-events', 'none');
      countText.textContent = `0/${CLICK_NEED}`;
      countText.id = `hemo_count_${i}`;
      svg.appendChild(countText);

      const pointData = { cx, cy, clicks: 0, svgEl: circle, countEl: countText, done: false };
      hemoPoints.push(pointData);

      // 点击事件
      circle.addEventListener('click', () => _onHemoPointClick(i));
      circle.addEventListener('touchend', (e) => {
        e.preventDefault();
        _onHemoPointClick(i);
      });
    });

    // ── 点击空白区域检测（"按偏了"） ──
    let missCount = 0;
    svg.addEventListener('click', (e) => {
      if (cleaned) return;
      // 判断点击是否在某个止血点上
      const svgPoint = _getSVGPoint(e.clientX, e.clientY);
      let hitHemoPoint = false;
      for (const pt of hemoPoints) {
        const dx = svgPoint.x - pt.cx;
        const dy = svgPoint.y - pt.cy;
        if (Math.sqrt(dx * dx + dy * dy) <= pt.svgEl.getAttribute('r') * 1.2) {
          hitHemoPoint = true;
          break;
        }
      }
      if (!hitHemoPoint) {
        missCount++;
        // 红色扩散
        const flash = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        flash.setAttribute('x', 0);
        flash.setAttribute('y', 0);
        flash.setAttribute('width', W);
        flash.setAttribute('height', H);
        flash.setAttribute('fill', `rgba(255,20,20,${0.08 + missCount * 0.02})`);
        flash.setAttribute('pointer-events', 'none');
        svg.appendChild(flash);
        gsap.to(flash, { attr: { opacity: 0 }, duration: 0.8, onComplete: () => flash.remove() });

        // 文字提示
        const missText = _appendText(960, 280, '按偏了，血喷更多！',
          { fontSize: 36, fill: '#ff4444', id: `missText_${missCount}`, bold: true });
        gsap.fromTo(missText, { attr: { opacity: 0 } }, { attr: { opacity: 1 }, duration: 0.2 });
        gsap.to(missText, { attr: { opacity: 0 }, duration: 0.5, delay: 1.2,
          onComplete: () => { const el = document.getElementById(`missText_${missCount}`); if (el) el.remove(); } });

        // 心率和惩罚
        State.set('heartRate', Math.min(140, State.get('heartRate') + 5));
      }
    });

    // 倒计时显示
    _appendText(960, H - 120, '剩余时间：10.0s',
      { fontSize: 30, fill: '#ffaa00', id: 'hemoTimer' });

    // 10秒倒计时
    hemoTimerStart = Date.now();
    hemoIntervalId = setInterval(() => {
      if (cleaned) { clearInterval(hemoIntervalId); return; }
      const elapsed = Date.now() - hemoTimerStart;
      const remain = Math.max(0, (BLEED_TIMEOUT - elapsed) / 1000).toFixed(1);
      const timerEl = document.getElementById('hemoTimer');
      if (timerEl) timerEl.textContent = `剩余时间：${remain}s`;
      if (elapsed >= BLEED_TIMEOUT) {
        clearInterval(hemoIntervalId);
        _onHemoTimeout();
      }
    }, 100);

    // 备份：setTimeout 10秒超时
    bleedTimer = setTimeout(() => {
      if (!cleaned) _onHemoTimeout();
    }, BLEED_TIMEOUT);
  }

  function _onHemoPointClick(idx) {
    if (cleaned) return;
    const pt = hemoPoints[idx];
    if (pt.done) return;

    pt.clicks++;
    const countEl = document.getElementById(`hemo_count_${idx}`);
    if (countEl) countEl.textContent = `${pt.clicks}/${CLICK_NEED}`;

    // 点击反馈（brief scale）
    gsap.fromTo(pt.svgEl,
      { attr: { r: 50 } },
      { attr: { r: 35 }, duration: 0.15 }
    );

    if (pt.clicks >= CLICK_NEED) {
      pt.done = true;
      hemoProgress++;

      // 变绿：止血点"压住"了
      gsap.to(pt.svgEl, { attr: { fill: 'rgba(50,200,80,0.8)', stroke: '#00cc44' }, duration: 0.3 });
      if (countEl) {
        countEl.textContent = '✓';
        countEl.setAttribute('fill', '#00ff66');
      }

      console.log(`[SCENE_B3] 止血点 ${idx + 1} 完成 (${hemoProgress}/3)`);

      if (hemoProgress >= 3) {
        clearInterval(hemoIntervalId);
        clearTimeout(bleedTimer);
        _onHemoSuccess();
      }
    }
  }

  function _onHemoTimeout() {
    if (cleaned) return;
    console.log('[SCENE_B3] 止血超时 — bleedingFixed = false');
    State.set('bleedingFixed', false);
    State.set('heartRate', 115);  // 持续高危

    // 移除止血点和倒计时
    _cleanHemoElements();

    // 医生画外音
    const failText = _appendText(960, 200, '先压迫，继续手术。',
      { fontSize: 42, fill: '#ffaa44', id: 'failVoice' });
    gsap.fromTo(failText, { attr: { opacity: 0 } }, { attr: { opacity: 1 }, duration: 0.4 });

    // 停止警报声
    _stopAlarmSound();

    // 2秒后转场 B4
    setTimeout(() => {
      if (!cleaned) _transitionToB4();
    }, 2000);
  }

  function _onHemoSuccess() {
    if (cleaned) return;
    console.log('[SCENE_B3] 止血成功 — bleedingFixed = true');
    State.set('bleedingFixed', true);
    State.set('heartRate', 95);   // 升高但稳定

    // 停止警报声
    _stopAlarmSound();

    // 清除止血点
    _cleanHemoElements();

    // 红色覆盖层淡出
    const redOverlay = document.getElementById('redOverlay');
    if (redOverlay) gsap.to(redOverlay, { attr: { opacity: 0 }, duration: 1.0 });

    // 成功提示
    _appendText(960, 200, '止血成功！',
      { fontSize: 46, fill: '#00ff88', id: 'successVoice', bold: true });
    const successEl = document.getElementById('successVoice');
    if (successEl) gsap.fromTo(successEl, { attr: { opacity: 0 } }, { attr: { opacity: 1 }, duration: 0.4 });

    // 生命体征图（右下角小窗）
    _showVitalSigns();

    // 3秒后转场 B4
    setTimeout(() => {
      if (!cleaned) _transitionToB4();
    }, 3000);
  }

  // ── 生命体征图（SVG 心率曲线）─────────────────────────────────────────
  function _showVitalSigns() {
    if (cleaned) return;
    // 右下角小窗背景
    const panelBg = _appendRect(W - 320, H - 200, 300, 160, 'rgba(0,20,40,0.85)');
    panelBg.setAttribute('rx', '8');

    // 边框
    const panelBorder = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    panelBorder.setAttribute('x', W - 320);
    panelBorder.setAttribute('y', H - 200);
    panelBorder.setAttribute('width', 300);
    panelBorder.setAttribute('height', 160);
    panelBorder.setAttribute('rx', '8');
    panelBorder.setAttribute('fill', 'none');
    panelBorder.setAttribute('stroke', '#00cc88');
    panelBorder.setAttribute('stroke-width', '2');
    svg.appendChild(panelBorder);

    // 标题
    _appendText(W - 170, H - 182, '♥ 生命体征',
      { fontSize: 20, fill: '#00cc88' });

    // 心率数值（升高）
    _appendText(W - 170, H - 155, '心率：95 bpm  ↑',
      { fontSize: 18, fill: '#ffaa00' });

    // 心率波形（SVG path 动画绘制）
    const heartRatePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    heartRatePath.setAttribute('fill', 'none');
    heartRatePath.setAttribute('stroke', '#00ff88');
    heartRatePath.setAttribute('stroke-width', '2');
    heartRatePath.id = 'heartRatePath';

    // 生成心率波形点（升高心率：95bpm，更密集的峰）
    const pathX0 = W - 310;
    const pathY0 = H - 100;
    const pathW  = 280;
    let d = `M ${pathX0} ${pathY0}`;
    // 约3个心跳周期（升高心率）
    const beats = 3;
    const beatW = pathW / beats;
    for (let b = 0; b < beats; b++) {
      const bx = pathX0 + b * beatW;
      d += ` L ${bx + beatW * 0.1} ${pathY0}`;
      d += ` L ${bx + beatW * 0.2} ${pathY0 - 30}`;
      d += ` L ${bx + beatW * 0.25} ${pathY0 + 18}`;
      d += ` L ${bx + beatW * 0.3} ${pathY0}`;
      d += ` L ${bx + beatW * 1.0} ${pathY0}`;
    }
    heartRatePath.setAttribute('d', d);
    heartRatePath.setAttribute('opacity', '0');
    svg.appendChild(heartRatePath);

    // 波形从左到右绘制（stroke-dasharray 动画）
    const pathLen = heartRatePath.getTotalLength ? heartRatePath.getTotalLength() : 500;
    heartRatePath.setAttribute('stroke-dasharray', pathLen);
    heartRatePath.setAttribute('stroke-dashoffset', pathLen);
    const drawTl = gsap.timeline();
    drawTl
      .to(heartRatePath, { attr: { opacity: 1 }, duration: 0.1 })
      .to(heartRatePath, { attr: { 'stroke-dashoffset': 0 }, duration: 1.5, ease: 'none' });
    gsapTimelines.push(drawTl);
  }

  // ── 转场 B4 ───────────────────────────────────────────────────────────
  function _transitionToB4() {
    if (cleaned) return;
    console.log('[SCENE_B3] 转场 → SCENE_B4');
    SceneManager.goToScene('B4');
  }

  // ── 音频：钻头声 ──────────────────────────────────────────────────────
  let drillOsc = null, drillGain = null;

  function _startDrillSound() {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      // 钻头：高频振动（混合白噪声 + 锯齿波）
      drillOsc  = audioCtx.createOscillator();
      drillGain = audioCtx.createGain();
      drillOsc.type = 'sawtooth';
      drillOsc.frequency.value = 220;
      drillGain.gain.value = 0.12;
      drillOsc.connect(drillGain);
      drillGain.connect(audioCtx.destination);
      drillOsc.start();

      // 白噪声（钻头摩擦感）
      const bufferSize = audioCtx.sampleRate * 2;
      const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noiseSource = audioCtx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;
      const noiseFilter = audioCtx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 1800;
      noiseFilter.Q.value = 0.5;
      const noiseGain = audioCtx.createGain();
      noiseGain.gain.value = 0.08;
      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(audioCtx.destination);
      noiseSource.start();
    } catch (e) {
      console.warn('[SCENE_B3] Web Audio 初始化失败:', e);
    }
  }

  function _stopDrillSound() {
    try {
      if (drillOsc) { drillOsc.stop(); drillOsc = null; }
    } catch(e) {}
  }

  // ── 音频：警报声 ──────────────────────────────────────────────────────
  function _startAlarmSound() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      alarmOsc  = audioCtx.createOscillator();
      alarmGain = audioCtx.createGain();
      alarmOsc.type = 'sine';
      alarmOsc.frequency.value = 880;  // 高频警报
      alarmGain.gain.value = 0;
      alarmOsc.connect(alarmGain);
      alarmGain.connect(audioCtx.destination);
      alarmOsc.start();
      // 警报节奏（0.5秒间隔）
      let beepOn = true;
      const beepInterval = setInterval(() => {
        if (cleaned || !alarmGain) { clearInterval(beepInterval); return; }
        alarmGain.gain.value = beepOn ? 0.2 : 0;
        beepOn = !beepOn;
      }, 500);
    } catch(e) {}
  }

  function _stopAlarmSound() {
    try {
      if (alarmGain) alarmGain.gain.value = 0;
      if (alarmOsc)  { alarmOsc.stop(); alarmOsc = null; }
    } catch(e) {}
  }

  // ── 清理止血点元素 ────────────────────────────────────────────────────
  function _cleanHemoElements() {
    clearInterval(hemoIntervalId);
    hemoPoints.forEach((pt, i) => {
      const el = document.getElementById(`hemo_${i}`);
      if (el) el.remove();
      const ct = document.getElementById(`hemo_count_${i}`);
      if (ct) ct.remove();
    });
    const timerEl = document.getElementById('hemoTimer');
    if (timerEl) timerEl.remove();
  }

  // ── exit ──────────────────────────────────────────────────────────────
  async function exit() {
    cleaned = true;
    console.log('[SCENE_B3] 退出场景，清理资源');

    // 取消动画帧
    if (drillTimer) { cancelAnimationFrame(drillTimer); drillTimer = null; }

    // kill 所有 GSAP timeline
    gsapTimelines.forEach(tl => { try { tl.kill(); } catch(e) {} });
    gsapTimelines = [];
    gsap.killTweensOf('*');

    // 停止所有音频
    _stopDrillSound();
    _stopAlarmSound();
    try { if (audioCtx) { audioCtx.close(); audioCtx = null; } } catch(e) {}

    // 清理 Canvas
    if (canvas) { canvas.remove(); canvas = null; ctx = null; }

    // 清理计时器
    clearInterval(hemoIntervalId);
    clearTimeout(bleedTimer);

    // 移除骨瓣拖拽事件
    if (boneFlap) {
      boneFlap.removeEventListener('mousedown', _onBoneFlapDown);
      boneFlap.removeEventListener('touchstart', _onBoneFlapTouchStart);
    }
    if (svg) {
      svg.removeEventListener('mousemove', _onBoneFlapMove);
      svg.removeEventListener('mouseup',   _onBoneFlapUp);
      svg.removeEventListener('touchmove', _onBoneFlapTouchMove);
      svg.removeEventListener('touchend',  _onBoneFlapTouchEnd);
    }
  }

  // ── 辅助函数 ───────────────────────────────────────────────────────────
  function _appendRect(x, y, w, h, fill) {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', x);
    rect.setAttribute('y', y);
    rect.setAttribute('width', w);
    rect.setAttribute('height', h);
    rect.setAttribute('fill', fill);
    svg.appendChild(rect);
    return rect;
  }

  function _appendText(x, y, text, opts = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    el.setAttribute('x', x);
    el.setAttribute('y', y);
    el.setAttribute('text-anchor', 'middle');
    el.setAttribute('dominant-baseline', 'middle');
    el.setAttribute('fill', opts.fill || 'rgba(255,255,255,0.8)');
    el.setAttribute('font-size', opts.fontSize || 28);
    el.setAttribute('font-family', 'Noto Sans SC, sans-serif');
    if (opts.bold) el.setAttribute('font-weight', 'bold');
    if (opts.id) el.id = opts.id;
    el.textContent = text;
    svg.appendChild(el);
    return el;
  }

  // ── 注册场景 ───────────────────────────────────────────────────────────
  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('B3', { enter, exit });
    console.log('[SCENE_B3] 已注册 — 手术日·开颅');
  }

  // ── 测试钩子（仅 test 环境使用，暴露内部函数供验收脚本调用）──────────
  window.__B3_TEST__ = {
    simulateDrillComplete: function() {
      // 停止 RAF
      if (drillTimer) { cancelAnimationFrame(drillTimer); drillTimer = null; }
      _stopDrillSound();
      if (ctx) ctx.clearRect(0, 0, W, H);
      if (boneFlap) {
        boneFlap.setAttribute('opacity', '1');
        boneFlap.style.cursor = 'grab';
      }
      const hint = document.getElementById('drillHint');
      if (hint) hint.textContent = '骨瓣已松动 — 拖拽骨瓣移开';
      // 绑定拖拽
      _initBoneFlapDrag();
      console.log('[B3_TEST] simulateDrillComplete');
    },
    simulateBoneFlapRemoved: function() {
      // 停止拖拽绑定，直接 snap 到左侧
      if (boneFlap) {
        boneFlap.removeEventListener('mousedown', _onBoneFlapDown);
        boneFlap.removeEventListener('touchstart', _onBoneFlapTouchStart);
      }
      if (svg) {
        svg.removeEventListener('mousemove', _onBoneFlapMove);
        svg.removeEventListener('mouseup',   _onBoneFlapUp);
      }
      if (boneFlap) {
        boneFlap.setAttribute('cx', 200);
      }
      _triggerBleedingIncident();
      console.log('[B3_TEST] simulateBoneFlapRemoved → triggerBleedingIncident');
    },
    isClean: () => cleaned,
  };
})();;
