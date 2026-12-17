# ---- Stage 1: Build (Biên dịch Prisma Client + NestJS) ----
FROM node:22.24.0-alpine AS builder

WORKDIR /app

# 1. Copy file cấu hình gói, TypeScript & Prisma trước (vì npm ci tự chạy postinstall: prisma generate cần tsconfig.json)
COPY package*.json .npmrc prisma.config.ts tsconfig*.json ./
COPY prisma ./prisma
RUN npm ci

# 2. Copy mã nguồn (uploads, test, .env đã bị loại qua .dockerignore) và build
COPY . .
RUN npm run build

# ---- Stage 2: Production ----
FROM node:22.24.0-alpine AS production

WORKDIR /app

# 1. Cài dependencies production + đúng bản prisma & tsx (bỏ vitest, vite, oxlint, prettier...)
# Đặt trước ENV NODE_ENV=production để npm không bỏ qua prisma & tsx khi cài
COPY package*.json .npmrc ./
RUN npm ci --omit=dev --ignore-scripts \
    && npm pkg delete devDependencies scripts.postinstall \
    && npm install --no-save prisma@7.10.1 tsx@4.23.15 \
    && npm cache clean --force

ENV NODE_ENV=production

# 2. Copy schema/migrations, code đã build và dữ liệu cần thiết từ Stage 1
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/generated ./src/generated
COPY --from=builder /app/src/modules/invoices/data ./src/modules/invoices/data

# 3. Tạo thư mục uploads (gồm cả emails) và cấp quyền ghi cho user non-root (node)
RUN mkdir -p /app/uploads/documents /app/uploads/mock_invoices /app/uploads/emails \
    && chown -R node:node /app/uploads

# 4. Chạy container bằng user không phải root (user node UID 1000 có sẵn trong image)
USER node

EXPOSE 8080

CMD ["node", "dist/main.js"]
