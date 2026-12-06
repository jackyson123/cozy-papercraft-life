// EventBus 單例 — 所有模組溝通都經呢度（threejs-game-skills 模式）
// 事件名用 domain:action 格式，例如 player:move、game:coins、ui:toast
class EventBus {
  constructor() {
    this.handlers = {};
  }
  on(event, fn) {
    if (!this.handlers[event]) this.handlers[event] = new Set();
    this.handlers[event].add(fn);
    return () => this.off(event, fn);
  }
  once(event, fn) {
    const wrapper = (data) => {
      this.off(event, wrapper);
      fn(data);
    };
    return this.on(event, wrapper);
  }
  off(event, fn) {
    if (this.handlers[event]) this.handlers[event].delete(fn);
  }
  emit(event, data) {
    if (!this.handlers[event]) return;
    [...this.handlers[event]].forEach((fn) => {
      try { fn(data); } catch (e) { console.error('[EventBus]', event, e); }
    });
  }
  clear() {
    this.handlers = {};
  }
}

export const bus = new EventBus();
