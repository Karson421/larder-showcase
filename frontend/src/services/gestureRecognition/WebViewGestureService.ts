import React from 'react';
import { WebView } from 'react-native-webview';
import { View, StyleSheet } from 'react-native';
import { recognizeGesture } from './gestureClassifier';
import { GestureType, GestureConfig, HandLandmarks } from './types';
import { DEFAULT_CONFIG } from './constants';

// MediaPipe HTML 内容（内联）
const MEDIAPIPE_HTML = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>MediaPipe 手势识别</title>
  <style>
    body { margin: 0; padding: 0; overflow: hidden; background: transparent; }
    #video { display: none; }
    #canvas { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
  </style>
</head>
<body>
  <video id="video" autoplay playsinline></video>
  <canvas id="canvas"></canvas>
  <script>
    const MEDIAPIPE_SCRIPTS = [
      'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js',
      'https://cdn.jsdelivr.net/npm/@mediapipe/control_utils/control_utils.js',
      'https://cdn.jsdelivr.net/npm/@mediapipe/drawing_utils/drawing_utils.js',
      'https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js'
    ];

    function ensureMediaDevices() {
      if (typeof navigator === 'undefined') {
        sendMessage({ type: 'error', message: 'Navigator is undefined in this environment' });
        return false;
      }

      if (!navigator.mediaDevices) {
        navigator.mediaDevices = {};
      }

      if (!navigator.mediaDevices.getUserMedia) {
        const legacyGetUserMedia =
          navigator.getUserMedia ||
          navigator.webkitGetUserMedia ||
          navigator.mozGetUserMedia;

        if (!legacyGetUserMedia) {
          return false;
        }

        navigator.mediaDevices.getUserMedia = function (constraints) {
          return new Promise((resolve, reject) => {
            legacyGetUserMedia.call(navigator, constraints, resolve, reject);
          });
        };
      }
      return true;
    }

    function loadMediaPipeScripts(onComplete, onError) {
      let loaded = 0;

      const handleLoaded = () => {
        loaded += 1;
        if (loaded === MEDIAPIPE_SCRIPTS.length) {
          onComplete();
        }
      };

      MEDIAPIPE_SCRIPTS.forEach((url) => {
        const script = document.createElement('script');
        script.src = url;
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.onload = handleLoaded;
        script.onerror = () => onError(url);
        document.head.appendChild(script);
      });
    }
    let hands = null, camera = null, canvas = null, ctx = null, isInitialized = false;
    function initializeMediaPipe() {
      hands = new Hands({ locateFile: (file) => \`https://cdn.jsdelivr.net/npm/@mediapipe/hands/\${file}\` });
      hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
      hands.onResults(onResults);
      canvas = document.getElementById('canvas');
      ctx = canvas.getContext('2d');
      function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);
      isInitialized = true;
      sendMessage({ type: 'initialized', success: true });
    }
    function onResults(results) {
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        const handLandmarks = landmarks.map((landmark, index) => ({
          x: landmark.x, y: landmark.y, z: landmark.z,
          visibility: results.multiHandWorldLandmarks?.[0]?.[index]?.z || 0
        }));
        const xs = landmarks.map(l => l.x), ys = landmarks.map(l => l.y);
        sendMessage({ type: 'handLandmarks', data: {
          landmarks: handLandmarks,
          boundingBox: { xMin: Math.min(...xs), yMin: Math.min(...ys), xMax: Math.max(...xs), yMax: Math.max(...ys) },
          score: results.multiHandedness?.[0]?.score || 0.5
        }});
      } else {
        sendMessage({ type: 'handLandmarks', data: null });
      }
      ctx.restore();
    }
    function startCamera() {
      try {
        const video = document.getElementById('video');
        if (!video) {
          sendMessage({ type: 'cameraStarted', success: false, error: 'Video element not found' });
          return;
        }
        
        // 检查 Camera 类是否已加载
        if (typeof Camera === 'undefined') {
          sendMessage({ type: 'cameraStarted', success: false, error: 'Camera class not loaded' });
          return;
        }
        
        camera = new Camera(video, { 
          onFrame: async () => { 
            if (hands && video.readyState === video.HAVE_ENOUGH_DATA) {
              await hands.send({ image: video }); 
            }
          }, 
          width: 640, 
          height: 480 
        });
        
        camera.start()
          .then(() => sendMessage({ type: 'cameraStarted', success: true }))
          .catch((error) => sendMessage({ type: 'cameraStarted', success: false, error: error.message || 'Unknown error' }));
      } catch (error) {
        sendMessage({ type: 'cameraStarted', success: false, error: error.message || 'Failed to start camera' });
      }
    }
    function stopCamera() { 
      if (camera) { 
        camera.stop(); 
        camera = null; 
      } 
    }
    
    function sendMessage(message) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify(message));
      } else {
        console.log('MediaPipe Message:', message);
      }
    }
    
    // 将函数暴露到全局作用域，供 React Native 通过 injectJavaScript 调用
    window.handleStartCamera = startCamera;
    window.handleStopCamera = stopCamera;
    window.handleUpdateConfig = function(config) {
      if (hands && config) {
        hands.setOptions(config);
      }
    };

    if (!ensureMediaDevices()) {
      sendMessage({
        type: 'error',
        message:
          '此环境不支持 getUserMedia。请在支持摄像头访问的真实设备或带摄像头的模拟器上运行。',
      });
    } else {
      loadMediaPipeScripts(
        () => {
          setTimeout(() => {
            if (typeof Hands !== 'undefined' && typeof Camera !== 'undefined') {
              initializeMediaPipe();
            } else {
              sendMessage({
                type: 'error',
                message: 'MediaPipe libraries not loaded properly',
              });
            }
          }, 200);
        },
        (failedUrl) => {
          sendMessage({ type: 'error', message: 'Failed to load script: ' + failedUrl });
        }
      );
    }
    
    window.addEventListener('error', (event) => {
      sendMessage({ type: 'error', message: event.message || 'Unknown error' });
    });
  </script>
</body>
</html>
`;

/**
 * WebView + MediaPipe 手势识别服务
 * 使用 WebView 加载 MediaPipe，在 Web 环境中运行，性能更好且更稳定
 */
export class WebViewGestureService {
  private webViewRef: React.RefObject<WebView | null> =
    React.createRef<WebView | null>();
  private isInitialized = false;
  private initInProgress = false;
  private initPromise: Promise<boolean> | null = null;
  private isProcessing = false;
  private landmarksHistory: HandLandmarks[] = [];
  private lastGestureTime = 0;
  private lastGestureType: GestureType | null = null;
  private config: GestureConfig = { ...DEFAULT_CONFIG };
  private onGestureDetected?: (gesture: GestureType) => void;
  private onError?: (error: string) => void;
  private initPromiseResolve?: (value: boolean) => void;
  private initTimeout?: ReturnType<typeof setTimeout>;

  constructor() {}

  /**
   * 初始化服务
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      return true;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initInProgress = true;
    this.initPromise = new Promise((resolve) => {
      this.initPromiseResolve = resolve;
      this.initTimeout = setTimeout(() => {
        console.error('[WebViewGestureService] 初始化超时');
        this.resolveInitialization(false);
        this.onError?.(
          '手势识别初始化超时，可能是网络不稳定或相机权限未开启。请检查网络与相机权限后重试。'
        );
      }, 30000);
    });
    return this.initPromise;
  }

  /**
   * 解析初始化 Promise
   */
  private resolveInitialization(success: boolean) {
    if (this.initTimeout) {
      clearTimeout(this.initTimeout);
      this.initTimeout = undefined;
    }
    if (this.initPromiseResolve) {
      this.initPromiseResolve(success);
      this.initPromiseResolve = undefined;
    }
    this.initInProgress = false;
    this.initPromise = null;
  }

  /**
   * 开始手势识别
   */
  start() {
    if (!this.webViewRef.current) return;

    // 使用 injectJavaScript 执行代码来触发 startCamera
    this.webViewRef.current.injectJavaScript(`
      (function() {
        if (typeof startCamera === 'function' && isInitialized) {
          startCamera();
        } else if (typeof window.handleStartCamera === 'function') {
          window.handleStartCamera();
        }
      })();
      true;
    `);
  }

  /**
   * 停止手势识别
   */
  stop() {
    if (!this.webViewRef.current) return;

    // 使用 injectJavaScript 执行代码来触发 stopCamera
    this.webViewRef.current.injectJavaScript(`
      (function() {
        if (typeof stopCamera === 'function') {
          stopCamera();
        } else if (typeof window.handleStopCamera === 'function') {
          window.handleStopCamera();
        }
      })();
      true;
    `);
  }

  /**
   * 处理来自 WebView 的消息
   */
  private handleWebViewMessage = (event: any) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);

      switch (message.type) {
        case 'initialized':
          this.isInitialized = message.success;
          if (message.success) {
            console.log('[WebViewGestureService] MediaPipe 初始化成功');
            this.resolveInitialization(true);
            // 自动开始相机
            this.start();
          } else {
            this.resolveInitialization(false);
            this.onError?.('MediaPipe 初始化失败');
          }
          break;

        case 'cameraStarted':
          if (message.success) {
            console.log('[WebViewGestureService] 相机已启动');
          } else {
            this.onError?.(`相机启动失败: ${message.error || '未知错误'}`);
          }
          break;

        case 'handLandmarks':
          if (message.data) {
            this.processHandLandmarks(message.data);
          } else {
            // 没有检测到手部，清空历史（但保留最近一帧）
            if (this.landmarksHistory.length > 1) {
              this.landmarksHistory = [];
            }
          }
          break;

        case 'error':
          console.error(
            '[WebViewGestureService] WebView 错误:',
            message.message
          );
          this.resolveInitialization(false);
          this.onError?.(message.message);
          break;
      }
    } catch (error) {
      console.error('[WebViewGestureService] 处理消息失败:', error);
    }
  };

  /**
   * 处理手部关键点数据
   */
  private processHandLandmarks(data: any) {
    if (this.isProcessing) return;

    this.isProcessing = true;

    try {
      const landmarks: HandLandmarks = {
        landmarks: data.landmarks,
        boundingBox: data.boundingBox,
        score: data.score,
      };

      // 识别手势
      const gesture = recognizeGesture(landmarks, this.landmarksHistory, {
        sensitivity: this.config.sensitivity,
        fistThreshold: this.config.fistThreshold,
        swipeThreshold: this.config.swipeThreshold,
        pinchThreshold: this.config.pinchThreshold,
        pinchSwipeThreshold: this.config.pinchSwipeThreshold,
      });

      // 如果识别到手势，触发回调
      if (gesture && this.shouldTriggerGesture(gesture)) {
        this.onGestureDetected?.(gesture);
        this.lastGestureTime = Date.now();
        this.lastGestureType = gesture;
        console.log('[WebViewGestureService] 识别到手势:', gesture);
      }

      // 更新历史记录（保留最近8帧用于滑动检测）
      this.landmarksHistory.push(landmarks);
      if (this.landmarksHistory.length > 10) {
        this.landmarksHistory.shift();
      }
    } catch (error) {
      console.error('[WebViewGestureService] 处理关键点失败:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * 检查是否应该触发手势（冷却时间）
   */
  private shouldTriggerGesture(gesture: GestureType): boolean {
    const now = Date.now();
    const baseCooldown = this.config.gestureCooldown;
    const sameCooldown = this.config.gestureCooldownSameMs ?? baseCooldown;
    const differentCooldown = this.config.gestureCooldownDifferentMs ?? baseCooldown;
    const cooldown =
      this.lastGestureType && this.lastGestureType === gesture
        ? sameCooldown
        : differentCooldown;
    return now - this.lastGestureTime >= cooldown;
  }

  /**
   * 设置手势回调
   */
  setOnGestureDetected(callback: (gesture: GestureType) => void) {
    this.onGestureDetected = callback;
  }

  /**
   * 设置错误回调
   */
  setOnError(callback: (error: string) => void) {
    this.onError = callback;
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<GestureConfig>) {
    this.config = { ...this.config, ...config };

    if (this.webViewRef.current && config) {
      // 发送配置到 WebView
      const mediapipeConfig: any = {};
      if (config.sensitivity !== undefined) {
        // MediaPipe 的 minDetectionConfidence 和 minTrackingConfidence
        // 可以根据 sensitivity 调整
        const confidence = 0.3 + (config.sensitivity / 5) * 0.4; // 0.3-0.7
        mediapipeConfig.minDetectionConfidence = confidence;
        mediapipeConfig.minTrackingConfidence = confidence;
      }

      // 使用 injectJavaScript 更新配置
      this.webViewRef.current.injectJavaScript(`
        (function() {
          const config = ${JSON.stringify(mediapipeConfig)};
          if (typeof window.handleUpdateConfig === 'function') {
            window.handleUpdateConfig(config);
          } else if (hands && config) {
            hands.setOptions(config);
          }
        })();
        true;
      `);
    }
  }

  /**
   * 获取当前配置
   */
  getConfig(): GestureConfig {
    return { ...this.config };
  }

  /**
   * 清理资源
   */
  async cleanup() {
    this.stop();
    this.isInitialized = false;
    this.landmarksHistory = [];
    this.onGestureDetected = undefined;
    this.onError = undefined;
    this.lastGestureTime = 0;
    this.lastGestureType = null;
    this.initInProgress = false;
    this.initPromise = null;
    this.resolveInitialization(false);
    console.log('[WebViewGestureService] 已清理资源');
  }

  /**
   * 获取 WebView 组件（用于在 React 组件中渲染）
   */
  getWebViewComponent(): React.ReactElement {
    return React.createElement(
      View,
      { style: styles.container },
      React.createElement(WebView, {
        ref: this.webViewRef,
        source: { html: MEDIAPIPE_HTML, baseUrl: 'https://mediapipe.local/' },
        style: styles.webview,
        onMessage: this.handleWebViewMessage,
        javaScriptEnabled: true,
        domStorageEnabled: true,
        mediaPlaybackRequiresUserAction: false,
        allowsInlineMediaPlayback: true,
        allowsFullscreenVideo: true,
        originWhitelist: ['*'],
        mixedContentMode: 'always',
        mediaCapturePermissionGrantType: 'grant',
        onLoadEnd: () => {
          // WebView 加载完成后，等待一下再检查初始化状态
          console.log('[WebViewGestureService] WebView 加载完成');
        },
        onError: (syntheticEvent: any) => {
          const { nativeEvent } = syntheticEvent;
          console.error(
            '[WebViewGestureService] WebView 加载错误:',
            nativeEvent
          );
          this.onError?.('WebView 加载失败');
        },
        onHttpError: (syntheticEvent: any) => {
          const { nativeEvent } = syntheticEvent;
          console.error('[WebViewGestureService] HTTP 错误:', nativeEvent);
          this.onError?.('网络请求失败');
        },
      })
    );
  }
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0, // 隐藏 WebView，只用于处理
    pointerEvents: 'none', // 不拦截触摸事件
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
