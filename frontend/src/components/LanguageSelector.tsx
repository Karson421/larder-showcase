import React, { useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Platform,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import BottomSheet, { BottomSheetScrollView, BottomSheetBackdrop } from '@gorhom/bottom-sheet';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { CheckCircle } from 'phosphor-react-native';
import { Circle } from 'lucide-react-native';
import { SymbolView } from 'expo-symbols';
import { useLanguage } from '../context/LanguageContext';
import { Colors, Spacing, Typography, BorderRadius } from '../constants';
import type { LanguageCode } from '../i18n';

interface LanguageSelectorProps {
  visible: boolean;
  onClose: () => void;
}

export function LanguageSelector({ visible, onClose }: LanguageSelectorProps) {
  const { t } = useTranslation();
  const { currentLanguage, changeLanguage, supportedLanguages } = useLanguage();
  const bottomSheetRef = useRef<BottomSheet>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) {
      bottomSheetRef.current?.expand();
    } else {
      bottomSheetRef.current?.close();
    }
  }, [visible]);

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

  const handleSelect = async (code: LanguageCode) => {
    await changeLanguage(code);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.modalContainer}>
        <BottomSheet
          ref={bottomSheetRef}
          index={0}
          enableDynamicSizing
          onChange={handleSheetChanges}
          backdropComponent={renderBackdrop}
          enablePanDownToClose
          enableOverDrag={false}
          handleIndicatorStyle={styles.handleIndicator}
          backgroundStyle={styles.bottomSheetBackground}
        >
          <BottomSheetScrollView
            contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom || Spacing.md }]}
            scrollEnabled={false}
          >
            <Text style={styles.title}>{t('settings.selectLanguage')}</Text>

            <View style={styles.optionsContainer}>
              {supportedLanguages.map((lang, index) => {
                const isSelected = currentLanguage === lang.code;
                const isLast = index === supportedLanguages.length - 1;

                return (
                  <TouchableOpacity
                    key={lang.code}
                    style={[styles.optionRow, isLast && styles.optionRowLast]}
                    onPress={() => handleSelect(lang.code)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.optionContent}>
                      <Text style={styles.optionText}>{lang.nativeName}</Text>
                      {lang.nativeName !== lang.name && (
                        <Text style={styles.optionSubtext}>{lang.name}</Text>
                      )}
                    </View>
                    <View style={styles.radioContainer}>
                      {isSelected ? (
                        Platform.OS === 'ios' ? (
                          <SymbolView name="checkmark.circle.fill" size={24} tintColor={Colors.text} />
                        ) : (
                          <CheckCircle size={24} color={Colors.text} weight="fill" />
                        )
                      ) : (
                        Platform.OS === 'ios' ? (
                          <SymbolView name="circle" size={24} tintColor={Colors.border} />
                        ) : (
                          <Circle size={24} color={Colors.border} />
                        )
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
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
  optionsContainer: {
    marginTop: Spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  optionRowLast: {
    borderBottomWidth: 0,
  },
  optionContent: {
    flex: 1,
  },
  optionText: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '500',
  },
  optionSubtext: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginTop: 2,
  },
  radioContainer: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
