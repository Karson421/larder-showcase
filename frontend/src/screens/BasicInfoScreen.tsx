import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { useBlurTabBarHeight } from '../navigation/BlurTabBar';
import { Colors, Spacing, Typography, BorderRadius } from '../constants';
import type { RootStackParamList } from '../types';
import { fetchProfile, updateProfile } from '../services/profileService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

type BasicForm = {
  name: string;
  email: string;
  heightCm: string;
  weightKg: string;
};

export function BasicInfoScreen() {
  const navigation = useNavigation<NavigationProp>();
  const headerHeight = useBlurHeaderHeight();
  const tabBarHeight = useBlurTabBarHeight();
  const insets = useSafeAreaInsets();

  const [form, setForm] = useState<BasicForm>({
    name: 'Alex Chen',
    email: 'demo@example.com',
    heightCm: '170',
    weightKg: '60',
  });

  useEffect(() => {
    fetchProfile().then((data) => {
      setForm({
        name: data.name,
        email: data.email,
        heightCm: String(data.heightCm),
        weightKg: String(data.weightKg),
      });
    });
  }, []);

  const handleChange = (key: keyof BasicForm) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <BlurScreenWrapper title="Edit Info" showBackButton>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: headerHeight + Spacing.md,
            paddingBottom: tabBarHeight + insets.bottom + Spacing.lg,
          },
        ]}
      >
        <View style={styles.card}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Your name"
            value={form.name}
            onChangeText={handleChange('name')}
            autoCapitalize="words"
            returnKeyType="next"
          />

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="demo@example.com"
            value={form.email}
            onChangeText={handleChange('email')}
            keyboardType="email-address"
            autoCapitalize="none"
            returnKeyType="next"
          />

          <View style={styles.inlineRow}>
            <View style={styles.inlineField}>
              <Text style={styles.label}>Height (cm)</Text>
              <TextInput
                style={styles.input}
                placeholder="170"
                value={form.heightCm}
                onChangeText={handleChange('heightCm')}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.inlineField}>
              <Text style={styles.label}>Weight (kg)</Text>
              <TextInput
                style={styles.input}
                placeholder="60"
                value={form.weightKg}
                onChangeText={handleChange('weightKg')}
                keyboardType="numeric"
              />
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          activeOpacity={0.9}
          onPress={async () => {
            await updateProfile({
              name: form.name,
              email: form.email,
              heightCm: Number(form.heightCm),
              weightKg: Number(form.weightKg),
            });
            navigation.goBack();
          }}
        >
          <Text style={styles.primaryLabel}>Save</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} activeOpacity={0.8} onPress={() => navigation.goBack()}>
          <Text style={styles.secondaryLabel}>Cancel</Text>
        </TouchableOpacity>
      </ScrollView>
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.md,
    gap: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  label: {
    ...Typography.subhead,
    color: Colors.textSecondary,
  },
  input: {
    ...Typography.body,
    color: Colors.text,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  inlineRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  inlineField: {
    flex: 1,
    gap: Spacing.xs,
  },
  primaryButton: {
    backgroundColor: Colors.text,
    borderRadius: BorderRadius.round,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  primaryLabel: {
    ...Typography.bodyBold,
    color: Colors.surface,
  },
  secondaryButton: {
    borderRadius: BorderRadius.round,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  secondaryLabel: {
    ...Typography.body,
    color: Colors.text,
  },
});
