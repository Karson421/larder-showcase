import { HandLandmarks, GestureType } from './types';
import { GESTURE_TYPES, HAND_LANDMARKS } from './constants';

/**
 * 检测滑动手势
 * 基于食指指尖（索引8）的位置变化
 */
export function detectSwipe(
  currentLandmarks: HandLandmarks,
  previousLandmarks: HandLandmarks[],
  sensitivity: number,
  baseThreshold: number
): GestureType | null {
  // 需要至少3帧历史数据，确保有足够的移动轨迹
  if (previousLandmarks.length < 3) return null;

  // MediaPipe 关键点索引：8 = 食指指尖
  const currentTip =
    currentLandmarks.landmarks[HAND_LANDMARKS.INDEX_FINGER_TIP];
  const historyAvg = previousLandmarks.reduce(
    (acc, frame) => {
      const tip = frame.landmarks[HAND_LANDMARKS.INDEX_FINGER_TIP];
      acc.x += tip.x;
      acc.y += tip.y;
      return acc;
    },
    { x: 0, y: 0 }
  );
  historyAvg.x /= previousLandmarks.length;
  historyAvg.y /= previousLandmarks.length;

  // 计算移动向量（归一化坐标）
  const deltaY = currentTip.y - historyAvg.y;
  const deltaX = currentTip.x - historyAvg.x;

  // 灵敏度调整（sensitivity 1-5，转换为阈值）
  // 灵敏度越高（5），阈值越低，更容易触发
  // 降低系数从 0.015 到 0.02，让阈值更高，减少误判
  const dynamicThreshold = Math.max(baseThreshold, (6 - sensitivity) * 0.02);

  // 判断方向（优先检测较大的移动）
  const absDeltaY = Math.abs(deltaY);
  const absDeltaX = Math.abs(deltaX);

  // 要求移动方向必须明显（至少是另一个方向的1.5倍），避免斜向移动误判
  const directionRatio = 2;

  // 如果垂直移动更明显
  if (absDeltaY > absDeltaX * directionRatio && absDeltaY > dynamicThreshold) {
    if (deltaY < -dynamicThreshold) return GESTURE_TYPES.SWIPE_UP;
    if (deltaY > dynamicThreshold) return GESTURE_TYPES.SWIPE_DOWN;
  }

  // 如果水平移动更明显
  if (absDeltaX > absDeltaY * directionRatio && absDeltaX > dynamicThreshold) {
    if (deltaX < -dynamicThreshold) return GESTURE_TYPES.SWIPE_LEFT;
    if (deltaX > dynamicThreshold) return GESTURE_TYPES.SWIPE_RIGHT;
  }

  return null;
}

function isFingerExtended(landmarks: HandLandmarks, tip: number, pip: number, mcp: number): boolean {
  const tipPoint = landmarks.landmarks[tip];
  const pipPoint = landmarks.landmarks[pip];
  const mcpPoint = landmarks.landmarks[mcp];
  return tipPoint.y < pipPoint.y && tipPoint.y < mcpPoint.y;
}

function isIndexOnly(landmarks: HandLandmarks): boolean {
  const indexExtended = isFingerExtended(
    landmarks,
    HAND_LANDMARKS.INDEX_FINGER_TIP,
    HAND_LANDMARKS.INDEX_FINGER_PIP,
    HAND_LANDMARKS.INDEX_FINGER_MCP
  );
  const middleExtended = isFingerExtended(
    landmarks,
    HAND_LANDMARKS.MIDDLE_FINGER_TIP,
    HAND_LANDMARKS.MIDDLE_FINGER_PIP,
    HAND_LANDMARKS.MIDDLE_FINGER_MCP
  );
  const ringExtended = isFingerExtended(
    landmarks,
    HAND_LANDMARKS.RING_FINGER_TIP,
    HAND_LANDMARKS.RING_FINGER_PIP,
    HAND_LANDMARKS.RING_FINGER_MCP
  );
  const pinkyExtended = isFingerExtended(
    landmarks,
    HAND_LANDMARKS.PINKY_TIP,
    HAND_LANDMARKS.PINKY_PIP,
    HAND_LANDMARKS.PINKY_MCP
  );
  return indexExtended && !middleExtended && !ringExtended && !pinkyExtended;
}

function isIndexMiddle(landmarks: HandLandmarks): boolean {
  const indexExtended = isFingerExtended(
    landmarks,
    HAND_LANDMARKS.INDEX_FINGER_TIP,
    HAND_LANDMARKS.INDEX_FINGER_PIP,
    HAND_LANDMARKS.INDEX_FINGER_MCP
  );
  const middleExtended = isFingerExtended(
    landmarks,
    HAND_LANDMARKS.MIDDLE_FINGER_TIP,
    HAND_LANDMARKS.MIDDLE_FINGER_PIP,
    HAND_LANDMARKS.MIDDLE_FINGER_MCP
  );
  const ringExtended = isFingerExtended(
    landmarks,
    HAND_LANDMARKS.RING_FINGER_TIP,
    HAND_LANDMARKS.RING_FINGER_PIP,
    HAND_LANDMARKS.RING_FINGER_MCP
  );
  const pinkyExtended = isFingerExtended(
    landmarks,
    HAND_LANDMARKS.PINKY_TIP,
    HAND_LANDMARKS.PINKY_PIP,
    HAND_LANDMARKS.PINKY_MCP
  );
  return indexExtended && middleExtended && !ringExtended && !pinkyExtended;
}

