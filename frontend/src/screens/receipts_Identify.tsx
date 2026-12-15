// src/screens/receipts_Identify.tsx

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../constants';

// ===== Gemini config (dev only – do NOT commit real key) =====
const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';
const MODEL_NAME = 'gemini-2.5-flash';
const GEMINI_ENDPOINT =
  `https://generativelanguage.googleapis.com/v1/models/${MODEL_NAME}:generateContent?key=${GEMINI_API_KEY}`;

type ReceiptItem = {
  name: string;
  quantity?: number | null;
  unit_price?: number | null;
  total_price?: number | null;
};

type ReceiptData = {
  store_name?: string | null;
  date?: string | null;
  currency?: string | null;
  items: ReceiptItem[];
  subtotal?: number | null;
  tax?: number | null;
  total?: number | null;
};

export function ReceiptsIdentifyScreen() {
  const insets = useSafeAreaInsets();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [loading, setLoading] = useState(false);
  const isEmptyState = !imageUri && !receipt && !loading;

  // ---------- Image selection ----------

  const handlePickFromGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      base64: true,
    });

    if (res.canceled) return;

    const asset = res.assets[0];
    setImageUri(asset.uri);
    setReceipt(null);

    if (!asset.base64) {
      Alert.alert('Error', 'Failed to read image data.');
      return;
    }

    await callGemini(asset.base64);
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please enable camera access in Settings.');
      return;
    }

    const res = await ImagePicker.launchCameraAsync({
      quality: 0.8,
      base64: true,
    });

    if (res.canceled) return;

    const asset = res.assets[0];
    setImageUri(asset.uri);
    setReceipt(null);

    if (!asset.base64) {
      Alert.alert('Error', 'Failed to read image data.');
      return;
    }

    await callGemini(asset.base64);
  };

  // ---------- Gemini OCR call ----------

  const callGemini = async (base64: string) => {
    try {
      setLoading(true);

      const prompt =
        'You are a receipt OCR and parser. ' +
        'Read the receipt image and return ONLY valid JSON (no explanation, no code fences). ' +
        'Use this exact JSON shape: ' +
        '{ "store_name": string | null, "date": string | null, "currency": string | null,' +
        '"items": [ { "name": string, "quantity": number | null, "unit_price": number | null, "total_price": number | null } ],' +
        '"subtotal": number | null, "tax": number | null, "total": number | null }.';

      const body = {
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: 'image/jpeg',
                  data: base64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1024,
        },
      };

      const resp = await fetch(GEMINI_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        console.error('Gemini error:', errText);
        throw new Error(`Gemini request failed: ${resp.status}`);
      }

      const data = await resp.json();

      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: any) => p.text || '')
          .join('') ?? '';

      if (!text) {
        throw new Error('Empty response from Gemini.');
      }

      const parsed = safeParseJson(text);
      if (!parsed) {
        throw new Error('Unable to parse JSON from Gemini response.');
      }

      // basic shape fallback
      const normalized: ReceiptData = {
        store_name: parsed.store_name ?? null,
        date: parsed.date ?? null,
        currency: parsed.currency ?? null,
        items: Array.isArray(parsed.items) ? parsed.items : [],
        subtotal: parsed.subtotal ?? null,
        tax: parsed.tax ?? null,
        total: parsed.total ?? null,
      };

      setReceipt(normalized);
    } catch (err: any) {
      console.error(err);
      Alert.alert('Recognition failed', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const safeParseJson = (text: string): any | null => {
    try {
      // remove possible code fences just in case
      let cleaned = text.trim();
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```json/i, '').replace(/^```/, '');
        cleaned = cleaned.replace(/```$/, '');
      }
      return JSON.parse(cleaned);
    } catch (e) {
      console.error('JSON parse error, raw text:', text);
      return null;
    }
  };

  // ---------- UI rendering ----------

  const renderSummaryCard = () => {
    if (!receipt) return null;
    return (
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>
          {receipt.store_name || 'Unknown store'}
        </Text>
        {!!receipt.date && (
          <Text style={styles.summaryText}>Date: {receipt.date}</Text>
        )}
        <Text style={styles.summaryText}>
          Total:{' '}
          {receipt.total != null
            ? `${receipt.currency || ''} ${receipt.total}`
            : 'N/A'}
        </Text>
        {receipt.subtotal != null && (
          <Text style={styles.summaryText}>
            Subtotal:{' '}
            {`${receipt.currency || ''} ${receipt.subtotal}`}
          </Text>
        )}
        {receipt.tax != null && (
          <Text style={styles.summaryText}>
            Tax:{' '}
            {`${receipt.currency || ''} ${receipt.tax}`}
          </Text>
        )}
      </View>
    );
  };

  const renderItems = () => {
    if (!receipt || !receipt.items || receipt.items.length === 0) {
      return (
        <Text style={styles.emptyHint}>
          No items detected yet. Please try another photo if this is unexpected.
        </Text>
      );
    }

    return (
      <View style={styles.itemsContainer}>
        {receipt.items.map((item, idx) => (
          <View key={idx} style={styles.itemCard}>
            <Text style={styles.itemName}>{item.name || 'Unnamed item'}</Text>
            <Text style={styles.itemLine}>
              Qty: {item.quantity != null ? item.quantity : 'N/A'}
            </Text>
            <Text style={styles.itemLine}>
              Unit price:{' '}
              {item.unit_price != null
                ? `${receipt.currency || ''} ${item.unit_price}`
                : 'N/A'}
            </Text>
            <Text style={styles.itemLine}>
              Total:{' '}
              {item.total_price != null
                ? `${receipt.currency || ''} ${item.total_price}`
                : 'N/A'}
            </Text>
          </View>
        ))}
      </View>
    );
  };

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + 24 },
        isEmptyState && styles.containerCentered,
      ]}
    >
      {/* Top buttons */}
      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.actionButton} onPress={handleTakePhoto}>
          <Text style={styles.actionButtonText}>Take photo</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={handlePickFromGallery}
        >
          <Text style={styles.actionButtonText}>Choose from gallery</Text>
        </TouchableOpacity>
      </View>

      {/* Image preview */}
      {imageUri && (
        <Image
          source={{ uri: imageUri }}
          style={styles.image}
          resizeMode="contain"
        />
      )}

      {loading && <ActivityIndicator style={{ marginTop: 16 }} />}

      {/* Result section */}
      <ScrollView style={styles.resultScroll} contentContainerStyle={{ paddingBottom: 24 }}>
        {renderSummaryCard()}
        {renderItems()}
      </ScrollView>
    </View>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: (Colors as any)?.background || '#ffffff',
  },
  containerCentered: {
    justifyContent: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: (Colors as any)?.primary || '#333333',
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
  image: {
    marginTop: 16,
    width: '100%',
    height: 260,
    borderRadius: 10,
  },
  resultScroll: {
    marginTop: 16,
  },
  summaryCard: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#f5f5f5',
    marginBottom: 12,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  summaryText: {
    fontSize: 14,
    marginTop: 2,
  },
  itemsContainer: {
    marginTop: 4,
  },
  itemCard: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  itemLine: {
    fontSize: 13,
    marginTop: 2,
  },
  emptyHint: {
    fontSize: 13,
    color: '#777777',
    marginTop: 8,
  },
});
