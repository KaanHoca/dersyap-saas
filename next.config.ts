import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  /*
   * standalone çıktı: Docker imajının yalnızca çalışması için gereken dosyaları
   * içermesini sağlar (node_modules'ün tamamını değil). İmaj küçülür, kopyalama
   * hızlanır. .next/standalone altında kendi kendine yeten bir server.js üretir.
   */
  output: 'standalone',
}

export default nextConfig
