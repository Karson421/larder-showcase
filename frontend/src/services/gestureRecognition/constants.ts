// 手势类型常量
export const GESTURE_TYPES = {
  INDEX_ONLY: 'index_only',
  INDEX_MIDDLE: 'index_middle',
  FIST: 'fist',
  OPEN_PALM: 'open_palm',
} as const;

// 默认配置
export const DEFAULT_CONFIG = {
  enabled: false,
  sensitivity: 3, // 中等灵敏度，降低误判（1-5，3为中等）
  fistThreshold: 0.16, // 握拳阈值（更严格，需要握得更紧）
  // swipe/pinch 阈值保留在配置中，当前逻辑不使用
  swipeThreshold: 0.08,
  pinchThreshold: 0.2,
  pinchSwipeThreshold: 0.06,
  processingFPS: 15, // 适中的帧率，平衡性能和响应
  gestureCooldown: 800, // 增加冷却时间，减少连续误触发
  gestureCooldownSameMs: 1500, // 相同手势最小间隔
  gestureCooldownDifferentMs: 2000, // 不同手势最小间隔
} as const;

// MediaPipe 关键点索引
export const HAND_LANDMARKS = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_FINGER_MCP: 5,
  INDEX_FINGER_PIP: 6,
  INDEX_FINGER_DIP: 7,
  INDEX_FINGER_TIP: 8,
  MIDDLE_FINGER_MCP: 9,
  MIDDLE_FINGER_PIP: 10,
  MIDDLE_FINGER_DIP: 11,
  MIDDLE_FINGER_TIP: 12,
  RING_FINGER_MCP: 13,
  RING_FINGER_PIP: 14,
  RING_FINGER_DIP: 15,
  RING_FINGER_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
} as const;
