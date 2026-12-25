"""Điểm khởi chạy chính của phân hệ AI Service (FastAPI) - DT14 OPC SmartOffice."""

from contextlib import asynccontextmanager
import logging
import sys
import threading
from pathlib import Path

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

# Tự động thêm thư mục gốc ai_service vào sys.path để Python nhận diện module 'app'
CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.append(str(CURRENT_DIR))

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.core.config import settings
from app.api.v1.invoice import router as invoice_router
from app.api.v1.agent import router as agent_router
from app.services.ocr_service import get_ocr_engine

logger = logging.getLogger("opc_ai_service")


def _warmup_ocr_engine() -> None:
    """Nạp sẵn PaddleOCR ở nền để request ảnh đầu tiên không bị chờ tải model."""
    try:
        get_ocr_engine()
        logger.info("PaddleOCR warmup completed.")
    except Exception as exc:
        logger.warning("PaddleOCR warmup skipped or failed: %s", exc)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    threading.Thread(
        target=_warmup_ocr_engine,
        name="paddleocr-warmup",
        daemon=True,
    ).start()
    yield

tags_metadata = [
    {
        "name": "Invoice Processing",
        "description": "Bóc tách hóa đơn đầu vào (PDF/Ảnh) bằng OCR & Gemini LLM, phân loại tài khoản theo TT 133/2016/TT-BTC",
    },
    {
        "name": "AI Agent",
        "description": "Trợ lý AI Agent tạo bản nháp email nhắc nợ quá hạn theo nguyên tắc Human-in-the-Loop",
    },
    {
        "name": "System",
        "description": "Kiểm tra trạng thái vận hành của AI Service",
    },
]

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="Phân hệ AI Service quản trị hóa đơn và trợ lý thông minh - DT14 OPC SmartOffice",
    openapi_tags=tags_metadata,
    lifespan=lifespan,
)

# Cấu hình CORS cho phép Frontend (3000), Swagger UI (5000), Backend (8080) và các nguồn hợp lệ từ biến môi trường
_configured_origins = [
    origin.strip()
    for origin in (settings.CORS_ORIGINS or [])
    if origin and origin.strip() != "*"
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(
        dict.fromkeys(
            [
                "http://localhost:5000",
                "http://127.0.0.1:5000",
                "http://localhost:3000",
                "http://127.0.0.1:3000",
                "http://localhost:8080",
                "http://127.0.0.1:8080",
                *_configured_origins,
            ]
        )
    ),
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:[0-9]+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Đăng ký các router API theo chuẩn tiền tố /api/v1/ai
app.include_router(invoice_router, prefix=settings.API_V1_STR)
app.include_router(agent_router, prefix=settings.API_V1_STR)


@app.get("/", tags=["System"])
def root():
    """Trả về thông tin tổng quan và đường dẫn tài liệu Swagger của AI Service."""
    return {
        "success": True,
        "message": "DT14 - AI Service đang hoạt động",
        "data": {
            "service": settings.PROJECT_NAME,
            "port": settings.PORT,
            "docs_url": "/docs",
            "version": "1.0.0",
        },
    }


@app.get("/health", tags=["System"])
def health_check():
    """Endpoint kiểm tra trạng thái sống (Health Check) của AI Service."""
    return {"status": "ok", "service": "ai_service", "port": settings.PORT}


# Bộ xử lý ngoại lệ toàn cục đảm bảo mọi lỗi 500 đều tuân thủ chuẩn JSON chung
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Bắt các lỗi không mong muốn ở mức ứng dụng và trả về JSON theo chuẩn hệ thống."""
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "errorCode": "ERR_INTERNAL_SERVER_ERROR",
            "message": f"Lỗi nội bộ AI Service: {str(exc)}",
            "data": None,
        },
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=settings.PORT,
        reload=True,
        app_dir=str(CURRENT_DIR),
    )