# =============================================================================
# DersYap — üretim imajı (Next.js standalone)
# =============================================================================
# Çok aşamalı derleme: bağımlılıklar ve derleme ayrı katmanlarda kalır, son
# imaja yalnızca çalışması gereken dosyalar taşınır.
# =============================================================================

# --- 1) Bağımlılıklar --------------------------------------------------------
FROM node:22-alpine AS deps
RUN corepack enable
WORKDIR /app
# .npmrc de kopyalanmalı: node-linker=hoisted ayarı burada okunuyor. Olmadan
# pnpm sembolik (.pnpm) düzeni kurar ve Next standalone dosya izleyicisi
# @swc/helpers alt dosyalarını atlar, konteyner çöker.
COPY package.json pnpm-lock.yaml* .npmrc* ./
RUN pnpm install --frozen-lockfile

# --- 2) Derleme --------------------------------------------------------------
FROM node:22-alpine AS builder
RUN corepack enable
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_* değişkenleri derleme anında tarayıcı paketine gömülür; bu yüzden
# çalışma anında değil, build sırasında verilmeleri gerekir.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm build

# --- 3) Çalışma ortamı -------------------------------------------------------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Root olmayan kullanıcı: konteyner ele geçirilse bile yetki sınırlı kalsın.
RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

# standalone çıktısı server.js ve gereken node_modules'ü içerir.
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

# Basit sağlık kontrolü: ana sayfa 200 dönüyor mu.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server.js"]
