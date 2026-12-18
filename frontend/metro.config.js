const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite's web build ships a wa-sqlite WebAssembly binary.
// Metro must treat .wasm as an asset or the web bundle fails to resolve it.
config.resolver.assetExts.push('wasm');

module.exports = config;
