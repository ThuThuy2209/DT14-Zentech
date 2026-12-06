# ---- Stage 1: Build ----
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Generate Prisma 7 client vào src/generated/prisma
RUN npx prisma generate

# Build NestJS (compile src/ -> dist/, entry point là dist/main.js)
RUN npm run build

# ---- Stage 2: Production ----
FROM node:22-alpine AS production

WORKDIR /app

# Copy node_modules từ builder để các lệnh prisma migrate deploy và db:seed (tsx) chạy ổn định trong container
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules

# Copy toàn bộ dist (đã bao gồm dist/generated/prisma)
COPY --from=builder /app/dist ./dist

# Copy prisma schema, migrations, prisma.config.ts, generated client (dùng cho db:seed) và dữ liệu mẫu 25 hóa đơn
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/src/generated ./src/generated
COPY --from=builder /app/src/modules/invoices/data ./src/modules/invoices/data

# Đảm bảo thư mục uploads tồn tại trong container
RUN mkdir -p /app/uploads/documents /app/uploads/mock_invoices

EXPOSE 8080

CMD ["node", "dist/main.js"]
