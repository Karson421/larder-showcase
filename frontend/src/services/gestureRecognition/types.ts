// 手势类型定义
export type GestureType =
  | 'index_only' // 只伸出食指 → 下一步
  | 'index_middle' // 伸出食指和中指 → 上一步
  | 'fist' // 握拳 → 暂停/开始计时
  | 'open_palm'; // 张开手掌 → 继续/重置计时

// 手部关键点（基于 MediaPipe Hands 的 21 个关键点）
export interface HandLandmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

// 手部检测结果
export interface HandLandmarks {
  // 21个关键点，按 MediaPipe 顺序
  landmarks: HandLandmark[];
  // 手部边界框
  boundingBox?: {
    xMin: number;
    yMin: number;
    xMax: number;
    yMax: number;
  };
  // 手部分数（置信度）
  score?: number;
}

// 手势识别配置
export interface GestureConfig {
  enabled: boolean;
  sensitivity: number; // 1-5
  swipeThreshold: number;
  fistThreshold: number;
  pinchThreshold: number; // 捏合阈值（相对手部大小）
  pinchSwipeThreshold: number; // 捏合滑动阈值
  processingFPS: number;
  gestureCooldown: number;
  gestureCooldownSameMs: number; // 相同手势间隔
  gestureCooldownDifferentMs: number; // 不同手势间隔
}

// 手势识别状态
export interface GestureRecognitionState {
  isInitialized: boolean;
  isProcessing: boolean;
  lastGesture: GestureType | null;
  lastGestureTime: number;
  error: string | null;
}