/**
 * 检测握拳手势
 * 所有手指的指尖都靠近手腕
 * 根据手部在画面中的大小（距离屏幕的远近）动态调整阈值
 */
export function isFist(landmarks: HandLandmarks, threshold: number): boolean {
  const wrist = landmarks.landmarks[HAND_LANDMARKS.WRIST];
  const fingerTips = [
    landmarks.landmarks[HAND_LANDMARKS.THUMB_TIP],
    landmarks.landmarks[HAND_LANDMARKS.INDEX_FINGER_TIP],
    landmarks.landmarks[HAND_LANDMARKS.MIDDLE_FINGER_TIP],
    landmarks.landmarks[HAND_LANDMARKS.RING_FINGER_TIP],
    landmarks.landmarks[HAND_LANDMARKS.PINKY_TIP],
  ];

  // 计算每个指尖到手腕的距离
  const distances = fingerTips.map((tip) => {
    const dx = tip.x - wrist.x;
    const dy = tip.y - wrist.y;
    return Math.sqrt(dx * dx + dy * dy);
  });

  // 根据手部在画面中的大小动态调整阈值
  // boundingBox 越大 = 手离屏幕越近，需要更小的阈值
  // boundingBox 越小 = 手离屏幕越远，需要更大的阈值
  let adjustedThreshold = threshold;
  if (landmarks.boundingBox) {
    const boxWidth = landmarks.boundingBox.xMax - landmarks.boundingBox.xMin;
    const boxHeight = landmarks.boundingBox.yMax - landmarks.boundingBox.yMin;
    const boxSize = Math.max(boxWidth, boxHeight); // 手部在画面中的大小（归一化）

    // 手部大小范围通常在 0.1-0.8 之间
    // 如果手部很大（>0.5，离屏幕近），降低阈值（更容易识别）
    // 如果手部很小（<0.3，离屏幕远），提高阈值（需要握得更紧）
    if (boxSize > 0.5) {
      // 手离屏幕近，透视效果导致距离变小，使用更小的阈值
      adjustedThreshold = threshold * 0.7; // 降低30%
    } else if (boxSize < 0.3) {
      // 手离屏幕远，使用更大的阈值
      adjustedThreshold = threshold * 1.3; // 提高30%
    }
    // 中等大小（0.3-0.5）使用原始阈值
  }

  // 如果所有指尖都靠近手腕（距离小于调整后的阈值），判定为握拳
  return distances.every((dist) => dist < adjustedThreshold);
}

/**
 * 检测张开手掌手势
 * 所有手指都伸直
 */
export function isOpenPalm(landmarks: HandLandmarks): boolean {
  // 检查每个手指是否伸直
  // 通过比较指尖和指根的位置关系
  const fingers = [
    {
      tip: landmarks.landmarks[HAND_LANDMARKS.INDEX_FINGER_TIP],
      pip: landmarks.landmarks[HAND_LANDMARKS.INDEX_FINGER_PIP],
      mcp: landmarks.landmarks[HAND_LANDMARKS.INDEX_FINGER_MCP],
    },
    {
      tip: landmarks.landmarks[HAND_LANDMARKS.MIDDLE_FINGER_TIP],
      pip: landmarks.landmarks[HAND_LANDMARKS.MIDDLE_FINGER_PIP],
      mcp: landmarks.landmarks[HAND_LANDMARKS.MIDDLE_FINGER_MCP],
    },
    {
      tip: landmarks.landmarks[HAND_LANDMARKS.RING_FINGER_TIP],
      pip: landmarks.landmarks[HAND_LANDMARKS.RING_FINGER_PIP],
      mcp: landmarks.landmarks[HAND_LANDMARKS.RING_FINGER_MCP],
    },
    {
      tip: landmarks.landmarks[HAND_LANDMARKS.PINKY_TIP],
      pip: landmarks.landmarks[HAND_LANDMARKS.PINKY_PIP],
      mcp: landmarks.landmarks[HAND_LANDMARKS.PINKY_MCP],
    },
  ];

  // 对于每个手指，检查指尖是否在指根上方（手指伸直）
  // 手指伸直：指尖的 y 坐标小于指根
  return fingers.every((finger) => {
    return finger.tip.y < finger.pip.y && finger.tip.y < finger.mcp.y;
  });
}

/**
 * 主手势识别函数
 * 优先级：滑动 > 握拳 > 张开手掌
 * 这样可以让动态手势（滑动）优先于静态手势（握拳/张开手掌）
 */
export function recognizeGesture(
  currentLandmarks: HandLandmarks,
  previousLandmarks: HandLandmarks[],
  config: {
    sensitivity: number;
    fistThreshold: number;
    swipeThreshold: number;
    pinchThreshold: number;
    pinchSwipeThreshold: number;
  }
): GestureType | null {
  // 1. 固定手势：只伸出食指
  if (isIndexOnly(currentLandmarks)) {
    return GESTURE_TYPES.INDEX_ONLY;
  }

  // 2. 固定手势：伸出食指和中指
  if (isIndexMiddle(currentLandmarks)) {
    return GESTURE_TYPES.INDEX_MIDDLE;
  }

  // 3. 检测握拳（静态手势）
  if (isFist(currentLandmarks, config.fistThreshold)) {
    return GESTURE_TYPES.FIST;
  }

  // 4. 检测张开手掌（静态手势）
  if (isOpenPalm(currentLandmarks)) {
    return GESTURE_TYPES.OPEN_PALM;
  }

  return null;
}
