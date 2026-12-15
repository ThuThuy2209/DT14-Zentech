# ---- Stage 1: Build ----
FROM node:24.22.1-alpine AS builder

WORKDIR /app

# Copy package*.json và cài thư viện trước để tận dụng cache khi chỉ sửa code
COPY package*.json ./

# Cài đặt dependencies (bao gồm cả devDependencies) để build (xóa node_modules cũ nếu có)
RUN npm ci

# Copy mã nguồn vào (file thừa & .env đã được loại bỏ qua .dockerignore)
COPY . .

# Dùng /api/v1 để 1 image chạy mọi server (Nginx sẽ proxy sang backend)
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=${VITE_API_URL}

# Build ra thư mục tĩnh /app/dist
RUN npm run build

# ---- Stage 2: Production (Nginx chạy non-root) ----
FROM nginx/nginx-unprivileged:1.30.9-alpine-slim AS production

# Copy cấu hình Nginx (SPA fallback cho React)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Chỉ copy thư mục tĩnh dist từ Stage 1 sang (bỏ lại node_modules, src...)
COPY --from=builder /app/dist /usr/share/nginx/html

# Chạy container bằng user không phải root (nginx - UID 101)
USER 101:101

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
