import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig, type Plugin } from 'vite';

const commitSha = (process.env.GITHUB_SHA ?? process.env.CF_PAGES_COMMIT_SHA ?? '').slice(0, 12);
const appVersion = commitSha ? `${commitSha}-${Date.now()}` : `dev-${Date.now()}`;

function versionManifestPlugin(version: string): Plugin {
  return {
    name: 'feedlog-version-manifest',
    apply: 'build',
    generateBundle() {
      // 멀티 환경(client/worker) 빌드 시 클라이언트 번들에만 version.json을 출력한다.
      if (this.environment && this.environment.name !== 'client') {
        return;
      }
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version, builtAt: new Date().toISOString() }),
      });
    },
  };
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  build: {
    // 프로덕션 소스맵 생성 금지 (소스 노출 방지)
    sourcemap: false,
  },
  plugins: [
    react(),
    versionManifestPlugin(appVersion),
    cloudflare({
      configPath: './wrangler.jsonc',
    }),
  ],
});
