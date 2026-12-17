# ---- Stage 1: Builder  ----
# Pin rõ phiên bản Python 3.11 
FROM python:3.11.15-slim AS builder

WORKDIR /app

# Tạo virtualenv để tách gọn các gói Python sang Stage 2
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Cài build-essential tạm ở stage build 
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# 1. Copy requirements.txt và cài thư viện trước để giữ cache khi chỉ sửa code
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# ---- Stage 2: Production  ----
FROM python:3.11.15-slim AS production

WORKDIR /app

# Chỉ cài thư viện hệ thống cần lúc chạy cho PaddleOCR / OpenCV
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    libglib2.0-0 \
    libgl1 \
    libsm6 \
    libxext6 \
    libxrender1 \
    && rm -rf /var/lib/apt/lists/*

# Copy virtualenv đã cài sẵn từ Stage 1 sang
COPY --from=builder /opt/venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=5000

# Tạo user không phải root và thư mục home ghi được để PaddleOCR tải model
RUN groupadd -r appgroup \
    && useradd -r -g appgroup -m -d /home/appuser appuser \
    && mkdir -p /home/appuser/.paddleocr \
    && chown -R appuser:appgroup /home/appuser

# 2. Copy mã nguồn vào (file thừa & .env đã bị loại qua .dockerignore)
COPY . .

# Chạy container bằng user không phải root
USER appuser

EXPOSE 5000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "5000"]
