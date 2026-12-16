/**
 * Mục đích các biến là để validate DTO
 * và tránh lỗi hiển thị trên nestjs swagger
 * cách dùng: @Matches(biến) :ép giá trị của field phải khớp với một khuôn mẫu (Regex)
 */

export const REGEX_ORG_NAME = /^(?=.*[\p{L}])[\p{L}\p{N}\s&().\-/]+$/u;
export const REGEX_ACCOUNT_HOLDER = /^(?=.*[\p{L}])[\p{L}\p{N}\s&().'-]+$/u;
export const REGEX_TITLE_TEXT = /^(?=.*[\p{L}])[\p{L}\p{N}\s&().\-/,:_]+$/u;
export const REGEX_ADDRESS = /^(?=.*[\p{L}])[\p{L}\p{N}\s,./\-()]+$/u;
export const REGEX_PERSON_NAME = /^[\p{L}\s.'-]+$/u;
export const REGEX_UNICODE_CODE = /^[\p{L}\p{N}\-_/]+$/u;
export const REGEX_ASCII_CODE = /^[A-Za-z0-9\-_/]+$/;
export const REGEX_UNIT = /^[\p{L}\p{N}\s/]+$/u;
export const REGEX_HAS_LETTER = /^(?=.*[\p{L}]).+$/su;
export const REGEX_TAX_CODE = /^\d{10}(-\d{3})?$/;
export const REGEX_PHONE_VN = /^(0|\+84)(?:\s?\d){9,10}$/;
export const REGEX_BANK_ACCOUNT_NO = /^\d{6,20}$/;
export const REGEX_CURRENCY_ISO = /^[A-Z]{3}$/;
export const REGEX_ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
