import { WebViewGestureService } from './WebViewGestureService';
import { GestureType, GestureConfig } from './types';
import { DEFAULT_CONFIG } from './constants';

/**
 * 手势识别服务（WebView + MediaPipe 方案）
 * 使用 WebView 加载 MediaPipe，在 Web 环境中运行，性能更好且更稳定
 */
export class GestureRecognitionService {
  private webViewService: WebViewGestureService;
  private config: GestureConfig = { ...DEFAULT_CONFIG };

  constructor() {
    this.webViewService = new WebViewGestureService();
  }

  /**
   * 初始化服务
   * @param cameraRef - 不再需要，WebView 内部处理相机
   */
  async initialize(cameraRef?: any): Promise<boolean> {
    try {
      const success = await this.webViewService.initialize();
      if (success) {
        console.log('[GestureRecognitionService] 初始化成功');
      } else {
        console.error('[GestureRecognitionService] 初始化失败');
      }
      return success;
    } catch (error) {
      console.error('[GestureRecognitionService] 初始化异常:', error);
      return false;
    }
  }

  /**
   * 设置手势回调
   */
  setOnGestureDetected(callback: (gesture: GestureType) => void) {
    this.webViewService.setOnGestureDetected(callback);
  }

  /**
   * 设置错误回调
   */
  setOnError(callback: (error: string) => void) {
    this.webViewService.setOnError(callback);
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<GestureConfig>) {
    this.config = { ...this.config, ...config };
    this.webViewService.updateConfig(config);
  }

  /**
   * 获取当前配置
   */
  getConfig(): GestureConfig {
    return this.webViewService.getConfig();
  }

  /**
   * 暂停处理
   */
  pause() {
    this.webViewService.stop();
  }

  /**
   * 恢复处理
   */
  resume() {
    this.webViewService.start();
  }

  /**
   * 获取 WebView 组件（需要在 React 组件中渲染）
   */
  getWebViewComponent() {
    return this.webViewService.getWebViewComponent();
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.webViewService.cleanup();
    console.log('[GestureRecognitionService] 已清理资源');
  }
}
