"""Các hàm tiện ích chuẩn hóa định dạng JSON phản hồi của AI Service."""

from typing import Any
from fastapi.responses import JSONResponse


def success_response(data: Any, message: str = "Thành công") -> dict:
    """Trả về phản hồi JSON thành công theo cấu trúc chuẩn của hệ thống."""
    return {
        "success": True,
        "message": message,
        "data": data,
    }


def error_response(
    error_code: str,
    message: str,
    status_code: int = 400,
    data: Any = None,
) -> JSONResponse:
    """Trả về phản hồi JSON lỗi kèm mã lỗi nghiệp vụ và HTTP status code."""
    return JSONResponse(
        status_code=status_code,
        content={
            "success": False,
            "errorCode": error_code,
            "message": message,
            "data": data,
        },
    )
