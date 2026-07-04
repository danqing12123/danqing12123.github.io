/**
 * SCENE_A3a.js — 医生办公室（期望值滑杆）
 *
 * Phase 1.4 — 交互内容：
 * 1. SVG 自定义滑杆（line + circle + Hammer.js pan）
 * 2. 医生头像动画（皱眉/摇头/点头）
 * 3. 确认按钮解锁（仅 30%-70% 范围）
 * 4. 操作质量判定（一次通过 vs 反复调整）
 *
 * 剧本参考：脑机接口剧本_最后的赌注_执行版.md SCENE_A3a
 */
(function () {
  'use strict';

  // ─── 常量 ──────────────────────────────────
  const SLIDER_X1 = 460;      // 滑杆左端 x
  const SLIDER_X2 = 1460;     // 滑杆右端 x
  const SLIDER_Y = 720;       // 滑杆 y
  const SLIDER_WIDTH = SLIDER_X2 - SLIDER_X1;  // 1000px
  const THUMB_R = 18;         // 滑块圆半径
  const RANGE_MIN = 30;       // 正确区间下限
  const RANGE_MAX = 70;       // 正确区间上限

  // Hammer 引用（exit 时销毁）
  let hammerInstance = null;
  // 是否第一次进入正确区间（用于操作质量判定）
  let firstTimeInRange = true;
  // 当前滑杆值
  let currentValue = 50;
  // SVG 子元素引用（用于动画更新）
  let ui = {};

  SceneManager.register('A3a', {

    enter: async function () {
      var svg = SVGUtils.svg();
      svg.setAttribute('viewBox', '0 0 1920 1080');
      while (svg.firstChild) svg.firstChild.remove();

      // 重置首次进入标志
      firstTimeInRange = true;

      // ─── 背景 ──────────────────────────────
      buildBackground(svg);

      // ─── 医生头像区域 ────────────────────────
      buildDoctorHead(svg);

      // ─── MRI 灯箱（装饰元素）───────────────────
      buildMriLightbox(svg);

      // ─── 滑杆 ──────────────────────────────
      buildSlider(svg);

      // ─── 文字反馈区域 ─────────────────────────
      buildTextFeedback(svg);

      // ─── 确认按钮（初始隐藏）────────────────────
      buildConfirmButton(svg);

      // ─── 初始化 Hammer.js ────────────────────
      initHammer();

      // 初始化滑杆位置
      updateSlider(50, false);
    },

    exit: async function () {
      // 清理 Hammer
      if (hammerInstance) {
        HammerUtils.destroy(hammerInstance);
        hammerInstance = null;
      }
      ui = {};
    },
  });

  // ═══════════════════════════════════════════
  //  构建函数
  // ═══════════════════════════════════════════

  /**
   * 构建背景（深色医疗氛围）
   */
  function buildBackground(svg) {
    // 主背景
    var bg = SVGUtils.rect(0, 0, 1920, 1080, {
      fill: '#0a0e14', 'fill-opacity': '0.97',
    });
    svg.appendChild(bg);

    // 环境光（暖色，模拟台灯照明）
    var glow = SVGUtils.rect(0, 0, 1920, 1080, {
      fill: 'url(#officeGlow)',
      'fill-opacity': '0.15',
    });
    svg.appendChild(glow);

    // 渐变定义
    var defs = SVGUtils.create('defs');

    // 办公室暖光渐变
    var grad1 = SVGUtils.create('radialGradient', { id: 'officeGlow', cx: '50%', cy: '30%', r: '60%' });
    var stop1a = SVGUtils.create('stop', { offset: '0%', 'stop-color': '#4a3620', 'stop-opacity': '0.3' });
    var stop1b = SVGUtils.create('stop', { offset: '100%', 'stop-color': '#0a0e14', 'stop-opacity': '0' });
    grad1.appendChild(stop1a);
    grad1.appendChild(stop1b);
    defs.appendChild(grad1);

    // 滑杆渐变
    var grad2 = SVGUtils.create('linearGradient', { id: 'sliderGrad', x1: '0', y1: '0', x2: '1', y2: '0' });
    var stop2a = SVGUtils.create('stop', { offset: '0%', 'stop-color': '#8b3a3a' });
    var stop2b = SVGUtils.create('stop', { offset: '30%', 'stop-color': '#c49b4a' });
    var stop2c = SVGUtils.create('stop', { offset: '50%', 'stop-color': '#4a9b6d' });
    var stop2d = SVGUtils.create('stop', { offset: '70%', 'stop-color': '#c49b4a' });
    var stop2e = SVGUtils.create('stop', { offset: '100%', 'stop-color': '#8b3a3a' });
    grad2.appendChild(stop2a);
    grad2.appendChild(stop2b);
    grad2.appendChild(stop2c);
    grad2.appendChild(stop2d);
    grad2.appendChild(stop2e);
    defs.appendChild(grad2);

    svg.appendChild(defs);

    // 标题
    var title = SVGUtils.text(960, 80, '术前谈话 · 医生办公室', {
      'text-anchor': 'middle', 'font-size': 22, 'fill': 'rgba(200,200,200,0.5)',
      'font-family': 'Space Mono, monospace', 'letter-spacing': '4',
    });
    svg.appendChild(title);
  }

  /**
   * 构建医生头像（SVG 几何抽象风格）
   * 五官独立路径，通过 GSAP 控制形变
   */
  function buildDoctorHead(svg) {
    var headGroup = SVGUtils.create('g', { id: 'doctor-head-group' });

    // 头部椭圆
    var head = SVGUtils.create('ellipse', {
      cx: 960, cy: 280, rx: 65, ry: 80,
      fill: '#3a2e24', stroke: '#5a4e44', 'stroke-width': '2',
    });
    headGroup.appendChild(head);

    // 头发
    var hair = SVGUtils.path('M 895 230 Q 960 180 1025 230 L 1025 260 Q 960 240 895 260 Z', {
      fill: '#1a1a1a',
    });
    headGroup.appendChild(hair);

    // 眼镜框
    var glassesLeft = SVGUtils.create('rect', {
      x: 925, y: 255, width: 28, height: 18, rx: 4,
      fill: 'none', stroke: '#8a8a8a', 'stroke-width': '1.5',
    });
    var glassesRight = SVGUtils.create('rect', {
      x: 967, y: 255, width: 28, height: 18, rx: 4,
      fill: 'none', stroke: '#8a8a8a', 'stroke-width': '1.5',
    });
    var glassesBridge = SVGUtils.line(953, 264, 967, 264, {
      stroke: '#8a8a8a', 'stroke-width': '1.5',
    });
    headGroup.appendChild(glassesLeft);
    headGroup.appendChild(glassesRight);
    headGroup.appendChild(glassesBridge);

    // 左眼（可形变为皱眉=半闭、正常=全开）
    var leftEye = SVGUtils.create('ellipse', {
      cx: 939, cy: 264, rx: 5, ry: 3,
      fill: '#ddd', id: 'doctor-left-eye',
    });
    var leftPupil = SVGUtils.create('circle', {
      cx: 939, cy: 264, r: 2,
      fill: '#111', id: 'doctor-left-pupil',
    });
    headGroup.appendChild(leftEye);
    headGroup.appendChild(leftPupil);

    // 右眼
    var rightEye = SVGUtils.create('ellipse', {
      cx: 981, cy: 264, rx: 5, ry: 3,
      fill: '#ddd', id: 'doctor-right-eye',
    });
    var rightPupil = SVGUtils.create('circle', {
      cx: 981, cy: 264, r: 2,
      fill: '#111', id: 'doctor-right-pupil',
    });
    headGroup.appendChild(rightEye);
    headGroup.appendChild(rightPupil);

    // 嘴巴（可形变为皱眉/微笑/中性）
    var mouth = SVGUtils.path('M 945 310 Q 960 316 975 310', {
      stroke: '#5a4e44', 'stroke-width': '2',
      fill: 'none', id: 'doctor-mouth',
    });
    headGroup.appendChild(mouth);

    // 白大褂领口
    var collar = SVGUtils.path('M 910 340 L 960 370 L 1010 340', {
      stroke: '#ddd', 'stroke-width': '2', fill: 'none',
    });
    headGroup.appendChild(collar);

    svg.appendChild(headGroup);
    ui.headGroup = headGroup;
    ui.leftEye = leftEye;
    ui.rightEye = rightEye;
    ui.leftPupil = leftPupil;
    ui.rightPupil = rightPupil;
    ui.mouth = mouth;
    ui.glassesLeft = glassesLeft;
    ui.glassesRight = glassesRight;
  }

  /**
   * 构建 MRI 灯箱（背景装饰）
   */
  function buildMriLightbox(svg) {
    var lightboxGroup = SVGUtils.create('g', { id: 'mri-lightbox' });

    // 灯箱外框
    var frame = SVGUtils.rect(1400, 160, 320, 240, {
      fill: 'rgba(20,25,35,0.8)', stroke: '#3a4a5a', 'stroke-width': '2',
      rx: 4,
    });
    lightboxGroup.appendChild(frame);

    // 简化 MRI 影像（模拟脑部扫描）
    var brainOutline = SVGUtils.path(
      'M 1500 200 Q 1560 180 1600 200 Q 1640 220 1650 260 Q 1660 310 1600 340 Q 1540 370 1500 350 Q 1460 330 1450 290 Q 1440 240 1500 200 Z',
      { fill: 'none', stroke: 'rgba(100,150,200,0.3)', 'stroke-width': '1.5' }
    );
    lightboxGroup.appendChild(brainOutline);

    // 内部结构线
    var innerLine1 = SVGUtils.path(
      'M 1500 260 Q 1540 240 1600 260',
      { fill: 'none', stroke: 'rgba(100,150,200,0.2)', 'stroke-width': '1' }
    );
    var innerLine2 = SVGUtils.path(
      'M 1490 300 Q 1530 280 1600 300',
      { fill: 'none', stroke: 'rgba(100,150,200,0.2)', 'stroke-width': '1' }
    );
    lightboxGroup.appendChild(innerLine1);
    lightboxGroup.appendChild(innerLine2);

    // 标签
    var label = SVGUtils.text(1560, 380, 'MRI · C4 椎体', {
      'text-anchor': 'middle', 'font-size': 12,
      'fill': 'rgba(150,180,210,0.4)',
      'font-family': 'Space Mono, monospace',
    });
    lightboxGroup.appendChild(label);

    svg.appendChild(lightboxGroup);
  }

  /**
   * 构建滑杆
   */
  function buildSlider(svg) {
    var sliderGroup = SVGUtils.create('g', { id: 'slider-group' });

    // 滑杆轨道
    var track = SVGUtils.line(SLIDER_X1, SLIDER_Y, SLIDER_X2, SLIDER_Y, {
      stroke: '#3a4a5a', 'stroke-width': '4',
      'stroke-linecap': 'round', id: 'slider-track',
    });
    sliderGroup.appendChild(track);

    // 区间高亮（30%-70%）
    var rangeX1 = SLIDER_X1 + (SLIDER_WIDTH * 0.30);
    var rangeX2 = SLIDER_X1 + (SLIDER_WIDTH * 0.70);
    var rangeHighlight = SVGUtils.line(rangeX1, SLIDER_Y, rangeX2, SLIDER_Y, {
      stroke: 'url(#sliderGrad)', 'stroke-width': '6',
      'stroke-linecap': 'round', id: 'slider-range',
      'opacity': '0.6',
    });
    sliderGroup.appendChild(rangeHighlight);

    // 刻度标记（30% 和 70%）
    var tick30 = SVGUtils.line(rangeX1, SLIDER_Y - 12, rangeX1, SLIDER_Y + 12, {
      stroke: 'rgba(196,155,74,0.5)', 'stroke-width': '2',
    });
    var tick70 = SVGUtils.line(rangeX2, SLIDER_Y - 12, rangeX2, SLIDER_Y + 12, {
      stroke: 'rgba(196,155,74,0.5)', 'stroke-width': '2',
    });
    sliderGroup.appendChild(tick30);
    sliderGroup.appendChild(tick70);

    // 标签：低期望 / 高期望
    var labelLow = SVGUtils.text(SLIDER_X1 - 20, SLIDER_Y + 35, '只想动一根手指', {
      'text-anchor': 'end', 'font-size': 14, 'fill': 'rgba(180,150,130,0.6)',
      'font-family': 'Noto Sans SC, sans-serif',
    });
    var labelHigh = SVGUtils.text(SLIDER_X2 + 20, SLIDER_Y + 35, '我想站起来', {
      'text-anchor': 'start', 'font-size': 14, 'fill': 'rgba(180,150,130,0.6)',
      'font-family': 'Noto Sans SC, sans-serif',
    });
    sliderGroup.appendChild(labelLow);
    sliderGroup.appendChild(labelHigh);

    // 滑块（圆形 thumb）
    var thumb = SVGUtils.circle(960, SLIDER_Y, THUMB_R, {
      fill: '#4a9b6d', stroke: '#2a2a2a', 'stroke-width': '2',
      id: 'slider-thumb',
      style: 'cursor: grab;',
    });
    sliderGroup.appendChild(thumb);

    // 数值标签（在滑块上方）
    var valueLabel = SVGUtils.text(960, SLIDER_Y - 45, '50%', {
      'text-anchor': 'middle', 'font-size': 28, 'fill': '#ddd',
      'font-family': 'Noto Sans SC, sans-serif',
      'font-weight': 'bold', id: 'slider-value-label',
    });
    sliderGroup.appendChild(valueLabel);

    // 提示文字
    var hintText = SVGUtils.text(960, SLIDER_Y - 75,
      '拖动滑块，调整你的期望值', {
        'text-anchor': 'middle', 'font-size': 15,
        'fill': 'rgba(200,200,200,0.4)',
        'font-family': 'Noto Sans SC, sans-serif',
      });
    sliderGroup.appendChild(hintText);

    svg.appendChild(sliderGroup);
    ui.thumb = thumb;
    ui.valueLabel = valueLabel;
    ui.track = track;
    ui.rangeHighlight = rangeHighlight;
    ui.sliderGroup = sliderGroup;
  }

  /**
   * 构建文字反馈区域
   */
  function buildTextFeedback(svg) {
    // 医生台词背景框
    var quoteBox = SVGUtils.rect(360, 500, 1200, 80, {
      fill: 'rgba(20,25,35,0.9)', stroke: 'rgba(74,86,102,0.3)',
      'stroke-width': '1', rx: 6, id: 'quote-box',
    });
    svg.appendChild(quoteBox);

    // 医生台词文字
    var quoteText = SVGUtils.text(960, 548,
      '手术成功率大概70%。但"成功"的意思是有信号，不保证你能动多少。', {
        'text-anchor': 'middle', 'font-size': 17, 'fill': '#c8ccd4',
        'font-family': 'Noto Sans SC, sans-serif', id: 'doctor-quote',
      });
    svg.appendChild(quoteText);

    // 反馈提示文字（滑杆交互时动态更新）
    var feedbackText = SVGUtils.text(960, 860,
      '', {
        'text-anchor': 'middle', 'font-size': 20, 'fill': '#ddd',
        'font-family': 'Noto Sans SC, sans-serif', id: 'feedback-text',
        'opacity': '0',
      });
    svg.appendChild(feedbackText);

    ui.quoteText = quoteText;
    ui.feedbackText = feedbackText;
  }

  /**
   * 构建确认按钮（初始隐藏）
   */
  function buildConfirmButton(svg) {
    var btnGroup = SVGUtils.create('g', {
      id: 'confirm-btn-group', opacity: '0',
      style: 'cursor: pointer; pointer-events: none;',
    });

    // 按钮背景
    var btnBg = SVGUtils.rect(860, 910, 200, 48, {
      fill: 'rgba(74,155,109,0.2)', stroke: '#4a9b6d',
      'stroke-width': '2', rx: 24,
    });
    btnGroup.appendChild(btnBg);

    // 按钮文字
    var btnText = SVGUtils.text(960, 940, '确认期望值', {
      'text-anchor': 'middle', 'font-size': 18,
      'fill': '#4a9b6d', 'font-family': 'Noto Sans SC, sans-serif',
      'font-weight': 'bold',
    });
    btnGroup.appendChild(btnText);

    svg.appendChild(btnGroup);
    ui.confirmGroup = btnGroup;

    // 点击事件
    btnGroup.addEventListener('click', function () {
      if (currentValue >= RANGE_MIN && currentValue <= RANGE_MAX) {
        handleConfirm();
      }
    });
  }

  // ═══════════════════════════════════════════
  //  Hammer.js 交互
  // ═══════════════════════════════════════════

  function initHammer() {
    // 对整个 SVG 绑定 pan（滑块跟随手指/鼠标）
    var svg = SVGUtils.svg();
    hammerInstance = HammerUtils.bindPan(
      svg,
      function (dx, dy, ev) {
        // panmove：计算滑杆值
        var rect = svg.getBoundingClientRect();
        var scaleX = 1920 / rect.width;
        var clientX = ev.center ? ev.center.x : ev.srcEvent.clientX;
        var svgX = (clientX - rect.left) * scaleX;

        // 映射到滑杆范围
        var value = Math.round(((svgX - SLIDER_X1) / SLIDER_WIDTH) * 100);
        value = Math.max(0, Math.min(100, value));
        updateSlider(value, true);
      },
      function (dx, dy, ev) {
        // panend：不做额外处理，值已在 panmove 中更新
        console.log('[SCENE_A3a] 滑杆释放，值:', currentValue);
      }
    );
  }

  // ═══════════════════════════════════════════
  //  滑杆更新逻辑
  // ═══════════════════════════════════════════

  /**
   * 更新滑杆位置、数值和反馈
   * @param {number} value — 0-100
   * @param {boolean} fromPan — 是否来自用户拖拽（用于操作质量判定）
   */
  function updateSlider(value, fromPan) {
    currentValue = value;

    // 计算 thumb x 位置
    var thumbX = SLIDER_X1 + (SLIDER_WIDTH * value / 100);

    // 更新滑块位置
    if (ui.thumb) {
      ui.thumb.setAttribute('cx', thumbX);
    }

    // 更新滑块颜色（根据区间）
    var thumbColor;
    if (value >= RANGE_MIN && value <= RANGE_MAX) {
      thumbColor = '#4a9b6d';  // 绿色：正确区间
    } else if (value < RANGE_MIN) {
      thumbColor = '#9b6d4a';  // 棕色：偏低
    } else {
      thumbColor = '#9b4a4a';  // 红色：偏高
    }
    if (ui.thumb) {
      ui.thumb.setAttribute('fill', thumbColor);
    }

    // 更新数值标签
    if (ui.valueLabel) {
      ui.valueLabel.textContent = value + '%';
      ui.valueLabel.setAttribute('x', thumbX);
      // 颜色跟滑块一致
      if (value >= RANGE_MIN && value <= RANGE_MAX) {
        ui.valueLabel.setAttribute('fill', '#4a9b6d');
      } else if (value < RANGE_MIN) {
        ui.valueLabel.setAttribute('fill', '#c49b4a');
      } else {
        ui.valueLabel.setAttribute('fill', '#c46a4a');
      }
    }

    // 更新医生动画 + 反馈文字
    updateDoctorReaction(value);

    // 更新确认按钮可见性
    updateConfirmButton(value);

    // 操作质量判定
    if (fromPan && value >= RANGE_MIN && value <= RANGE_MAX) {
      if (firstTimeInRange) {
        firstTimeInRange = false;
        // 后面在 confirm 时判定是否是"一次拉到中间"
        State.setFlag('A3a', 'firstTimeInRange', true);
        console.log('[SCENE_A3a] 首次进入正确区间');
      }
    }

    // 记录离开区间（用于检测"反复调整"）
    if (fromPan && (value < RANGE_MIN || value > RANGE_MAX)) {
      State.setFlag('A3a', 'leftRange', true);
    }
  }

  /**
   * 更新医生头像动画（基于当前滑杆值）
   */
  function updateDoctorReaction(value) {
    if (!ui.headGroup) return;

    if (value > 70) {
      // 摇头动画 + 文字"你的期望值太高了"
      gsap.to(ui.headGroup, {
        x: 15, duration: 0.15, repeat: 1, yoyo: true,
        ease: 'power2.inOut',
      });
      updateFeedback('你的期望值太高了。', '#c46a4a');
      // 皱眉：眼睛缩小
      gsap.to(ui.leftEye, { ry: 1, duration: 0.2 });
      gsap.to(ui.rightEye, { ry: 1, duration: 0.2 });
      gsap.to(ui.mouth, {
        attr: { d: 'M 945 312 Q 960 305 975 312' }, duration: 0.2,
      });

    } else if (value < 30) {
      // 皱眉 + 文字"那来做什么？"
      updateFeedback('那来做什么？', '#c49b4a');
      // 皱眉：眼睛半闭
      gsap.to(ui.leftEye, { ry: 1.5, duration: 0.2 });
      gsap.to(ui.rightEye, { ry: 1.5, duration: 0.2 });
      // 嘴巴下弯
      gsap.to(ui.mouth, {
        attr: { d: 'M 945 312 Q 960 305 975 312' }, duration: 0.2,
      });
      // 头部微下沉
      gsap.to(ui.headGroup, { y: 6, duration: 0.2 });

    } else {
      // 点头 + 文字"对，这就是现实"
      updateFeedback('对，这就是现实。', '#4a9b6d');
      // 眼睛恢复正常
      gsap.to(ui.leftEye, { ry: 3, duration: 0.2 });
      gsap.to(ui.rightEye, { ry: 3, duration: 0.2 });
      // 嘴巴微弯（满意）
      gsap.to(ui.mouth, {
        attr: { d: 'M 945 308 Q 960 314 975 308' }, duration: 0.2,
      });
      // 点头动画
      gsap.to(ui.headGroup, {
        y: 0, duration: 0.5,
        onComplete: function () {
          gsap.to(ui.headGroup, {
            y: 8, duration: 0.3, yoyo: true, repeat: 1,
            ease: 'power1.inOut',
          });
        },
      });
    }
  }

  /**
   * 更新反馈文字
   */
  function updateFeedback(text, color) {
    if (!ui.feedbackText) return;
    ui.feedbackText.textContent = text;
    ui.feedbackText.setAttribute('fill', color);
    gsap.fromTo(ui.feedbackText, { opacity: 0 }, { opacity: 1, duration: 0.3 });
  }

  /**
   * 更新确认按钮可见性
   */
  function updateConfirmButton(value) {
    if (!ui.confirmGroup) return;

    if (value >= RANGE_MIN && value <= RANGE_MAX) {
      // 显示确认按钮
      gsap.to(ui.confirmGroup, {
        opacity: 1, duration: 0.3,
        onStart: function () {
          ui.confirmGroup.style.pointerEvents = 'auto';
        },
      });
    } else {
      // 隐藏确认按钮
      gsap.to(ui.confirmGroup, {
        opacity: 0, duration: 0.2,
        onStart: function () {
          ui.confirmGroup.style.pointerEvents = 'none';
        },
      });
    }
  }

  // ═══════════════════════════════════════════
  //  确认逻辑
  // ═══════════════════════════════════════════

  function handleConfirm() {
    // 记录状态
    State.set('expectationLevel', currentValue);
    State.set('expectationCorrect', true);

    // 操作质量判定
    var leftRange = State.getFlag('A3a', 'leftRange');
    if (!leftRange) {
      // 一次拉到中间，从未离开过正确区间
      State.adjustQuality(10);
      console.log('[SCENE_A3a] 操作质量：一次通过 +10');
    } else {
      // 反复调整过
      State.adjustQuality(0);
      console.log('[SCENE_A3a] 操作质量：反复调整 +0');
    }

    // 标记子场景已访问
    State.markSceneVisited('a');
    State.pushVisitOrder('a');

    console.log('[SCENE_A3a] 期望值确认:', currentValue + '%');

    // 返回 SCENE_A3
    SceneManager.goToScene('A3', { from: 'A3a' });
  }
})();
