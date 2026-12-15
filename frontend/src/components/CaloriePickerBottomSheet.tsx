import React, { useCallback, useMemo, useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import BottomSheet, { BottomSheetScrollView, BottomSheetBackdrop } from '@gorhom/bottom-sheet';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WheelPicker from '@quidone/react-native-wheel-picker';
import { useTranslation } from 'react-i18next';
import { Colors, Spacing, BorderRadius, Typography } from '../constants';

const ITEM_HEIGHT = 48;

// Generate calorie options from 1000 to 4000 in steps of 50
function generateCalorieOptions(): { value: number; label: string }[] {
  const options: { value: number; label: string }[] = [];
  for (let cal = 1000; cal <= 4000; cal += 50) {
    options.push({ value: cal, label: String(cal) });
  }
  return options;
}

interface CaloriePickerBottomSheetProps {
  isVisible: boolean;
  currentCalories: number;
  onClose: () => void;
  onSelect: (calories: number) => void;
}

export function CaloriePickerBottomSheet({
  isVisible,
  currentCalories,
  onClose,
  onSelect,
}: CaloriePickerBottomSheetProps) {
  const { t } = useTranslation();
  const bottomSheetRef = useRef<BottomSheet>(null);
  const insets = useSafeAreaInsets();

  const calorieOptions = useMemo(() => generateCalorieOptions(), []);

  // Find the index of the current calorie value, default to 1800 if not found
  const initialIndex = useMemo(() => {
    const index = calorieOptions.findIndex((opt) => opt.value === currentCalories);
    if (index !== -1) return index;
    // Default to 1800 (index 16: (1800-1000)/50 = 16)
    return 16;
  }, [calorieOptions, currentCalories]);

  const [selectedIndex, setSelectedIndex] = useState(initialIndex);
  const [pickerKey, setPickerKey] = useState(0);

  // Reset selection when opened and force picker remount
  useEffect(() => {
    if (isVisible) {
      setSelectedIndex(initialIndex);
      // Force WheelPicker to remount for proper initialization
      setPickerKey((prev) => prev + 1);
    }
  }, [isVisible, initialIndex]);

  const snapPoints = useMemo(() => ['35%'], []);

  useEffect(() => {
    if (isVisible) {
      bottomSheetRef.current?.expand();
    } else {
      bottomSheetRef.current?.close();
    }
  }, [isVisible]);

  const handleSheetChanges = useCallback(
    (index: number) => {
      if (index === -1) {
        onClose();
      }
    },
    [onClose]
  );

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
    ),
    []
  );

  const handleConfirm = useCallback(() => {
    const selectedCalories = calorieOptions[selectedIndex]?.value ?? 1800;
    onSelect(selectedCalories);
    onClose();
  }, [calorieOptions, selectedIndex, onSelect, onClose]);

  const renderPickerItem = useCallback(({ item }: { item: { value: number; label: string } }) => (
    <Text style={styles.wheelItemText}>{item.label}</Text>
  ), []);

  // Convert to wheel picker format with index as value
  const pickerData = useMemo(() =>
    calorieOptions.map((opt, index) => ({ value: index, label: opt.label })),
    [calorieOptions]
  );

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.modalContainer}>
        <BottomSheet
          ref={bottomSheetRef}
          index={0}
          snapPoints={snapPoints}
          enableDynamicSizing={false}
          onChange={handleSheetChanges}
          backdropComponent={renderBackdrop}
          enablePanDownToClose
          enableOverDrag={false}
          enableContentPanningGesture={false}
          handleIndicatorStyle={styles.handleIndicator}
          backgroundStyle={styles.bottomSheetBackground}
        >
          <BottomSheetScrollView
            contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom || Spacing.md }]}
            scrollEnabled={false}
          >
            <Text style={styles.title}>{t('dietary.labels.calories')}</Text>

            <View style={styles.pickerRow}>
              <WheelPicker
                key={pickerKey}
                data={pickerData}
                value={selectedIndex}
                onValueChanged={({ item }) => setSelectedIndex(item.value)}
                itemHeight={ITEM_HEIGHT}
                width={120}
                visibleItemCount={3}
                renderItem={renderPickerItem}
                itemTextStyle={styles.wheelItemText}
                renderOverlay={() => null}
              />
              <Text style={styles.unitText}>kcal</Text>
            </View>

            <TouchableOpacity
              style={styles.confirmButton}
              onPress={handleConfirm}
              activeOpacity={0.8}
            >
              <Text style={styles.confirmText}>{t('confirm')}</Text>
            </TouchableOpacity>
          </BottomSheetScrollView>
        </BottomSheet>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
  },
  bottomSheetBackground: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.xl,
  },
  handleIndicator: {
    backgroundColor: Colors.border,
    width: 36,
  },
  contentContainer: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
  },
  title: {
    color: Colors.text,
    ...Typography.largeTitle,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  wheelItemText: {
    color: Colors.text,
    fontSize: 24,
    fontWeight: '500',
  },
  unitText: {
    color: Colors.textSecondary,
    fontSize: 24,
    fontWeight: '500',
    marginLeft: Spacing.sm,
    marginTop: -ITEM_HEIGHT / 2, // 向上偏移半个项目高度以对齐中心选中项
  },
  confirmButton: {
    backgroundColor: Colors.text,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    color: Colors.surface,
    fontSize: 17,
    fontWeight: '600',
  },
});
