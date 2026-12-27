import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the same build loads from file:// inside Electron/Tauri/Capacitor shells.
export default defineConfig({ plugins: [react()], base: './' });
