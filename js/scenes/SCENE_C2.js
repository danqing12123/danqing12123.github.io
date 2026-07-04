// -*- coding: utf-8 -*-
/**
 * SCENE_C2.js — 康复蒙太奇（时间轴滑动）
 *
 * 子任务：
 *  3.2.1 SVG 时间轴滑杆（line + circle）
 *  3.2.2 第21天节点：信号漂移校准（滑杆微调增益）
 *  3.2.3 第45天节点：握力控制（滑杆，太大捏碎/太小拿不住）
 *  3.2.4 第60天节点：信号丢失（黑暗时刻，纯观赏）
 *  3.2.5 伏笔回收（B5 boneFragmentRemoved / B3 bleedingFixed）
 *  3.2.6 第90天节点：面临选择（选A再手术 / 选B接受现状）
 *  3.2.7 操作质量影响隐式分支（operationQuality → 医生语气）
 */
(function () {
  'use strict';

  // ── 常量 ────────────────────────────────────────────────────────────────
  const W = 1920, H = 1080;
  const NODES = [
    { day: 7,  label: '第7天',  event: '第一次意念动手指',    nodeId: 'day7' },
    { day: 21, label: '第21天', event: '信号漂移校准',         nodeId: 'day21' },
    { day: 45, label: '第45天', event: '拿杯子',               nodeId: 'day45' },
    { day: 60, label: '第60天', event: '信号丢失',             nodeId: 'day60' },
    { day: 90, label: '第90天', event: '面临选择',             nodeId: 'day90' },
  ];
  const TIMELINE_Y = 100;
  const TIMELINE_X1 = 200, TIMELINE_X2 = 1720;
  const TIMELINE_LENGTH = TIMELINE_X2 - TIMELINE_X1;
  const CALIBRATE_GAIN_MIN = 30, CALIBRATE_GAIN_MAX = 80;
  const GRIP_MIN = 40, GRIP_MAX = 60;
  const CALIBRATE_STABLE_MS = 3000;

  // ── 场景内部状态 ──────────────────────────────────────────────────────
  let svg = null;
  let cleaned = false;
  let currentNode = null;      // 当前活跃节点
  let timelineThumb = null;
  let timelineProgress = 0;    // 0-100 (节点索引×25)

  // 节点状态
  let day21Done = false, day45Done = false;
  let day60Triggered = false;
  let calibrateTimer = null;
  let gripTimer = null;
  let currentGain = 50, currentGrip = 50;
  let inCalibration = false, inGrip = false;

  // ── 辅助 ────────────────────────────────────────────────────────────────
  function _svgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  function _getNodeX(index) {
    return TIMELINE_X1 + (TIMELINE_LENGTH / (NODES.length - 1)) * index;
  }

  // ── 时间轴构建 ──────────────────────────────────────────────────────────
  function _buildTimeline() {
    // 时间轴线
    svg.appendChild(_svgEl('line', {
      x1: TIMELINE_X1, y1: TIMELINE_Y,
      x2: TIMELINE_X2, y2: TIMELINE_Y,
      stroke: '#3a4a6a', 'stroke-width': 4,
    }));

    // 时间轴节点
    NODES.forEach((node, i) => {
      const cx = _getNodeX(i);
      const group = _svgEl('g', { id: node.nodeId, cursor: 'pointer' });

      // 节点圆
      const circle = _svgEl('circle', {
        cx, cy: TIMELINE_Y, r: 16,
        fill: '#1a2a3a', stroke: '#5a7a9a', 'stroke-width': 3,
      });
      group.appendChild(circle);

      // 天数标签
      const label = _svgEl('text', {
        x: cx, y: TIMELINE_Y - 30,
        fill: '#8898b8', 'font-size': 18,
        'text-anchor': 'middle',
      });
      label.textContent = node.label;
      group.appendChild(label);

      // 事件名
      const event = _svgEl('text', {
        x: cx, y: TIMELINE_Y + 40,
        fill: '#6a7a8a', 'font-size': 14,
        'text-anchor': 'middle',
      });
      event.textContent = node.event;
      group.appendChild(event);

      // 点击事件
      group.addEventListener('click', () => _activateNode(i));
      group.addEventListener('touchend', (e) => { e.preventDefault(); _activateNode(i); });

      svg.appendChild(group);
    });

    // 滑杆 thumb
    timelineThumb = _svgEl('circle', {
      id: 'c2-timeline-thumb',
      cx: _getNodeX(0), cy: TIMELINE_Y,
      r: 20, fill: '#c8d8f0',
      stroke: '#e8e8f0', 'stroke-width': 4,
      cursor: 'pointer',
    });
    svg.appendChild(timelineThumb);

    // 拖拽事件（mouseup/touchend 绑在 document 上，防止拖出边界后卡住）
    timelineThumb.addEventListener('mousedown', _onTimelineMouseDown);
    timelineThumb.addEventListener('touchstart', _onTimelineTouchStart, { passive: false });
    document.addEventListener('mousemove', _onTimelineMove);
    document.addEventListener('touchmove', _onTimelineMove, { passive: false });
    document.addEventListener('mouseup', _onTimelineUp);
    document.addEventListener('touchend', _onTimelineUp);
  }

  let timelineDragging = false;
  function _onTimelineMouseDown(e) { timelineDragging = true; e.preventDefault(); e.stopPropagation(); }
  function _onTimelineTouchStart(e) { timelineDragging = true; e.preventDefault(); e.stopPropagation(); }
  function _onTimelineMove(e) {
    if (!timelineDragging || cleaned) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const rect = svg.getBoundingClientRect();
    const scaleX = W / rect.width;
    const svgX = (clientX - rect.left) * scaleX;
    const clampedX = Math.max(TIMELINE_X1, Math.min(TIMELINE_X2, svgX));
    timelineThumb.setAttribute('cx', clampedX);

    // 判断最近节点
    let closest = 0, minDist = Infinity;
    NODES.forEach((_, i) => {
      const dist = Math.abs(clampedX - _getNodeX(i));
      if (dist < minDist) { minDist = dist; closest = i; }
    });
    if (closest !== currentNode) _activateNode(closest);
  }
  function _onTimelineUp() { timelineDragging = false; }

  // ── 节点激活 ──────────────────────────────────────────────────────────
  function _activateNode(index) {
    if (cleaned) return;
    if (index === currentNode) return;

    // 门控：第60天必须等21+45完成后才能访问
    if (index === 3 && (!day21Done || !day45Done)) {
      _showGateHint('还需要先完成第21天校准' + (!day45Done ? '和第45天拿杯子' : ''));
      return;
    }
    // 第90天必须等21+45完成后才能访问
    if (index === 4 && (!day21Done || !day45Done)) {
      _showGateHint('还需要先完成第21天校准' + (!day45Done ? '和第45天拿杯子' : ''));
      return;
    }

    currentNode = index;
    const cx = _getNodeX(index);
    if (timelineThumb) {
      gsap.to(timelineThumb, { attr: { cx }, duration: 0.3, ease: 'power2.out' });
    }

    // 高亮当前节点
    NODES.forEach((_, i) => {
      const g = document.getElementById(NODES[i].nodeId);
      if (!g) return;
      const c = g.querySelector('circle');
      if (!c) return;
      c.setAttribute('fill', i === index ? '#4a8aea' : '#1a2a3a');
    });

    // 清理上一节点状态
    _cleanNodeState();
    _renderNodeContent(index);
  }

  function _cleanNodeState() {
    clearTimeout(calibrateTimer);
    clearTimeout(gripTimer);
    inCalibration = false;
    inGrip = false;
    // 清除内容区
    const content = document.getElementById('c2-content');
    if (content) {
      while (content.firstChild) content.removeChild(content.firstChild);
    }
  }

  // ── 节点内容渲染 ──────────────────────────────────────────────────────
  function _renderNodeContent(index) {
    const content = document.getElementById('c2-content');
    if (!content) return;

    switch (index) {
      case 0: _renderDay7(content); break;
      case 1: _renderDay21(content); break;
      case 2: _renderDay45(content); break;
      case 3: _renderDay60(content); break;
      case 4: _renderDay90(content); break;
    }
  }

  // ── Day 7: 回放（纯展示） ─────────────────────────────────────────────
  function _renderDay7(content) {
    const t = _svgEl('text', {
      x: 960, y: 540,
      fill: '#c8b89a', 'font-size': 28,
      'text-anchor': 'middle',
    });
    t.textContent = '手术完第7天，第一次用"想"动了手指。';
    content.appendChild(t);

    const sub = _svgEl('text', {
      x: 960, y: 590,
      fill: '#7a7060', 'font-size': 20,
      'text-anchor': 'middle',
    });
    const words = (typeof State !== 'undefined') ? State.get('firstSuccessWords') : '';
    sub.textContent = words ? `他说："${words}"` : '他说："我能动了"';
    content.appendChild(sub);
  }

  // ── Day 21: 信号漂移校准（滑杆微调增益） ──────────────────────────────
  function _renderDay21(content) {
    inCalibration = true;
    currentGain = 50;

    // 伏笔回收：骨窗问题 → 难度提示
    const boneBad = (typeof State !== 'undefined') && State.get('boneFragmentRemoved') === false;

    const title = _svgEl('text', {
      x: 960, y: 300, fill: '#c8d8e8', 'font-size': 26,
      'text-anchor': 'middle',
    });
    title.textContent = '信号漂移校准 — 调整电极增益';
    content.appendChild(title);

    if (boneBad) {
      const warning = _svgEl('text', {
        x: 960, y: 340, fill: '#e8a060', 'font-size': 18,
        'text-anchor': 'middle',
      });
      warning.textContent = '⚠️ 上次手术碎骨未清理，信号基线不稳定';
      content.appendChild(warning);
    }

    // 机械手（简化）
    const hand = _svgEl('path', {
      id: 'c2-hand-day21',
      d: 'M 960,500 L 960,420',
      fill: 'none', stroke: '#8898b8', 'stroke-width': 8,
      'stroke-linecap': 'round',
    });
    content.appendChild(hand);

    // 状态文字
    const statusText = _svgEl('text', {
      id: 'c2-gain-status',
      x: 960, y: 640, fill: '#8898a8', 'font-size': 22,
      'text-anchor': 'middle',
    });
    statusText.textContent = '调整增益...';
    content.appendChild(statusText);

    // 增益值
    const gainText = _svgEl('text', {
      id: 'c2-gain-value',
      x: 960, y: 680, fill: '#c8d8e8', 'font-size': 32,
      'text-anchor': 'middle',
    });
    gainText.textContent = '增益: 50%';
    content.appendChild(gainText);

    // 滑杆
    _buildGainSlider(content, 'c2-gain-slider', _onGainChange, _onGainRelease);
  }

  function _buildGainSlider(parent, id, onChange, onRelease) {
    const SLIDER_X = 1600, SLIDER_TOP = 350, SLIDER_H = 400;
    const group = _svgEl('g', { id });

    // 轨道
    group.appendChild(_svgEl('rect', {
      x: SLIDER_X - 6, y: SLIDER_TOP, width: 12, height: SLIDER_H,
      rx: 6, fill: '#2a3a4a',
    }));

    // 安全区间标记
    group.appendChild(_svgEl('rect', {
      x: SLIDER_X - 6,
      y: SLIDER_TOP + (1 - CALIBRATE_GAIN_MAX / 100) * SLIDER_H,
      width: 12,
      height: ((CALIBRATE_GAIN_MAX - CALIBRATE_GAIN_MIN) / 100) * SLIDER_H,
      rx: 6, fill: 'rgba(80,200,80,0.15)',
    }));

    // thumb
    const thumb = _svgEl('circle', {
      id: `${id}-thumb`,
      cx: SLIDER_X, cy: SLIDER_TOP + SLIDER_H / 2,
      r: 18, fill: '#c8d8f0', cursor: 'ns-resize',
    });
    group.appendChild(thumb);
    parent.appendChild(group);

    // 拖拽（mouseup/touchend 绑在 document 上，防止拖出 SVG 边界后丢失事件导致卡住）
    let dragging = false;
    function onDown(e) { dragging = true; e.preventDefault(); e.stopPropagation(); }
    function onMove(e) {
      if (!dragging || cleaned || !inCalibration) return;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const rect = svg.getBoundingClientRect();
      const scaleY = H / rect.height;
      const svgY = (clientY - rect.top) * scaleY;
      const val = Math.round(100 - ((svgY - SLIDER_TOP) / SLIDER_H) * 100);
      const clamped = Math.max(0, Math.min(100, val));
      thumb.setAttribute('cy', SLIDER_TOP + (1 - clamped / 100) * SLIDER_H);
      if (onChange) onChange(clamped);
    }
    function onUp() {
      if (!dragging) return;
      dragging = false;
      if (onRelease) onRelease();
    }
    thumb.addEventListener('mousedown', onDown);
    thumb.addEventListener('touchstart', onDown);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchend', onUp);
  }

  function _onGainChange(val) {
    currentGain = val;
    const gainText = document.getElementById('c2-gain-value');
    if (gainText) gainText.textContent = `增益: ${val}%`;

    const hand = document.getElementById('c2-hand-day21');
    const status = document.getElementById('c2-gain-status');

    if (val < CALIBRATE_GAIN_MIN) {
      if (status) status.textContent = '信号太弱，再调高一点';
      if (hand) hand.setAttribute('stroke', '#4a4a6a');
    } else if (val > CALIBRATE_GAIN_MAX) {
      if (status) status.textContent = '增益太高了，手在颤';
      if (hand) {
        hand.setAttribute('stroke', '#e8a040');
        // 抖动
        const shakeX = 960 + (Math.random() * 20 - 10);
        hand.setAttribute('d', `M ${shakeX},500 L ${shakeX + (Math.random()*6-3)},420`);
      }
    } else {
      if (status) status.textContent = '好了，这个增益可以 ✅';
      if (hand) {
        hand.setAttribute('stroke', '#44cc66');
        hand.setAttribute('d', 'M 960,500 L 960,420');
      }
    }
  }

  function _onGainRelease() {
    clearTimeout(calibrateTimer);
    if (currentGain >= CALIBRATE_GAIN_MIN && currentGain <= CALIBRATE_GAIN_MAX) {
      // 开始计时：连续3秒平稳 = 完成
      calibrateTimer = setTimeout(() => {
        if (currentGain >= CALIBRATE_GAIN_MIN && currentGain <= CALIBRATE_GAIN_MAX) {
          day21Done = true;
          inCalibration = false;
          const status = document.getElementById('c2-gain-status');
          if (status) status.textContent = '校准完成！信号已稳定。';
          console.log('[SCENE_C2] Day21 校准完成');
        }
      }, CALIBRATE_STABLE_MS);
    }
  }

  // ── Day 45: 握力控制 ──────────────────────────────────────────────────
  function _renderDay45(content) {
    inGrip = true;
    currentGrip = 50;

    const title = _svgEl('text', {
      x: 960, y: 300, fill: '#c8d8e8', 'font-size': 26,
      'text-anchor': 'middle',
    });
    title.textContent = '握力控制 — 拿杯子';
    content.appendChild(title);

    // 杯子（SVG path）
    const cup = _svgEl('path', {
      id: 'c2-cup',
      d: 'M 920,550 L 920,650 Q 920,680 960,680 Q 1000,680 1000,650 L 1000,550',
      fill: 'none', stroke: '#c8c0b0', 'stroke-width': 4,
    });
    content.appendChild(cup);

    // 状态文字
    const status = _svgEl('text', {
      id: 'c2-grip-status',
      x: 960, y: 740, fill: '#8898a8', 'font-size': 22,
      'text-anchor': 'middle',
    });
    status.textContent = '控制握力...';
    content.appendChild(status);

    const gripText = _svgEl('text', {
      id: 'c2-grip-value',
      x: 960, y: 780, fill: '#c8d8e8', 'font-size': 28,
      'text-anchor': 'middle',
    });
    gripText.textContent = '握力: 50%';
    content.appendChild(gripText);

    _buildGripSlider(content);
  }

  function _buildGripSlider(parent) {
    const SLIDER_X = 1600, SLIDER_TOP = 350, SLIDER_H = 400;
    const group = _svgEl('g', { id: 'c2-grip-slider-group' });

    group.appendChild(_svgEl('rect', {
      x: SLIDER_X - 6, y: SLIDER_TOP, width: 12, height: SLIDER_H,
      rx: 6, fill: '#2a3a4a',
    }));
    group.appendChild(_svgEl('rect', {
      x: SLIDER_X - 6,
      y: SLIDER_TOP + (1 - GRIP_MAX / 100) * SLIDER_H,
      width: 12,
      height: ((GRIP_MAX - GRIP_MIN) / 100) * SLIDER_H,
      rx: 6, fill: 'rgba(80,200,80,0.15)',
    }));

    const thumb = _svgEl('circle', {
      id: 'c2-grip-thumb',
      cx: SLIDER_X, cy: SLIDER_TOP + SLIDER_H / 2,
      r: 18, fill: '#c8d8f0', cursor: 'ns-resize',
    });
    group.appendChild(thumb);
    parent.appendChild(group);

    // 拖拽（mouseup/touchend 绑在 document 上，防止拖出 SVG 边界后丢失事件导致卡住）
    let dragging = false;
    thumb.addEventListener('mousedown', (e) => { dragging = true; e.preventDefault(); e.stopPropagation(); });
    thumb.addEventListener('touchstart', (e) => { dragging = true; e.preventDefault(); e.stopPropagation(); });

    function onMove(e) {
      if (!dragging || cleaned || !inGrip) return;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const rect = svg.getBoundingClientRect();
      const scaleY = H / rect.height;
      const svgY = (clientY - rect.top) * scaleY;
      const val = Math.round(100 - ((svgY - SLIDER_TOP) / SLIDER_H) * 100);
      const clamped = Math.max(0, Math.min(100, val));
      thumb.setAttribute('cy', SLIDER_TOP + (1 - clamped / 100) * SLIDER_H);
      _updateGrip(clamped);
    }

    function onUp() {
      if (!dragging) return;
      dragging = false;
      _checkGripStable();
    }

    document.addEventListener('mousemove', onMove);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchend', onUp);
  }

  function _updateGrip(val) {
    currentGrip = val;
    const gripText = document.getElementById('c2-grip-value');
    if (gripText) gripText.textContent = `握力: ${val}%`;

    const cup = document.getElementById('c2-cup');
    const status = document.getElementById('c2-grip-status');

    if (val < GRIP_MIN) {
      if (status) status.textContent = '太松了！';
      if (cup) {
        cup.setAttribute('stroke', '#e84444');
        gsap.to(cup, { attr: { d: 'M 920,580 L 920,680 Q 920,710 960,710 Q 1000,710 1000,680 L 1000,580' }, duration: 0.3 });
      }
    } else if (val > GRIP_MAX) {
      if (status) status.textContent = '太紧了！';
      if (cup) {
        cup.setAttribute('stroke', '#e8a040');
        // 裂纹效果（简化：stroke 变细）
        cup.setAttribute('stroke-width', '2');
        cup.setAttribute('stroke-dasharray', '10,5');
      }
    } else {
      if (status) status.textContent = '好了，能拿了！✅';
      if (cup) {
        cup.setAttribute('stroke', '#44cc66');
        cup.setAttribute('stroke-width', '4');
        cup.setAttribute('stroke-dasharray', 'none');
        cup.setAttribute('d', 'M 920,550 L 920,650 Q 920,680 960,680 Q 1000,680 1000,650 L 1000,550');
      }
    }
  }

  function _checkGripStable() {
    clearTimeout(gripTimer);
    if (currentGrip >= GRIP_MIN && currentGrip <= GRIP_MAX) {
      gripTimer = setTimeout(() => {
        if (currentGrip >= GRIP_MIN && currentGrip <= GRIP_MAX) {
          day45Done = true;
          inGrip = false;
          const status = document.getElementById('c2-grip-status');
          if (status) status.textContent = '能拿杯子了！喝了一口水。';
          // ★ 高亮 Day45 节点圆，表示完成
          const g45 = document.getElementById('day45');
          if (g45) {
            const c45 = g45.querySelector('circle');
            if (c45) c45.setAttribute('fill', '#44cc66');
          }
          // 提示用户继续
          _showGripCompleteHint();
          console.log('[SCENE_C2] Day45 握力完成');
        }
      }, 2000);
    } else {
      // 不在安全区间时清除提示
      _hideGripCompleteHint();
    }
  }

  let hintEl = null;
  function _showGripCompleteHint() {
    if (hintEl) return; // 已显示
    const content = document.getElementById('c2-content');
    if (!content) return;
    hintEl = _svgEl('text', {
      id: 'c2-grip-hint',
      x: 960, y: 840, fill: '#6aaa6a', 'font-size': 18,
      'text-anchor': 'middle', opacity: 0,
    });
    // 根据 Day21 状态给出不同提示
    if (!day21Done) {
      hintEl.setAttribute('fill', '#e8a060');
      hintEl.textContent = '✓ 拿杯子完成！但时间轴上第21天的校准还没做，需要先完成校准才能继续 →';
    } else {
      hintEl.textContent = '✓ 完成！滑动上方时间轴继续 → 第60天';
    }
    content.appendChild(hintEl);
    gsap.to(hintEl, { attr: { opacity: 1 }, duration: 0.5 });
  }

  function _hideGripCompleteHint() {
    if (hintEl) {
      gsap.killTweensOf(hintEl);
      hintEl.parentNode.removeChild(hintEl);
      hintEl = null;
    }
  }

  let gateHintTimer = null;
  function _showGateHint(msg) {
    // 清除上一次的提示
    if (gateHintEl) {
      gsap.killTweensOf(gateHintEl);
      gateHintEl.parentNode.removeChild(gateHintEl);
      gateHintEl = null;
    }
    clearTimeout(gateHintTimer);

    const content = document.getElementById('c2-content');
    if (!content) return;
    gateHintEl = _svgEl('text', {
      id: 'c2-gate-hint',
      x: 960, y: 880, fill: '#e8a060', 'font-size': 16,
      'text-anchor': 'middle', opacity: 0,
    });
    gateHintEl.textContent = '⛔ ' + msg;
    content.appendChild(gateHintEl);
    gsap.to(gateHintEl, { attr: { opacity: 1 }, duration: 0.3 });

    // 2秒后自动消失
    gateHintTimer = setTimeout(() => {
      if (gateHintEl) {
        gsap.to(gateHintEl, {
          attr: { opacity: 0 }, duration: 0.5,
          onComplete: () => {
            if (gateHintEl && gateHintEl.parentNode) gateHintEl.parentNode.removeChild(gateHintEl);
            gateHintEl = null;
          }
        });
      }
    }, 2000);
  }
  let gateHintEl = null;

  // ── Day 60: 信号丢失（黑暗时刻） ──────────────────────────────────────
  function _renderDay60(content) {
    if (day60Triggered) return;
    day60Triggered = true;

    const boneBad = (typeof State !== 'undefined') && State.get('boneFragmentRemoved') === false;
    const bleedBad = (typeof State !== 'undefined') && State.get('bleedingFixed') === false;

    // 伏笔回收
    let doctorLine1 = '信号丢了。可能是电极移位了，也可能是……';
    let doctorLine2 = '';

    const doctor = _svgEl('text', {
      x: 960, y: 400, fill: '#e8a060', 'font-size': 22,
      'text-anchor': 'middle',
    });
    doctor.textContent = doctorLine1;
    content.appendChild(doctor);

    // 伏笔：单独画外音，分行展示
    if (boneBad || bleedBad) {
      const foreshadow = _svgEl('text', {
        x: 960, y: 440, fill: '#d4885c', 'font-size': 18,
        'text-anchor': 'middle', 'font-style': 'italic',
      });
      if (boneBad) doctorLine2 += '上次手术骨窗那边有碎骨没清理干净，可能影响了愈合。';
      if (bleedBad) doctorLine2 += (boneBad ? ' ' : '') + '术中出血那次，可能留下了隐患。';
      foreshadow.textContent = doctorLine2;
      content.appendChild(foreshadow);

      // 延迟后补上"骨窗那边有问题"
      setTimeout(() => {
        doctor.textContent = '信号丢了。可能是电极移位了，也可能是……骨窗那边有问题。';
      }, 2000);
    }

    // 画面抖动
    if (typeof gsap !== 'undefined') {
      const shakeIntensity = (boneBad || bleedBad) ? 15 : 8;
      const shakeRepeat = (boneBad || bleedBad) ? 10 : 6;
      gsap.to('#app', {
        duration: 0.05,
        x: `random(-${shakeIntensity}, ${shakeIntensity})`,
        y: `random(-${shakeIntensity}, ${shakeIntensity})`,
        repeat: shakeRepeat,
        yoyo: true,
        onComplete: () => {
          gsap.set('#app', { x: 0, y: 0 });
          _showDarkMomentSubtitle(content);
        }
      });
    } else {
      setTimeout(() => _showDarkMomentSubtitle(content), 2000);
    }
  }

  function _showDarkMomentSubtitle(content) {
    // 黑屏遮罩
    const overlay = _svgEl('rect', {
      x: 0, y: 0, width: W, height: H,
      fill: '#000000', opacity: 0, cursor: 'pointer',
    });
    content.appendChild(overlay);
    gsap.to(overlay, { attr: { opacity: 0.85 }, duration: 2 });

    const subtitle = _svgEl('text', {
      x: 960, y: 540, fill: '#c8b89a', 'font-size': 32,
      'text-anchor': 'middle', opacity: 0,
    });
    subtitle.textContent = '如果是你，你会怎么办？';
    content.appendChild(subtitle);
    gsap.to(subtitle, { attr: { opacity: 1 }, duration: 2, delay: 1 });

    // 点击黑屏淡出，回到时间轴
    function _dismissDark() {
      overlay.removeEventListener('click', _dismissDark);
      overlay.removeEventListener('touchend', _dismissDark);
      gsap.to([overlay, subtitle], { attr: { opacity: 0 }, duration: 0.8, onComplete: () => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (subtitle.parentNode) subtitle.parentNode.removeChild(subtitle);
      }});
    }
    overlay.addEventListener('click', _dismissDark);
    overlay.addEventListener('touchend', (e) => { e.preventDefault(); _dismissDark(); });
  }

  // ── Day 90: 面临选择 ──────────────────────────────────────────────────
  function _renderDay90(content) {
    const opQuality = (typeof State !== 'undefined') ? (State.get('operationQuality') || 50) : 50;
    const breathOK = (typeof State !== 'undefined') ? State.get('breathRhythmCorrect') : false;

    // 门控：医生语气
    let doctorHint;
    if (opQuality > 70 && breathOK) {
      doctorHint = '医生："你的情况，我觉得值得再试一次。"';
    } else if (opQuality < 30) {
      doctorHint = '医生："你已经很勇敢了，不一定非要再挨一刀。"';
    } else {
      doctorHint = '医生："现在有两个选择。第一，再手术，调整电极位置，清理骨窗。第二，接受现状，用残存信号凑合着用。"';
    }

    const doctor = _svgEl('text', {
      x: 960, y: 320, fill: '#c8d8e8', 'font-size': 24,
      'text-anchor': 'middle',
    });
    doctor.textContent = doctorHint;
    content.appendChild(doctor);

    // 选项A：再手术（红色边框）
    const cardA = _svgEl('g', { id: 'c2-card-a', cursor: 'pointer' });
    const rectA = _svgEl('rect', {
      x: 560, y: 400, width: 340, height: 280, rx: 12,
      fill: '#1a1010', stroke: '#e84444', 'stroke-width': 3,
    });
    cardA.appendChild(rectA);
    const titleA = _svgEl('text', {
      x: 730, y: 460, fill: '#e8a0a0', 'font-size': 28,
      'text-anchor': 'middle',
    });
    titleA.textContent = '选A：再手术';
    cardA.appendChild(titleA);
    const descA = _svgEl('text', {
      x: 730, y: 520, fill: '#a08080', 'font-size': 18,
      'text-anchor': 'middle',
    });
    descA.textContent = '调整电极位置，清理骨窗。';
    cardA.appendChild(descA);
    const riskA = _svgEl('text', {
      x: 730, y: 560, fill: '#e86060', 'font-size': 16,
      'text-anchor': 'middle',
    });
    riskA.textContent = '风险：二次手术创伤';
    cardA.appendChild(riskA);

    cardA.addEventListener('click', () => _showConfirm('A'));
    cardA.addEventListener('touchend', (e) => { e.preventDefault(); _showConfirm('A'); });
    content.appendChild(cardA);

    // 选项B：接受现状（蓝色边框）
    const cardB = _svgEl('g', { id: 'c2-card-b', cursor: 'pointer' });
    const rectB = _svgEl('rect', {
      x: 1020, y: 400, width: 340, height: 280, rx: 12,
      fill: '#10101a', stroke: '#4488e8', 'stroke-width': 3,
    });
    cardB.appendChild(rectB);
    const titleB = _svgEl('text', {
      x: 1190, y: 460, fill: '#a0c0e8', 'font-size': 28,
      'text-anchor': 'middle',
    });
    titleB.textContent = '选B：接受现状';
    cardB.appendChild(titleB);
    const descB = _svgEl('text', {
      x: 1190, y: 520, fill: '#8090a0', 'font-size': 18,
      'text-anchor': 'middle',
    });
    descB.textContent = '用残存信号凑合着用。';
    cardB.appendChild(descB);
    const riskB = _svgEl('text', {
      x: 1190, y: 560, fill: '#6080e0', 'font-size': 16,
      'text-anchor': 'middle',
    });
    riskB.textContent = '接受：不再挨刀';
    cardB.appendChild(riskB);

    cardB.addEventListener('click', () => _showConfirm('B'));
    cardB.addEventListener('touchend', (e) => { e.preventDefault(); _showConfirm('B'); });
    content.appendChild(cardB);

    // 发光暗示（operationQuality 高 → A 卡片发光）
    if (opQuality > 70) {
      gsap.to(rectA, { attr: { stroke: '#ff6666' }, duration: 0.8, repeat: -1, yoyo: true });
    }
  }

  // ── 确认弹窗 ──────────────────────────────────────────────────────────
  function _showConfirm(choice) {
    const overlay = document.createElement('div');
    overlay.id = 'c2-confirm-overlay';
    overlay.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; z-index: 100;
      background: rgba(0,0,0,0.8);
      font-family: 'Noto Sans SC', Georgia, serif;
    `;

    const label = document.createElement('div');
    label.textContent = '你确定吗？';
    label.style.cssText = 'color:#c8b89a;font-size:28px;margin-bottom:24px;';

    const desc = document.createElement('div');
    const choiceLabel = choice === 'A' ? '再手术调整' : '接受现状';
    desc.textContent = `选择${choiceLabel}后不可更改`;
    desc.style.cssText = 'color:#7a7060;font-size:16px;margin-bottom:32px;';

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:24px;';

    const confirmBtn = document.createElement('button');
    confirmBtn.textContent = '确认';
    confirmBtn.style.cssText = `
      padding: 12px 40px; font-size: 18px;
      background: #3a5a3a; color: #e8e0d0; border: none;
      border-radius: 6px; cursor: pointer;
    `;
    confirmBtn.addEventListener('click', () => _executeChoice(choice));

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = '再想想';
    cancelBtn.style.cssText = `
      padding: 12px 40px; font-size: 18px;
      background: #3a3a3a; color: #a0a0a0; border: none;
      border-radius: 6px; cursor: pointer;
    `;
    cancelBtn.addEventListener('click', () => overlay.remove());

    btnRow.appendChild(confirmBtn);
    btnRow.appendChild(cancelBtn);
    overlay.appendChild(label);
    overlay.appendChild(desc);
    overlay.appendChild(btnRow);
    document.body.appendChild(overlay);
  }

  function _executeChoice(choice) {
    if (typeof State !== 'undefined') {
      State.set('finalChoice', choice);
    }
    console.log(`[SCENE_C2] 选择: ${choice}`);

    // 移除弹窗
    const overlay = document.getElementById('c2-confirm-overlay');
    if (overlay) overlay.remove();

    // 转场
    const target = choice === 'A' ? 'D1' : 'D3';
    if (typeof SceneManager !== 'undefined') {
      SceneManager.goToScene(target);
    }
  }

  // ── 场景进入 ──────────────────────────────────────────────────────────
  function enter() {
    cleaned = false;
    currentNode = 0;
    day21Done = false;
    day45Done = false;
    day60Triggered = false;
    inCalibration = false;
    inGrip = false;

    svg = document.getElementById('app');
    if (!svg) { console.error('[SCENE_C2] 找不到 #app SVG'); return; }
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    // ★ 背景图
    (function(){
      var bgImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      bgImg.setAttribute('href', 'assets/images/backgrounds/bj/bg_11.png');
      bgImg.setAttribute('x', '0');
      bgImg.setAttribute('y', '0');
      bgImg.setAttribute('width', '1920');
      bgImg.setAttribute('height', '1080');
      bgImg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      svg.appendChild(bgImg);
    })();


    // 背景（深色rect已移除，背景图在上方）

    // 标题
    const title = _svgEl('text', {
      x: 100, y: 50, fill: '#6878a8', 'font-size': 28,
      'font-style': 'italic',
    });
    title.textContent = '康复蒙太奇 — 第7天 ~ 第90天';
    svg.appendChild(title);

    // 时间轴
    _buildTimeline();

    // 内容区容器
    const content = _svgEl('g', { id: 'c2-content' });
    svg.appendChild(content);

    // 默认激活第7天
    _activateNode(0);

    console.log('[SCENE_C2] enter — 康复蒙太奇已加载');
  }

  function exit() {
    cleaned = true;
    clearTimeout(calibrateTimer);
    clearTimeout(gripTimer);
    clearTimeout(gateHintTimer);
    const overlay = document.getElementById('c2-confirm-overlay');
    if (overlay) overlay.remove();
    if (gateHintEl && gateHintEl.parentNode) gateHintEl.parentNode.removeChild(gateHintEl);
    gateHintEl = null;
    console.log('[SCENE_C2] exit');
  }

  // ── 注册 ──────────────────────────────────────────────────────────────
  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('C2', { enter, exit });
    console.log('[SCENE_C2] 已注册 — 康复蒙太奇');
  }

  // ── 测试钩子 ──────────────────────────────────────────────────────────
  window.__C2_TEST__ = {
    getState: () => ({
      currentNode, day21Done, day45Done, day60Triggered,
      currentGain, currentGrip, inCalibration, inGrip,
    }),
    activateNode: (i) => _activateNode(i),
    setDay21Done: () => { day21Done = true; },
    setDay45Done: () => { day45Done = true; },
    executeChoice: (c) => _executeChoice(c),
  };
})();
