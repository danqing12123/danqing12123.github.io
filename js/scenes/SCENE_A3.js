/**
 * SCENE_A3.js — 犹豫（入口选择）
 *
 * Phase 1.3 — 7 个子任务：
 *   1.3.1 三个入口按钮（SVG <rect> + <text>）— 医生办公室 / 家里饭桌 / 独自查资料
 *   1.3.2 点击入口 → 跳转子场景 + pushVisitOrder
 *   1.3.3 汇合检测（visitOrder.length >= 3）→ 内心独白 → 手术室见 → B1
 *   1.3.4 动态独白（根据 expectationCorrect + chosenWords 三种分支）
 *   1.3.5 "明天8点，手术室见"文字渐显 + 2秒停留
 *   1.3.6 长按3秒确认决定（环形进度 stroke-dashoffset）→ 白闪 → B1
 *   1.3.7 从子场景返回时刷新已访问状态
 *
 * 技术要点：
 *   - 全部使用 SVG 元素，无 Canvas/WebGL
 *   - GSAP 驱动入场动画（标题淡入 → 卡片依次弹出）
 *   - Howler.js 环境音效 + 长按呼吸音
 *   - 从子场景返回时自动检测已访问入口（灰色 + 打勾）
 *   - 长按使用 SVG circle stroke-dashoffset 动画
 *   - 动态独白读取 state.expectationCorrect / state.chosenWords
 */

