/**
 * State.js — 游戏状态管理
 *
 * 职责：
 * 1. 内存状态读写（get / set）
 * 2. localStorage 持久化（刷新页面后保留）
 * 3. resetState() 重置全部状态
 *
 * 状态字段（V2.0 执行版，共 26 个字段）：
 *
 * === Phase 1（前置章节）===
 * - operationQuality      : number   — 操作质量评分（初始 50）
 * - visitOrder            : string[] — A3 子场景访问顺序
 * - scenesVisited         : Object   — A3 子场景是否已访问 { a, b, c }
 * - allScenesVisited      : boolean  — 三场景全部完成标志
 * - expectationLevel      : number   — A3a 期望值滑杆位置(0-100)
 * - expectationCorrect    : boolean  — A3a 是否拉到中间(30-70%)
 * - chosenWords           : string   — A3b 选择的回应话语
 * - cardsMatched          : number   — A3c 拖入卡片数量
 * - successProbability    : number   — A3c 筛选后概率（固定55）
 *
 * === Phase 2（手术）===
 * - B2_failCount          : number   — B2 头架固定失败次数
 * - B2_difficultyReduced  : boolean  — B2 是否降低难度
 * - bleedingFixed         : boolean  — B3 意外1是否一次成功
 * - heartRate             : number   — B3 生命体征（心率，初始70）
 * - electrodeDepth        : number   — B4 最终正确的电极深度
 * - breathRhythmCorrect   : boolean  — B4 呼吸节奏游戏是否一次通过
 * - boneFragmentRemoved   : boolean  — B5 意外3是否成功清理碎骨
 * - boneFailCount         : number   — B5 意外3失败次数
 *
 * === Phase 3-4（恢复/结局）===
 * - firstSuccessWords     : string   — C1 第一次动手指时说的话
 * - C1_attempts           : number   — C1 第一次尝试次数
 * - psychologicalPressure : number   — D1 二次手术心理压力值
 * - secondSurgerySuccess  : boolean  — D1 二次手术是否成功
 * - finalChoice           : string   — C2-4 选A(再手术)或B(接受现状)
 * - finalWords            : string   — D2 最后一句话
 *
 * === 通用 ===
 * - sceneFlags            : Object   — 各场景触发过的标记
 * - totalTime             : number   — 总用时（秒）
 */

