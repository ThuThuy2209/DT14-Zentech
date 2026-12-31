# ---- Stage 1: Build ----
FROM node:24.22.1-alpine AS builder

WORKDIR /app

# Copy package*.json và cài thư viện trước để tận dụng cache khi chỉ sửa code
COPY package*.json ./

# Cài đặt dependencies (bao gồm cả devDependencies) để build (xóa node_modules cũ nếu có)
RUN npm ci

# Copy mã nguồn vào (file thừa & .env đã được loại bỏ qua .dockerignore)
COPY . .

# Dùng /api/v1 để 1 image chạy mọi server (Caddy Edge sẽ chuyển tiếp sang backend)
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=${VITE_API_URL}

# Build ra thư mục tĩnh /app/dist
RUN npm run build

# ---- Stage 2: Production (Caddy chạy non-root chỉ phục vụ file tĩnh SPA) ----
FROM caddy:2.11.9-alpine AS production

# Gộp tạo user non-root và thư mục runtime vào 1 layer để tối ưu image
RUN addgroup -S -g 10001 caddygroup \
    && adduser -S -D -H -u 10001 -G caddygroup caddyuser \
    && mkdir -p /tmp/caddy/data /tmp/caddy/config \
    && chown -R caddyuser:caddygroup /tmp/caddy

ENV XDG_DATA_HOME=/tmp/caddy/data \
    XDG_CONFIG_HOME=/tmp/caddy/config

# Copy cấu hình Caddy trước dist để giữ cache layer khi chỉ sửa mã nguồn giao diện
COPY Caddyfile /etc/caddy/Caddyfile

# Chỉ copy thư mục tĩnh dist từ Stage 1 sang (bỏ lại node_modules, src...)
COPY --from=builder /app/dist /srv

# Chạy container bằng user không phải root (UID/GID 10001)
USER 10001:10001

EXPOSE 3000

CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
