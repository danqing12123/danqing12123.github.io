/**
 * GDocs.js — 临时文档操作封装
 *
 * 职责：
 * - 打开/写入/关闭文档（本地存储或导出文本）
 * - Phase 4 结局章节（SCENE_D2）用于保存玩家输入的话语
 *
 * 目前为骨架，Phase 4 实现时补充具体逻辑
 */

const GDocs = (() => {
  /**
   * 保存文本到文件（使用 Blob 下载）
   * @param {string} content — 文本内容
   * @param {string} filename — 文件名
   */
  function saveToFile(content, filename = 'last-words.txt') {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * 追加文本到 localStorage
   */
  function appendToStorage(key, content) {
    const existing = localStorage.getItem(key) || '';
    localStorage.setItem(key, existing + content + '\n---\n');
  }

  /**
   * 读取 localStorage 中的文本
   */
  function readFromStorage(key) {
    return localStorage.getItem(key) || '';
  }

  return { saveToFile, appendToStorage, readFromStorage };
})();