const State = (() => {
  const STORAGE_KEY = 'the-last-bet-state';

  // 默认状态（V2.0 执行版）
  const DEFAULT_STATE = {
    // Phase 1
    operationQuality: 50,
    visitOrder: [],
    scenesVisited: { a: false, b: false, c: false },
    allScenesVisited: false,
    expectationLevel: 0,
    expectationCorrect: false,
    chosenWords: '',
    cardsMatched: 0,
    successProbability: 0,

    // Phase 2（手术）
    B2_failCount: 0,
    B2_difficultyReduced: false,
    bleedingFixed: false,
    heartRate: 70,
    electrodeDepth: 0,
    breathRhythmCorrect: false,
    boneFragmentRemoved: false,
    boneFailCount: 0,

    // Phase 3-4（恢复/结局）
    firstSuccessWords: '',
    C1_attempts: 0,
    psychologicalPressure: 0,
    secondSurgerySuccess: false,
    finalChoice: '',
    finalWords: '',

    // 通用
    sceneFlags: {},
    totalTime: 0,
  };

  // 内存中的状态副本
  let memory = { ...DEFAULT_STATE };

  /**
   * 从 localStorage 加载状态（不存在则用默认值）
   */
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        memory = { ...DEFAULT_STATE, ...parsed };
        console.log('[State] 从 localStorage 恢复状态:', memory);
      } else {
        memory = { ...DEFAULT_STATE };
        console.log('[State] 使用默认初始状态');
      }
    } catch (err) {
      console.error('[State] localStorage 读取失败，使用默认状态:', err);
      memory = { ...DEFAULT_STATE };
    }
    return memory;
  }

  /**
   * 保存状态到 localStorage
   */
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
      console.log('[State] 状态已保存');
    } catch (err) {
      console.error('[State] localStorage 写入失败:', err);
    }
  }

  /**
   * 获取某个状态字段的值
   * @param {string} key — 字段名
   * @returns {*} 字段值
   */
  function get(key) {
    if (key === undefined) return { ...memory };
    return memory[key] !== undefined ? memory[key] : DEFAULT_STATE[key];
  }

  /**
   * 设置某个状态字段的值，并自动持久化
   * @param {string} key — 字段名
   * @param {*} value — 新值
   */
  function set(key, value) {
    memory[key] = value;
    save();
  }

  /**
   * 增加 operationQuality 分数（带上下限保护）
   * @param {number} delta — 增加的值（可为负数表示扣分）
   * @returns {number} 新的分数
   */
  function adjustQuality(delta) {
    memory.operationQuality = Math.max(0, Math.min(100, memory.operationQuality + delta));
    save();
    console.log(`[State] operationQuality: ${memory.operationQuality} (${delta >= 0 ? '+' : ''}${delta})`);
    return memory.operationQuality;
  }

  /**
   * 追加访问顺序（A3 子场景）
   * @param {string} subScene — 子场景标识（"a"/"b"/"c"）
   */
  function pushVisitOrder(subScene) {
    if (!memory.visitOrder.includes(subScene)) {
      memory.visitOrder.push(subScene);
    }
    save();
    console.log('[State] visitOrder:', memory.visitOrder);
  }

  /**
   * 设置场景标记
   * @param {string} sceneId — 场景 ID
   * @param {string} flag — 标记名
   * @param {*} value — 标记值（默认 true）
   */
  function setFlag(sceneId, flag, value = true) {
    if (!memory.sceneFlags[sceneId]) {
      memory.sceneFlags[sceneId] = {};
    }
    memory.sceneFlags[sceneId][flag] = value;
    save();
  }

  /**
   * 获取场景标记
   */
  function getFlag(sceneId, flag) {
    return memory.sceneFlags[sceneId] && memory.sceneFlags[sceneId][flag];
  }

  /**
   * 累加总用时
   * @param {number} seconds — 增加的秒数
   */
  function addTime(seconds) {
    memory.totalTime += seconds;
    save();
  }

  /**
   * 重置所有状态（回到初始值）
   */
  function resetState() {
    memory = { ...DEFAULT_STATE };
    save();
    console.log('[State] 状态已重置');
    return memory;
  }

  /**
   * 标记子场景已访问，自动检测是否全部完成
   * @param {string} subScene — 子场景标识（"a"/"b"/"c"）
   */
  function markSceneVisited(subScene) {
    if (memory.scenesVisited[subScene] !== undefined) {
      memory.scenesVisited[subScene] = true;
    }
    // 自动检测：abc 全部访问 → 设置 allScenesVisited
    if (memory.scenesVisited.a && memory.scenesVisited.b && memory.scenesVisited.c) {
      memory.allScenesVisited = true;
      console.log('[State] 全部三个子场景已访问 → allScenesVisited = true');
    }
    save();
  }

  /**
   * 获取期望值滑杆推荐区间（30-70%）
   * @returns {{ min: 30, max: 70 }}
   */
  function getExpectationRange() {
    return { min: 30, max: 70 };
  }

  /**
   * 清除 localStorage 中的状态（完全清除）
   */
  function clearStorage() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      memory = { ...DEFAULT_STATE };
      console.log('[State] localStorage 已清除');
    } catch (err) {
      console.error('[State] localStorage 清除失败:', err);
    }
  }

  // 初始化：自动加载
  load();

  // 公开 API
  return {
    get, set, save, load,
    adjustQuality, pushVisitOrder,
    markSceneVisited, getExpectationRange,
    setFlag, getFlag,
    addTime,
    resetState, clearStorage,
  };
})();
