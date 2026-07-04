/**
 * SCENE_B2.js — 手术日·头架固定（长按忍耐 + 痛感模拟 + 失败3次降难度）
 *
 * 执行版细则（对应 脑机接口剧本_最后的赌注_执行版.md SCENE_B2）：
 *   2.2.1 头架虚影下降动画（GSAP translateY）
 *   2.2.2 长按进度条（baseSpeed=0.3%/frame，松手归零+failCount++）
 *   2.2.3 痛感模拟（30%进度 → 红色脉冲 + 震动）
 *   2.2.4 失败3次后难度降低（speed x2 + 医生提示）
 *   2.2.5 成功忍耐（100%进度）→ 转场 B3
 *
 * Phase 2.2 子任务：全部 📌 → ✅
 */

(function () {
  'use strict';

  // ── 私有状态 ──────────────────────────────────────────
  let svg = null;
  let destroyed = false;

  // 动画引用
  let headframeTimeline = null;    // 头架下降动画
  let progressInterval = null;     // 进度增长计时器
  let shakeAnimation = null;       // 震动动画 ID
  let pulseTimeline = null;        // 红色脉冲 GSAP timeline

  // 交互状态
  let progress = 0;                // 当前进度（0-100）
  let failCount = 0;               // 本次会话失败次数
  let difficultyReduced = false;   // 是否已降难度
  let isPressing = false;          // 是否正在长按
  let painTriggered = false;       // 30%痛感是否已触发
  let headframeContact = false;    // 头架是否已降到接触位置

  // 常量
  const BASE_SPEED = 0.3;          // 基础速度 %/frame（~16.67ms）
  const REDUCED_SPEED = 0.6;       // 降难度后速度
  const PAIN_THRESHOLD = 30;       // 痛感触发阈值
  const SHAKE_INTERVAL = 100;      // 震动频率 ms

  // ── SVG 元素引用 ──────────────────────────────────────
  let progressArc = null;          // 进度条环形 <circle>
  let progressText = null;         // 百分比文字
  let headframeGroup = null;       // 头架 <g> 组
  let painRing = null;             // 红色脉冲波纹
  let doctorText = null;           // 医生提示文字
  let hintText = null;             // 操作提示文字

  // ── 头架虚影下降（2.2.1）────────────────────────────
  function createHeadframe() {
    headframeGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    headframeGroup.setAttribute('id', 'b2-headframe');

    // 头架主体：金属环（半透明虚影）
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    ring.setAttribute('cx', 960);
    ring.setAttribute('cy', -300);   // 从上方外部开始
    ring.setAttribute('rx', 280);
    ring.setAttribute('ry', 180);
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', 'rgba(180,200,220,0.4)');
    ring.setAttribute('stroke-width', 6);
    ring.setAttribute('stroke-dasharray', '8 4');
    headframeGroup.appendChild(ring);

    // 四个固定钉（小圆）
    const pins = [
      { x: 960, y: -120, label: '前' },
      { x: 960, y: -480, label: '后' },
      { x: 680, y: -300, label: '左' },
      { x: 1240, y: -300, label: '右' },
    ];
    pins.forEach(p => {
      const pin = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      pin.setAttribute('cx', p.x);
      pin.setAttribute('cy', p.y);
      pin.setAttribute('r', 8);
      pin.setAttribute('fill', 'rgba(255,255,255,0.3)');
      pin.setAttribute('stroke', 'rgba(180,200,220,0.5)');
      pin.setAttribute('stroke-width', 2);
      headframeGroup.appendChild(pin);
    });

    svg.appendChild(headframeGroup);

    // 头架下降动画（GSAP）
    headframeTimeline = gsap.timeline({
      onComplete: () => {
        headframeContact = true;
        // 显示操作提示
        if (hintText) {
          gsap.to(hintText, { opacity: 0.8, duration: 0.5 });
        }
        console.log('[SCENE_B2] 头架已就位，等待用户长按');
      },
    });

    // 从上方缓缓降下（约 3 秒）
    gsap.set(headframeGroup, { attr: { transform: 'translate(0, 0)' } });
    headframeTimeline.to(headframeGroup, {
      attr: { transform: 'translate(0, 520)' },  // 降 520px 到画面中央
      duration: 3,
      ease: 'power2.inOut',
    });

    return headframeTimeline;
  }

  // ── 环形进度条（2.2.2）─────────────────────────────
  function createProgressRing() {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('id', 'b2-progress');

    // 背景环
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    bg.setAttribute('cx', 960);
    bg.setAttribute('cy', 800);
    bg.setAttribute('r', 80);
    bg.setAttribute('fill', 'none');
    bg.setAttribute('stroke', 'rgba(255,255,255,0.1)');
    bg.setAttribute('stroke-width', 8);
    g.appendChild(bg);

    // 进度环
    progressArc = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    progressArc.setAttribute('cx', 960);
    progressArc.setAttribute('cy', 800);
    progressArc.setAttribute('r', 80);
    progressArc.setAttribute('fill', 'none');
    progressArc.setAttribute('stroke', '#44aaff');
    progressArc.setAttribute('stroke-width', 8);
    progressArc.setAttribute('stroke-linecap', 'round');
    progressArc.setAttribute('stroke-dasharray', `${2 * Math.PI * 80}`);  // 502.65
    progressArc.setAttribute('stroke-dashoffset', `${2 * Math.PI * 80}`);
    progressArc.setAttribute('transform', 'rotate(-90, 960, 800)');
    g.appendChild(progressArc);

    // 百分比文字
    progressText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    progressText.setAttribute('x', 960);
    progressText.setAttribute('y', 810);
    progressText.setAttribute('text-anchor', 'middle');
    progressText.setAttribute('dominant-baseline', 'middle');
    progressText.setAttribute('fill', 'rgba(255,255,255,0.7)');
    progressText.setAttribute('font-size', '28');
    progressText.setAttribute('font-family', 'Noto Sans SC, sans-serif');
    progressText.textContent = '0%';
    g.appendChild(progressText);

    svg.appendChild(g);
  }

  // ── 红色脉冲波纹（2.2.3）────────────────────────────
  function createPainRing() {
    painRing = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    painRing.setAttribute('cx', 960);
    painRing.setAttribute('cy', 540);
    painRing.setAttribute('r', 10);
    painRing.setAttribute('fill', 'none');
    painRing.setAttribute('stroke', 'rgba(255,40,40,0.6)');
    painRing.setAttribute('stroke-width', 3);
    painRing.setAttribute('opacity', 0);
    svg.appendChild(painRing);
  }

  function triggerPain() {
    if (painTriggered) return;
    painTriggered = true;

    // 红色脉冲波纹 GSAP
    if (painRing) {
      gsap.set(painRing, { attr: { r: 10 }, opacity: 0.8 });
      pulseTimeline = gsap.timeline({ repeat: -1, yoyo: true });
      pulseTimeline.to(painRing, {
        attr: { r: 250 },
        opacity: 0.1,
        duration: 1.5,
        ease: 'power2.out',
      });
    }

    // 屏幕震动（用 GSAP 随机位移 #app）
    const app = document.getElementById('app');
    if (app) {
      shakeAnimation = gsap.to(app, {
        attr: {
          transform: `translate(${Math.random() * 8 - 4}, ${Math.random() * 8 - 4})`,
        },
        duration: 0.08,
        repeat: -1,
        yoyo: true,
        ease: 'none',
        onRepeat: function () {
          this.vars.attr.transform = `translate(${Math.random() * 8 - 4}, ${Math.random() * 8 - 4})`;
        },
      });
    }

    // 进度环变色（蓝色 → 红色）
    if (progressArc) {
      progressArc.setAttribute('stroke', '#ff4444');
    }

    console.log('[SCENE_B2] 痛感触发（30% 进度）');
  }

  function stopPain() {
    painTriggered = false;
    if (pulseTimeline) {
      pulseTimeline.kill();
      pulseTimeline = null;
    }
    if (painRing) {
      gsap.to(painRing, { opacity: 0, duration: 0.3 });
    }
    if (shakeAnimation) {
      shakeAnimation.kill();
      shakeAnimation = null;
    }
    // 恢复进度环颜色
    if (progressArc) {
      progressArc.setAttribute('stroke', '#44ff88');
    }
  }

  // ── 进度更新 ─────────────────────────────────────────
  function updateProgress() {
    const circumference = 2 * Math.PI * 80;
    const offset = circumference * (1 - progress / 100);
    if (progressArc) {
      progressArc.setAttribute('stroke-dashoffset', offset);
    }
    if (progressText) {
      progressText.textContent = `${Math.round(progress)}%`;
    }

    // 30% 痛感触发
    if (progress >= PAIN_THRESHOLD && !painTriggered) {
      triggerPain();
    }

    // 100% 完成
    if (progress >= 100) {
      completeHeadframe();
    }
  }

  function startProgress() {
    if (isPressing || destroyed) return;
    isPressing = true;

    // 如果头架还没降下来，不能开始
    if (!headframeContact) return;

    const speed = difficultyReduced ? REDUCED_SPEED : BASE_SPEED;

    progressInterval = setInterval(() => {
      if (!isPressing || destroyed) return;
      progress += speed;
      if (progress > 100) progress = 100;
      updateProgress();
    }, 16);  // ~60fps
  }

  function resetProgress() {
    isPressing = false;
    if (progressInterval) {
      clearInterval(progressInterval);
      progressInterval = null;
    }
    stopPain();

    if (progress > 0 && progress < 100) {
      failCount++;
      // 写入 State
      if (typeof State !== 'undefined') {
        State.set('B2_failCount', failCount);
      }
      console.log(`[SCENE_B2] 松手重置，failCount=${failCount}`);
    }

    // 失败3次降难度
    if (failCount >= 3 && !difficultyReduced) {
      difficultyReduced = true;
      if (typeof State !== 'undefined') {
        State.set('B2_difficultyReduced', true);
      }
      showDoctorHint();
    }

    // 进度归零
    progress = 0;
    updateProgress();
    // 恢复进度环颜色
    if (progressArc) {
      progressArc.setAttribute('stroke', '#44aaff');
    }
  }

  // ── 医生提示（2.2.4）───────────────────────────────
  function showDoctorHint() {
    if (!doctorText) {
      doctorText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      doctorText.setAttribute('x', 960);
      doctorText.setAttribute('y', 920);
      doctorText.setAttribute('text-anchor', 'middle');
      doctorText.setAttribute('dominant-baseline', 'middle');
      doctorText.setAttribute('fill', 'rgba(255,255,255,0.8)');
      doctorText.setAttribute('font-size', '24');
      doctorText.setAttribute('font-family', 'Noto Sans SC, sans-serif');
      doctorText.setAttribute('opacity', 0);
      svg.appendChild(doctorText);
    }
    doctorText.textContent = '医生："别紧张，我们慢一点。"（进度增长加快）';
    gsap.fromTo(doctorText, { opacity: 0 }, { opacity: 1, duration: 0.8 });
  }

  // ── 成功完成（2.2.5）─────────────────────────────────
  function completeHeadframe() {
    if (progressInterval) {
      clearInterval(progressInterval);
      progressInterval = null;
    }
    isPressing = false;
    stopPain();

    // 进度环变绿
    if (progressArc) {
      progressArc.setAttribute('stroke', '#44ff88');
    }

    // 头架变实（不再半透明）
    if (headframeGroup) {
      const ring = headframeGroup.querySelector('ellipse');
      if (ring) ring.setAttribute('stroke', 'rgba(100,180,220,0.8)');
    }

    // 文字提示
    const complete = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    complete.setAttribute('x', 960);
    complete.setAttribute('y', 960);
    complete.setAttribute('text-anchor', 'middle');
    complete.setAttribute('dominant-baseline', 'middle');
    complete.setAttribute('fill', '#44ff88');
    complete.setAttribute('font-size', '28');
    complete.setAttribute('font-family', 'Noto Sans SC, sans-serif');
    complete.setAttribute('opacity', 0);
    complete.textContent = '头架固定完成';
    svg.appendChild(complete);
    gsap.to(complete, { opacity: 1, duration: 0.6 });

    console.log('[SCENE_B2] 头架固定完成，2秒后转场 B3');

    // 2 秒后转场
    setTimeout(() => {
      if (destroyed) return;
      if (typeof SceneManager !== 'undefined') {
        SceneManager.goToScene('B3');
      }
    }, 2000);
  }

  // ── 事件处理 ─────────────────────────────────────────
  function bindEvents() {
    const app = document.getElementById('app');
    if (!app) return;

    // 鼠标/触摸：长按
    app.addEventListener('mousedown', onPressStart);
    app.addEventListener('mouseup', onPressEnd);
    app.addEventListener('mouseleave', onPressEnd);
    app.addEventListener('touchstart', onPressStart, { passive: false });
    app.addEventListener('touchend', onPressEnd);
    app.addEventListener('touchcancel', onPressEnd);
  }

  function onPressStart(e) {
    if (destroyed) return;
    e.preventDefault();
    startProgress();
  }

  function onPressEnd(e) {
    if (destroyed) return;
    if (isPressing) {
      resetProgress();
    }
  }

  function unbindEvents() {
    const app = document.getElementById('app');
    if (!app) return;
    app.removeEventListener('mousedown', onPressStart);
    app.removeEventListener('mouseup', onPressEnd);
    app.removeEventListener('mouseleave', onPressEnd);
    app.removeEventListener('touchstart', onPressStart);
    app.removeEventListener('touchend', onPressEnd);
    app.removeEventListener('touchcancel', onPressEnd);
  }

  // ── enter() — 场景入口 ──────────────────────────────
  async function enter() {
    destroyed = false;
    svg = document.getElementById('app');
    if (!svg) {
      console.error('[SCENE_B2] 找不到 #app SVG 元素');
      return;
    }
    while (svg.firstChild) svg.firstChild.remove();

    // 1. 深色背景
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', 1920);
    bg.setAttribute('height', 1080);
    bg.setAttribute('fill', '#060610');
    svg.appendChild(bg);

    
    // ★ 背景图
    const bgImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    bgImg.setAttribute('href', 'assets/images/backgrounds/bj/bg_06.png');
    bgImg.setAttribute('x', 0);
    bgImg.setAttribute('y', 0);
    bgImg.setAttribute('width', 1920);
    bgImg.setAttribute('height', 1080);
    bgImg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.appendChild(bgImg);

  console.log('[SCENE_B2] 进入场景（完整实现）');

    // 2. 读取 State 状态
    if (typeof State !== 'undefined') {
      failCount = State.get('B2_failCount') || 0;
      difficultyReduced = State.get('B2_difficultyReduced') || false;
    }

    // 3. 文字提示（渐显）
    hintText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    hintText.setAttribute('x', 960);
    hintText.setAttribute('y', 100);
    hintText.setAttribute('text-anchor', 'middle');
    hintText.setAttribute('fill', 'rgba(255,255,255,0.7)');
    hintText.setAttribute('font-size', '22');
    hintText.setAttribute('font-family', 'Noto Sans SC, sans-serif');
    hintText.setAttribute('opacity', 0);
    hintText.textContent = '会在头部固定一个立体框架，有点像牙科椅子，但更紧。局麻，你醒着。';
    svg.appendChild(hintText);

    // 4. 操作提示
    const opHint = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    opHint.setAttribute('id', 'b2-op-hint');
    opHint.setAttribute('x', 960);
    opHint.setAttribute('y', 1020);
    opHint.setAttribute('text-anchor', 'middle');
    opHint.setAttribute('fill', 'rgba(255,255,255,0.4)');
    opHint.setAttribute('font-size', '18');
    opHint.setAttribute('font-family', 'Noto Sans SC, sans-serif');
    opHint.textContent = '长按屏幕忍耐';
    svg.appendChild(opHint);

    // 5. 创建 UI 元素
    createHeadframe();
    createProgressRing();
    createPainRing();

    // 6. 绑定事件
    bindEvents();

    // 7. 文字渐显
    gsap.to(hintText, { opacity: 1, duration: 1.5, delay: 0.5 });

    // 8. 如果已经降难度，显示医生提示
    if (difficultyReduced) {
      showDoctorHint();
    }

    console.log('[SCENE_B2] 初始化完成（failCount=' + failCount + ', difficultyReduced=' + difficultyReduced + '）');
  }

  // ── exit() — 场景退出清理 ──────────────────────────
  async function exit() {
    destroyed = true;
    console.log('[SCENE_B2] 退出场景，清理资源');

    // 清理定时器
    if (progressInterval) {
      clearInterval(progressInterval);
      progressInterval = null;
    }
    isPressing = false;

    // 清理 GSAP
    if (headframeTimeline) {
      headframeTimeline.kill();
      headframeTimeline = null;
    }
    if (pulseTimeline) {
      pulseTimeline.kill();
      pulseTimeline = null;
    }
    if (shakeAnimation) {
      shakeAnimation.kill();
      shakeAnimation = null;
    }

    // 解绑事件
    unbindEvents();

    // 重置会话级变量
    progress = 0;
    painTriggered = false;
    headframeContact = false;

    // 注意：failCount 和 difficultyReduced 保留在 State 中
  }

  // ── 注册场景 ─────────────────────────────────────────
  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('B2', { enter, exit });
    console.log('[SCENE_B2] 已注册 — 手术日·头架固定（完整实现）');
  } else {
    console.error('[SCENE_B2] SceneManager 未找到，注册失败');
  }
})();
