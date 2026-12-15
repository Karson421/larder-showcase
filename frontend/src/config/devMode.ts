/**
 * Development Mode Configuration
 *
 * When DEV_MODE is enabled:
 * - Homepage sections use hardcoded recipes with AI-generated local images
 * - No backend API calls for For You, Quick & Easy, Popular This Week
 * - Perfect for UI development without worrying about recipe cover images
 *
 * To enable: Set EXPO_PUBLIC_DEV_MODE=true in .env file
 * Default: false (uses backend API)
 */

export const DEV_MODE = process.env.EXPO_PUBLIC_DEV_MODE === 'true';

// Log dev mode status on startup
if (DEV_MODE) {
  console.log('🛠️ DEV_MODE enabled: Using hardcoded recipes with local images');
}
