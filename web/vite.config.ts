import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Vue 3 + TS 应用构建（纯 Vue 渲染架构）：
 *   入口 web/index.html → 产物 public/index.html + public/app/vue-app.js(+chunks)。
 *   服务端 static.ts 直接把 public/index.html 当后台首页，/app/* 资源路径不变。
 */
function cleanAppDir(): Plugin {
  return {
    name: 'clean-app-dir',
    buildStart() {
      // 旧 chunk 带 hash 会越积越多；只清构建产物目录，不动 public 下的运行数据（cards / greetings / msg-media 等）
      fs.rmSync(path.resolve(__dirname, '../public/app'), { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  root: __dirname,
  plugins: [vue(), cleanAppDir()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: path.resolve(__dirname, '../public'),
    emptyOutDir: false,
    cssCodeSplit: false,
    sourcemap: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'index.html'),
      output: {
        entryFileNames: 'app/vue-app.js',
        chunkFileNames: 'app/chunks/[name]-[hash].js',
        assetFileNames: 'app/[name][extname]',
      },
    },
  },
});