(function () {
  'use strict';

  // ============================================================
  //  常量
  // ============================================================
  const W = 1920;
  const H = 1080;

  // 三个入口卡片配置
  const CARDS = [
    {
      id: 'a',
      label: '医生办公室',
      sub: '听听医生的判断',
      x: 160, y: 360, w: 440, h: 500, rx: 16,
      color: '#4a7c96',  // 冷蓝（医院/专业）
      bgImg: 'assets/images/backgrounds/BG_OFFICE.png',
    },
    {
      id: 'b',
      label: '家里饭桌',
      sub: '听听家人的担忧',
      x: 740, y: 360, w: 440, h: 500, rx: 16,
      color: '#c47450',  // 暖橙（家庭/温情）
      bgImg: 'assets/images/backgrounds/BG_DINING.png',
    },
    {
      id: 'c',
      label: '独自查资料',
      sub: '自己找答案',
      x: 1320, y: 360, w: 440, h: 500, rx: 16,
      color: '#6b8e6b',  // 暗绿（独处/冷静）
      bgImg: 'assets/images/backgrounds/BG_BEDROOM.png',
    },
  ];

  const LONG_PRESS_MS = 3000;       // 长按确认时间
  const CARD_GAP_MS = 200;          // 卡片依次弹出间隔
  const CONVERGE_DELAY_MS = 2000;   // 汇合后等待时间（"明天8点手术室见"停留2秒）

  // ============================================================
  //  运行状态
  // ============================================================
  let cardGroups = [];       // 每个入口的 SVG <g> 引用
  let longPressTimer = null;
  let longPressAnim = null;  // GSAP tween
  let ringCircle = null;     // 环形进度 SVG circle
  let isLongPressing = false;
  let exiting = false;

  // ============================================================
  //  工具函数
  // ============================================================
  function sleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
  }

  /**
   * 创建单个入口卡片
   * @param {Object} card — CARDS[i]
   * @returns {SVGElement} — <g> 包含卡片所有子元素
   */
  function createCard(card) {
    var g = SVGUtils.group({ id: 'card-' + card.id, style: 'cursor:pointer;' });

    // --- 阴影 ---
    var shadow = SVGUtils.rect(card.x + 6, card.y + 8, card.w, card.h, {
      rx: card.rx,
      fill: 'rgba(0,0,0,0.35)',
      'pointer-events': 'none',
    });
    g.appendChild(shadow);

    // --- 卡片底色（半透明黑底 + 颜色装饰条） ---
    var bg = SVGUtils.rect(card.x, card.y, card.w, card.h, {
      rx: card.rx,
      fill: 'rgba(18,18,24,0.92)',
      stroke: card.color,
      'stroke-width': 2,
    });
    g.appendChild(bg);

    // --- 顶部颜色条 ---
    var topBar = SVGUtils.rect(card.x, card.y, card.w, 6, {
      rx: 6,
      fill: card.color,
      opacity: 0.8,
    });
    g.appendChild(topBar);

    // --- 图片区域（预览缩略） ---
    var imgArea = SVGUtils.rect(card.x + 40, card.y + 60, card.w - 80, 220, {
      rx: 8,
      fill: 'rgba(255,255,255,0.04)',
      stroke: 'rgba(255,255,255,0.08)',
      'stroke-width': 1,
    });
    g.appendChild(imgArea);

    // 背景图缩略（clipPath 裁剪）
    if (card.bgImg) {
      var clipId = 'clip-' + card.id;
      var clip = SVGUtils.create('clipPath', { id: clipId });
      var clipRect = SVGUtils.rect(card.x + 40, card.y + 60, card.w - 80, 220, {
        rx: 8,
      });
      clip.appendChild(clipRect);
      SVGUtils.svg().querySelector('defs') || (function () {
        var d = SVGUtils.create('defs');
        SVGUtils.svg().appendChild(d);
        return d;
      })();
      SVGUtils.svg().querySelector('defs').appendChild(clip);

      var img = SVGUtils.image(card.bgImg, card.x + 40, card.y + 60, card.w - 80, 220, {
        'clip-path': 'url(#' + clipId + ')',
        opacity: 0.35,
        'pointer-events': 'none',
      });
      g.appendChild(img);
    }

    // --- 标签文字 ---
    var labelText = SVGUtils.text(card.x + card.w / 2, card.y + 340, card.label, {
      'text-anchor': 'middle',
      'font-size': 36,
      'font-weight': 700,
      'fill': '#ffffff',
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 4,
    });
    g.appendChild(labelText);

    // --- 副标题 ---
    var subText = SVGUtils.text(card.x + card.w / 2, card.y + 385, card.sub, {
      'text-anchor': 'middle',
      'font-size': 18,
      'fill': card.color,
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 2,
      opacity: 0.8,
    });
    g.appendChild(subText);

    // --- 已访问标记（初始隐藏） ---
    var visitedMark = SVGUtils.group({ id: 'visited-' + card.id, opacity: 0 });
    var checkBg = SVGUtils.circle(card.x + card.w - 60, card.y + 40, 22, {
      fill: card.color,
      opacity: 0.9,
    });
    visitedMark.appendChild(checkBg);
    var checkPath = SVGUtils.path('M-8 0 L-3 6 L8 -6', {
      stroke: '#ffffff',
      'stroke-width': 2.5,
      fill: 'none',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      transform: 'translate(' + (card.x + card.w - 60) + ',' + (card.y + 40) + ')',
    });
    visitedMark.appendChild(checkPath);
    g.appendChild(visitedMark);

    return g;
  }

  /**
   * 更新已访问状态 —— 把去过的入口变灰 + 打勾
   */
  function updateVisitedCards() {
    var visited = State.get('visitOrder') || [];
    for (var i = 0; i < CARDS.length; i++) {
      var cardId = CARDS[i].id;
      var wasVisited = visited.indexOf(cardId) !== -1;
      var g = cardGroups[i];
      if (!g) continue;

      // 打勾标记
      var mark = g.querySelector('#visited-' + cardId);
      if (mark) {
        mark.setAttribute('opacity', wasVisited ? 1 : 0);
        if (wasVisited && typeof gsap !== 'undefined') {
          gsap.fromTo(mark, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2)' });
        }
      }

      // 卡片变暗
      var bg = g.querySelector('rect'); // first rect is bg
      if (wasVisited && bg) {
        bg.setAttribute('fill', 'rgba(18,18,24,0.5)');
        bg.setAttribute('stroke', 'rgba(255,255,255,0.1)');
        g.style.cursor = 'default';
      }
    }
  }

  /**
   * 入场动画序列
   */
  async function playEnterAnimation() {
    if (typeof gsap === 'undefined') return;

    var visited = State.get('visitOrder') || [];
    var isReturning = visited.length > 0;

    // 标题组
    var titleGroup = SVGUtils.group({ id: 'a3-title', opacity: 0 });

    // 背景模糊层
    var bgBlur = SVGUtils.rect(0, 0, W, H, {
      fill: 'rgba(8,8,12,0.95)',
      opacity: 0,
    });
    titleGroup.appendChild(bgBlur);

    // 主标题
    var mainTitle = SVGUtils.text(W / 2, 120, '你犹豫了', {
      'text-anchor': 'middle',
      'font-size': 52,
      'font-weight': 700,
      'fill': '#ffffff',
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 8,
      opacity: 0,
    });
    titleGroup.appendChild(mainTitle);

    // 副标题
    var subTitle = SVGUtils.text(W / 2, 180, '手术还是保守治疗？你需要更多信息', {
      'text-anchor': 'middle',
      'font-size': 22,
      'fill': 'rgba(255,255,255,0.55)',
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 3,
      opacity: 0,
    });
    titleGroup.appendChild(subTitle);

    SVGUtils.svg().appendChild(titleGroup);

    // 标题入场
    gsap.to(bgBlur, { opacity: 1, duration: 0.8, ease: 'power2.inOut' });
    gsap.to(mainTitle, { opacity: 1, duration: 0.6, delay: 0.3, ease: 'power2.out' });
    gsap.to(subTitle, { opacity: 1, duration: 0.6, delay: 0.6, ease: 'power2.out' });

    await sleep(800);

    // 卡片依次弹出
    for (var i = 0; i < CARDS.length; i++) {
      var g = createCard(CARDS[i]);
      cardGroups.push(g);

      // 如果这个入口去过了 → 直接变灰
      if (visited.indexOf(CARDS[i].id) !== -1) {
        g.setAttribute('opacity', 0.5);
      }

      SVGUtils.svg().appendChild(g);

      // GSAP 弹出动画（从下方升起）
      if (typeof gsap !== 'undefined') {
        gsap.fromTo(g,
          { y: 80, opacity: 0, scale: 0.9 },
          { y: 0, opacity: visited.indexOf(CARDS[i].id) !== -1 ? 0.5 : 1, scale: 1,
            duration: 0.5, delay: i * 0.12, ease: 'back.out(1.5)' }
        );
      }

      await sleep(CARD_GAP_MS);
    }

    // 如果是返回 → 刷新已访问状态
    if (isReturning) {
      updateVisitedCards();
    }

    // 绑定事件
    bindCardEvents();

    // 如果是返回且全部访问完毕 → 触发汇合
    if (visited.length >= 3) {
      await sleep(600);
      await triggerConvergence();
    }
  }

  /**
   * 为每个卡片绑定交互事件
   */
  function bindCardEvents() {
    var visited = State.get('visitOrder') || [];

    for (var i = 0; i < cardGroups.length; i++) {
      var g = cardGroups[i];
      var card = CARDS[i];

      // 跳过已访问的卡片
      if (visited.indexOf(card.id) !== -1) {
        g.style.pointerEvents = 'none';
        continue;
      }

      // --- Pointer Events（覆盖 click + 长按） ---
      g.addEventListener('pointerenter', function (ci, gi) {
        return function () {
          if (exiting) return;
          if (State.get('visitOrder').indexOf(ci.id) !== -1) return; // 已访问不响应
          if (typeof gsap === 'undefined') return;
          gsap.to(gi, { scale: 1.03, duration: 0.2, ease: 'power2.out' });
          gsap.to(gi.querySelectorAll('rect')[0], { stroke: ci.color, 'stroke-width': 3, duration: 0.2 });
        };
      }(card, g));

      g.addEventListener('pointerleave', function (ci, gi) {
        return function () {
          if (exiting) return;
          if (isLongPressing) return;
          if (typeof gsap === 'undefined') return;
          gsap.to(gi, { scale: 1, duration: 0.3, ease: 'power2.out' });
          gsap.to(gi.querySelectorAll('rect')[0], { stroke: ci.color, 'stroke-width': 2, duration: 0.3 });
          // 取消长按
          cancelLongPress();
        };
      }(card, g));

      // 点击 → 跳转子场景
      g.addEventListener('click', function (ci) {
        return function (e) {
          if (exiting) return;
          if (State.get('visitOrder').indexOf(ci.id) !== -1) return;
          if (isLongPressing) return;

          e.stopPropagation();
          goToSubScene(ci.id);
        };
      }(card));

      // 长按（pointerdown）
      g.addEventListener('pointerdown', function (ci, gi) {
        return function (e) {
          if (exiting) return;
          if (State.get('visitOrder').indexOf(ci.id) !== -1) return;

          e.stopPropagation();
          e.preventDefault();
          startLongPress(ci, gi);
        };
      }(card, g));

      g.addEventListener('pointerup', function () {
        return function () {
          cancelLongPress();
        };
      }());

      g.addEventListener('pointercancel', function () {
        return function () {
          cancelLongPress();
        };
      }());

      // 卡片默认不可长按（touch-action: none 在 CSS 中处理）
    }
  }

  /**
   * 跳转到子场景
   */
  async function goToSubScene(subId) {
    if (exiting) return;
    exiting = true;

    // 记录访问顺序
    State.pushVisitOrder(subId);

    // 小型质量判定：快速选择 +3
    State.adjustQuality(3);

    // 点击音效
    if (audioManager && audioManager.play) {
      audioManager.play('metal_clink');
    }

    // 闪白 → 跳转
    await transitions.flashWhite(0.12);

    var sceneMap = { a: 'A3a', b: 'A3b', c: 'A3c' };
    SceneManager.goToScene(sceneMap[subId], { from: 'A3' });
  }

  /**
   * 长按开始 —— 显示环形进度
   */
  function startLongPress(card, groupEl) {
    isLongPressing = true;

    // 播放呼吸音
    if (audioManager && audioManager.play) {
      audioManager.play('breathing', { volume: 0.3 });
    }

    // 创建/显示环形进度
    var cx = card.x + card.w / 2;
    var cy = card.y + card.h + 50;
    var r = 28;
    var circumference = 2 * Math.PI * r;

    if (!ringCircle) {
      // 背景环
      var ringBg = SVGUtils.circle(cx, cy, r, {
        fill: 'none',
        stroke: 'rgba(255,255,255,0.15)',
        'stroke-width': 4,
      });
      SVGUtils.svg().appendChild(ringBg);

      // 进度环
      ringCircle = SVGUtils.circle(cx, cy, r, {
        fill: 'none',
        stroke: card.color,
        'stroke-width': 4,
        'stroke-dasharray': circumference,
        'stroke-dashoffset': circumference,
        'stroke-linecap': 'round',
        transform: 'rotate(-90 ' + cx + ' ' + cy + ')',
      });
      SVGUtils.svg().appendChild(ringCircle);

      // 提示文字
      var hintText = SVGUtils.text(cx, cy + 55, '长按确认', {
        'text-anchor': 'middle',
        'font-size': 13,
        'fill': 'rgba(255,255,255,0.45)',
        'font-family': 'Noto Sans SC, sans-serif',
        id: 'longpress-hint',
      });
      SVGUtils.svg().appendChild(hintText);
    } else {
      // 更新位置
      ringCircle.setAttribute('cx', cx);
      ringCircle.setAttribute('cy', cy);
      ringCircle.setAttribute('stroke', card.color);
      ringCircle.setAttribute('stroke-dashoffset', circumference);
      ringCircle.setAttribute('transform', 'rotate(-90 ' + cx + ' ' + cy + ')');
      var hint = document.getElementById('longpress-hint');
      if (hint) { hint.setAttribute('x', cx); hint.setAttribute('y', cy + 55); }
      ringCircle.style.display = '';
    }

    // GSAP 动画：3秒内 stroke-dashoffset 从 circumference → 0
    if (typeof gsap !== 'undefined') {
      longPressAnim = gsap.to(ringCircle, {
        strokeDashoffset: 0,
        duration: LONG_PRESS_MS / 1000,
        ease: 'linear',
        onComplete: function () {
          confirmLongPress(card, groupEl);
        },
      });
    }

    // 兜底 setTimeout
    longPressTimer = setTimeout(function () {
      confirmLongPress(card, groupEl);
    }, LONG_PRESS_MS);
  }

  /**
   * 取消长按
   */
  function cancelLongPress() {
    if (!isLongPressing) return;
    isLongPressing = false;

    if (longPressAnim && typeof gsap !== 'undefined') {
      longPressAnim.kill();
      longPressAnim = null;
    }
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }

    // 隐藏环形进度
    if (ringCircle) {
      ringCircle.style.display = 'none';
    }
    var hint = document.getElementById('longpress-hint');
    if (hint) hint.style.display = 'none';

    // 停止呼吸音
    if (audioManager && audioManager.stop) {
      audioManager.stop('breathing');
    }
  }

  /**
   * 长按确认 —— 跳过所有子场景，直接进入 B1
   */
  async function confirmLongPress(card, groupEl) {
    if (exiting) return;
    exiting = true;
    isLongPressing = false;

    // 停止呼吸音
    if (audioManager && audioManager.stop) {
      audioManager.stop('breathing');
    }

    // 记录全部访问（算作完整探索）
    var visited = State.get('visitOrder') || [];
    var allIds = ['a', 'b', 'c'];
    for (var i = 0; i < allIds.length; i++) {
      if (visited.indexOf(allIds[i]) === -1) {
        State.pushVisitOrder(allIds[i]);
      }
    }

    // 质量下降（跳过了深入探索）
    State.adjustQuality(-5);

    // 成功音效
    if (audioManager && audioManager.play) {
      audioManager.play('success_chime');
    }

    // 播放独白
    await playConvergenceMonologue();

    // "明天8点，手术室见" 文字渐显
    await playSurgeryNotice();
    await sleep(CONVERGE_DELAY_MS);

    // 闪白 → 黑屏 → B1
    await transitions.flashWhite(0.2);
    await sleep(400);

    // 清理环形进度
    if (ringCircle) {
      ringCircle.remove();
      ringCircle = null;
    }
    var ringBg = SVGUtils.svg().querySelector('circle[fill="none"][stroke="rgba(255,255,255,0.15)"]');
    if (ringBg) ringBg.remove();
    var hint = document.getElementById('longpress-hint');
    if (hint) hint.remove();

    SceneManager.goToScene('B1');
  }

  /**
   * 汇合触发 —— 三个入口全部访问完毕
   */
  async function triggerConvergence() {
    if (exiting) return;
    exiting = true;

    // 成功音效
    if (audioManager && audioManager.play) {
      audioManager.play('success_chime');
    }

    await playConvergenceMonologue();

    // "明天8点，手术室见" 文字渐显
    await playSurgeryNotice();

    // 等待 2 秒 → 转场
    await sleep(CONVERGE_DELAY_MS);

    // 清理环形进度
    if (ringCircle) {
      ringCircle.remove();
      ringCircle = null;
    }

    SceneManager.goToScene('B1');
  }

  /**
   * 显示"明天8点，手术室见"
   */
  async function playSurgeryNotice() {
    var noticeY = H - 140;

    var notice = SVGUtils.text(W / 2, noticeY, '明天8点，手术室见', {
      'text-anchor': 'middle',
      'font-size': 38,
      'font-weight': 700,
      'fill': '#ffffff',
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 6,
      opacity: 0,
      id: 'surgery-notice',
    });
    SVGUtils.svg().appendChild(notice);

    if (typeof gsap !== 'undefined') {
      await new Promise(function (resolve) {
        gsap.to(notice, {
          opacity: 1,
          duration: 1.0,
          ease: 'power2.inOut',
          onComplete: resolve,
        });
      });
    } else {
      notice.setAttribute('opacity', 1);
      await sleep(1000);
    }
  }

  /**
   * 播放汇合内心独白（文字动画）
   * 根据 state.expectationCorrect / state.chosenWords 动态选独白内容
   */
  async function playConvergenceMonologue() {
    var expectationCorrect = State.get('expectationCorrect');
    var chosenWords = State.get('chosenWords') || '';

    // 动态独白：三种情况
    var monologueText;
    if (chosenWords === '沉默') {
      monologueText = '连话都不想说了，还做什么手术。';
    } else if (expectationCorrect === false) {
      monologueText = '我真的知道会怎样吗？';
    } else {
      // expectationCorrect === true 且 chosenWords !== "沉默"
      monologueText = '我准备好了。';
    }

    // 前导铺垫文字（所有情况共用）
    var lines = [
      '你反复权衡过了。',
      '每一个可能性都像一条岔路，但最后都会汇向同一条终点——',
      monologueText,
    ];

    // 独白区域（画面中央偏下）
    var monoY = 860;

    for (var i = 0; i < lines.length; i++) {
      // 创建文字元素
      var txt = SVGUtils.text(W / 2, monoY, lines[i], {
        'text-anchor': 'middle',
        'font-size': 26,
        'fill': '#ffffff',
        'font-family': 'Noto Sans SC, sans-serif',
        'letter-spacing': 3,
        opacity: 0,
        id: 'mono-line-' + i,
      });
      SVGUtils.svg().appendChild(txt);

      // 淡入动画
      if (typeof gsap !== 'undefined') {
        await new Promise(function (resolve) {
          gsap.to(txt, {
            opacity: 1,
            duration: 0.8,
            ease: 'power2.inOut',
            onComplete: resolve,
          });
        });

        await sleep(1200);

        // 第一行和第二行淡出（第三行保留）
        if (i < lines.length - 1) {
          await new Promise(function (resolve) {
            gsap.to(txt, {
              opacity: 0,
              duration: 0.5,
              ease: 'power2.in',
              onComplete: resolve,
            });
          });
          txt.remove();
        }
      } else {
        txt.setAttribute('opacity', 1);
        await sleep(1500);
        if (i < lines.length - 1) {
          txt.remove();
        }
      }
    }

    // 第三行闪烁强调
    await sleep(400);
  }

  // ============================================================
  //  SceneManager 注册
  // ============================================================
  SceneManager.register('A3', {

    /**
     * enter — 进入场景
     */
    enter: async function (data) {
      // 重置状态
      exiting = false;
      isLongPressing = false;
      cardGroups = [];
      ringCircle = null;
      longPressTimer = null;
      longPressAnim = null;

      // 重置 SVG 画布
      var svg = SVGUtils.svg();
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      while (svg.firstChild) {
        svg.firstChild.remove();
      }

      // 添加 defs
      var defs = SVGUtils.create('defs');
      svg.appendChild(defs);

      // 播放环境音
      if (audioManager && audioManager.play) {
        audioManager.play('or_ambient', { volume: 0.25, loop: true });
      }

      // 入场动画
      await playEnterAnimation();

      State.setFlag('A3', 'entered', true);
    },

    /**
     * exit — 退出场景
     */
    exit: async function () {
      exiting = true;

      // 取消长按
      cancelLongPress();

      // 清理环形进度
      if (ringCircle) {
        ringCircle.remove();
        ringCircle = null;
      }
      var ringBg = SVGUtils.svg().querySelector('circle[fill="none"][stroke="rgba(255,255,255,0.15)"]');
      if (ringBg) ringBg.remove();
      var hint = document.getElementById('longpress-hint');
      if (hint) hint.remove();

      // 停止音效
      if (audioManager && audioManager.stop) {
        audioManager.stop('or_ambient');
        audioManager.stop('breathing');
      }

      // 清理独白文字 + 手术室见文字
      for (var i = 0; i < 3; i++) {
        var el = document.getElementById('mono-line-' + i);
        if (el) el.remove();
      }
      var notice = document.getElementById('surgery-notice');
      if (notice) notice.remove();
    },

  });

})();
