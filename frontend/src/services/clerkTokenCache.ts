import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

let secureStoreAvailable: boolean | null = null;

async function canUseSecureStore() {
  if (secureStoreAvailable !== null) {
    return secureStoreAvailable;
  }

  try {
    secureStoreAvailable = await SecureStore.isAvailableAsync();
  } catch {
    secureStoreAvailable = false;
  }

  return secureStoreAvailable;
}

export const clerkTokenCache = {
  async getToken(key: string) {
    const useSecureStore = await canUseSecureStore();

    if (useSecureStore) {
      try {
        return await SecureStore.getItemAsync(key);
      } catch {}
    }

    try {
      return await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async saveToken(key: string, token: string) {
    const useSecureStore = await canUseSecureStore();

    if (useSecureStore) {
      try {
        await SecureStore.setItemAsync(key, token);
        return;
      } catch {}
    }

    try {
      await AsyncStorage.setItem(key, token);
    } catch {
      // ignore persistence errors
    }
  },
};
