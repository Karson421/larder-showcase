import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
} from 'react-native';
import { Audio } from 'expo-av';

// ================= 配置区域 =================
const GROQ_API_KEY = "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";
const API_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

// 声音阈值 (dB)：低于此值视为静音 (用于 Command 模式)
const SILENCE_THRESHOLD_DB = -45;
// Command 模式下的循环切片时长 (3秒)
const LOOP_DURATION_MS = 3000;

type VoiceMode = 'text_input' | 'command_loop';
type VoiceCommand = 'PREVIOUS_STEP' | 'NEXT_STEP' | 'START_TIMER' | 'RESET' | null;

// 🟢 修正：名字改回 VoiceInputTestScreen 以匹配你的导航配置
export function VoiceInputTestScreen() {
  // ================= 状态管理 =================
  const [mode, setMode] = useState<VoiceMode>('text_input'); // 当前模式

  // 通用状态
  const [resultText, setResultText] = useState("");          // 显示识别到的文本
  const [detectedCommand, setDetectedCommand] = useState<VoiceCommand>(null); // 指令状态
  const [isProcessing, setIsProcessing] = useState(false);   // API 请求中

  // Command Mode 专用状态
  const [isLooping, setIsLooping] = useState(false);         // 是否正在循环监听

  // Input Mode 专用状态
  const [isRecordingInput, setIsRecordingInput] = useState(false); // 是否正在按住录音

  // Refs (用于逻辑控制)
  const recordingRef = useRef<Audio.Recording | null>(null);
  const isLoopingRef = useRef(false);
  const isSpeakingRef = useRef(false);

  // ================= 初始化 =================
  useEffect(() => {
    async function setupAudio() {
      if (Platform.OS !== 'web') {
        const { status } = await Audio.requestPermissionsAsync();
        if (status !== 'granted') Alert.alert('Permission missing', 'Microphone needed.');

        // 设置音频模式：允许混音，允许静音模式下录音
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
        });
      }
    }
    setupAudio();

    // 卸载组件或切换模式时清理
    return () => {
      stopAllAudio();
    };
  }, []);

  // 切换模式时，强制停止所有正在进行的录音
  const handleModeSwitch = (newMode: VoiceMode) => {
    stopAllAudio();
    setMode(newMode);
    setResultText("");
    setDetectedCommand(null);
  };

  const stopAllAudio = async () => {
    // 停止循环逻辑
    isLoopingRef.current = false;
    setIsLooping(false);
    setIsRecordingInput(false);

    // 停止物理录音
    if (recordingRef.current) {
      try {
        await recordingRef.current.stopAndUnloadAsync();
      } catch (e) {}
      recordingRef.current = null;
    }
  };

  // ================= 模式 1: Text Input (按住说话) =================

  const startInputRecording = async () => {
    try {
      setResultText(""); // 清空上次结果
      console.log("Input Mode: Start Recording");

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setIsRecordingInput(true);
    } catch (err) {
      console.error("Start Error", err);
    }
  };

  const stopInputRecording = async () => {
    if (!recordingRef.current) return;

    console.log("Input Mode: Stop Recording");
    setIsRecordingInput(false);
    setIsProcessing(true);

    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;

      if (uri) {
        // Text 模式不需要特定指令 Prompt，可以用通用 Prompt
        await uploadToGroq(uri, 'text_input');
      }
    } catch (error) {
      console.error("Stop Error", error);
    } finally {
      setIsProcessing(false);
    }
  };

  // ================= 模式 2: Command Loop (免提循环) =================

  const toggleCommandLoop = () => {
    if (isLooping) {
      // 停止
      isLoopingRef.current = false;
      setIsLooping(false);
      // 这里的 recordingRef 清理由 useEffect 或下一次 loop check 处理
      setResultText("(Stopped)");
    } else {
      // 开始
      isLoopingRef.current = true;
      setIsLooping(true);
      setResultText("(Listening for commands...)");
      runLoopStep(); // 启动递归
    }
  };

  const runLoopStep = async () => {
    // 递归出口
    if (!isLoopingRef.current) return;

    try {
      isSpeakingRef.current = false; // 重置人声标记

      // 1. 开始录音 (带音量检测)
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
        (status) => {
          if (status.metering && status.metering > SILENCE_THRESHOLD_DB) {
            isSpeakingRef.current = true; // 听到声音了
          }
        },
        100
      );
      recordingRef.current = recording;

      // 2. 等待 3 秒
      await new Promise(resolve => setTimeout(resolve, LOOP_DURATION_MS));

      // 检查是否中途停止
      if (!isLoopingRef.current) {
        if (recordingRef.current) await recordingRef.current.stopAndUnloadAsync();
        return;
      }

      // 3. 停止并获取文件
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      recordingRef.current = null;

      // 4. 判断上传
      if (isSpeakingRef.current && uri) {
        // 异步上传，不阻塞下一次循环
        uploadToGroq(uri, 'command_loop');
      } else {
         console.log("Silence detected, skipping upload.");
      }

      // 5. 立即下一轮
      runLoopStep();

    } catch (e) {
      console.log("Loop Error", e);
      // 出错后稍作延迟再重启
      setTimeout(runLoopStep, 1000);
    }
  };

  // ================= 通用 API 上传逻辑 =================

  const uploadToGroq = async (uri: string, currentMode: VoiceMode) => {
    const formData = new FormData();
    // @ts-ignore
    formData.append('file', { uri, name: 'audio.m4a', type: 'audio/m4a' });
    formData.append('model', 'whisper-large-v3');

    // 关键区别：不同模式使用不同 Prompt
    if (currentMode === 'command_loop') {
      formData.append('prompt', 'Start, Next, Last, Reset, Previous, Back. User is cooking.');
    } else {
      formData.append('prompt', 'The user is dictating notes or recipes.');
    }

    formData.append('language', 'en');

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Type': 'multipart/form-data',
        },
        body: formData,
      });

      const data = await response.json();
      console.log("API RAW:", data); // 调试用

      if (data.text) {
        const cleanText = data.text.trim();

        // 过滤幻觉：如果返回的是 Prompt 本身，或者非常短，就忽略
        if (cleanText.includes("User is cooking") || cleanText.length < 2) return;

        if (currentMode === 'text_input') {
          // 模式 1: 直接显示所有文本
          setResultText(cleanText);
        } else {
          // 模式 2: 解析指令
          console.log("Command heard:", cleanText);
          const cmd = parseCommand(cleanText);
          if (cmd) {
            setDetectedCommand(cmd);
            setResultText(`Executed: ${cmd}`);
            // TODO: 这里可以调用 props 传进来的回调函数
          }
        }
      }
    } catch (e) {
      console.error("API Fail", e);
    }
  };

  // ================= UI 渲染 =================
  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>Voice Assistant</Text>

      {/* 1. 顶部模式切换开关 */}
      <View style={styles.switchContainer}>
        <TouchableOpacity
          style={[styles.switchBtn, mode === 'text_input' && styles.switchBtnActive]}
          onPress={() => handleModeSwitch('text_input')}
        >
          <Text style={[styles.switchText, mode === 'text_input' && styles.switchTextActive]}>
            Text Input
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.switchBtn, mode === 'command_loop' && styles.switchBtnActive]}
          onPress={() => handleModeSwitch('command_loop')}
        >
          <Text style={[styles.switchText, mode === 'command_loop' && styles.switchTextActive]}>
            Hands-free
          </Text>
        </TouchableOpacity>
      </View>

      {/* 2. 动态内容区域 */}
      <View style={styles.contentArea}>

        {/* --- 模式 A: 文字输入 --- */}
        {mode === 'text_input' && (
          <View style={styles.centerBox}>
            <Text style={styles.instructionText}>
              Hold the button to speak. Release to transcribe.
            </Text>

            <TouchableOpacity
              style={[
                styles.actionBtn,
                isRecordingInput ? styles.btnRed : styles.btnBlue,
                isProcessing && styles.btnDisabled
              ]}
              disabled={isProcessing}
              onPressIn={startInputRecording}  // 按下
              onPressOut={stopInputRecording}  // 松开
            >
              <Text style={styles.actionBtnText}>
                {isRecordingInput ? "Release to Send" : "Hold to Speak"}
              </Text>
            </TouchableOpacity>

            {isProcessing && <ActivityIndicator style={{marginTop: 20}} color="#000" />}
          </View>
        )}

        {/* --- 模式 B: 指令循环 --- */}
        {mode === 'command_loop' && (
          <View style={styles.centerBox}>
            <Text style={styles.instructionText}>
              Tap Start, then say "Next", "Back", or "Start Timer".
            </Text>

            <TouchableOpacity
              style={[
                styles.actionBtn,
                isLooping ? styles.btnRed : styles.btnGreen
              ]}
              onPress={toggleCommandLoop} // 点击切换
            >
              <Text style={styles.actionBtnText}>
                {isLooping ? "Stop Listening" : "Start Hands-free"}
              </Text>
            </TouchableOpacity>

            {/* 状态指示 */}
            {isLooping && (
              <View style={styles.loopIndicator}>
                <ActivityIndicator size="small" color="#2ecc71" />
                <Text style={{marginLeft: 8, color: '#2ecc71', fontWeight: 'bold'}}>
                  Listening for commands...
                </Text>
              </View>
            )}

            {/* 指令大字显示 */}
            {detectedCommand && (
              <View style={styles.commandDisplay}>
                <Text style={styles.commandLabel}>DETECTED:</Text>
                <Text style={styles.commandValue}>{detectedCommand}</Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* 3. 底部结果展示 (通用) */}
      <View style={styles.resultContainer}>
        <Text style={styles.resultLabel}>Result / Log:</Text>
        <ScrollView style={styles.resultScroll}>
          <Text style={styles.resultText}>
            {resultText || "Ready..."}
          </Text>
        </ScrollView>
      </View>
    </View>
  );
}

// 指令解析辅助函数
function parseCommand(rawText: string): VoiceCommand {
  const text = rawText.toLowerCase();
  if (text.includes('next') || text.includes('forward')) return 'NEXT_STEP';
  if (text.includes('last') || text.includes('previous') || text.includes('back')) return 'PREVIOUS_STEP';
  if (text.includes('start') || text.includes('begin')) return 'START_TIMER';
  if (text.includes('reset') || text.includes('restart')) return 'RESET';
  return null;
}

// 🔵 如果你的 App 以前是用 default import 导入这个文件的，请解开下面这行的注释：
// export default VoiceInputTestScreen;

// ================= 样式表 =================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7', paddingTop: 50, paddingHorizontal: 20 },
  headerTitle: { fontSize: 28, fontWeight: '800', textAlign: 'center', marginBottom: 20, color: '#1C1C1E' },

  // 顶部切换开关
  switchContainer: {
    flexDirection: 'row', backgroundColor: '#E5E5EA', borderRadius: 12, padding: 4, marginBottom: 30
  },
  switchBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  switchBtnActive: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 },
  switchText: { fontSize: 14, fontWeight: '600', color: '#8E8E93' },
  switchTextActive: { color: '#1C1C1E' },

  // 内容区域
  contentArea: { flex: 1, justifyContent: 'center' },
  centerBox: { alignItems: 'center', width: '100%' },
  instructionText: { color: '#8E8E93', marginBottom: 20, textAlign: 'center' },

  // 动作按钮
  actionBtn: {
    width: '80%', paddingVertical: 25, borderRadius: 20, alignItems: 'center',
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 5, elevation: 5
  },
  btnBlue: { backgroundColor: '#007AFF' },
  btnGreen: { backgroundColor: '#34C759' },
  btnRed: { backgroundColor: '#FF3B30' },
  btnDisabled: { backgroundColor: '#C7C7CC' },
  actionBtnText: { color: 'white', fontSize: 20, fontWeight: '700' },

  // 循环模式特有 UI
  loopIndicator: { flexDirection: 'row', marginTop: 20, alignItems: 'center' },
  commandDisplay: { marginTop: 30, padding: 15, backgroundColor: '#fff', borderRadius: 10, alignItems: 'center', width: '100%' },
  commandLabel: { fontSize: 12, color: '#8E8E93', fontWeight: '700' },
  commandValue: { fontSize: 24, color: '#007AFF', fontWeight: '800', marginTop: 5 },

  // 底部结果
  resultContainer: { height: 120, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 15, marginBottom: 20 },
  resultLabel: { fontSize: 12, color: '#C7C7CC', fontWeight: '600', marginBottom: 5 },
  resultScroll: { flex: 1 },
  resultText: { fontSize: 16, color: '#1C1C1E' },
});