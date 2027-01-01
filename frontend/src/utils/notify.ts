// src/utils/notify.ts
import Swal from 'sweetalert2';

const baseToast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
  customClass: {
    popup: 'opc-swal-toast',
    title: 'opc-swal-toast-title',
  },
  didOpen: (toast) => {
    toast.onmouseenter = Swal.stopTimer;
    toast.onmouseleave = Swal.resumeTimer;
  },
});

export function notifySuccess(message: string) {
  return baseToast.fire({
    icon: 'success',
    title: message,
  });
}

export function notifyError(message: string) {
  return baseToast.fire({
    icon: 'error',
    title: message,
    timer: 4200,
  });
}

export function notifyInfo(message: string) {
  return baseToast.fire({
    icon: 'info',
    title: message,
  });
}

export interface ConfirmActionOptions {
  title: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
}

export async function confirmAction({
  title,
  text,
  confirmText = 'Xác nhận',
  cancelText = 'Hủy bỏ',
  isDanger = false,
}: ConfirmActionOptions): Promise<boolean> {
  const result = await Swal.fire({
    title,
    text,
    icon: isDanger ? 'warning' : 'question',
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: isDanger ? '#be123c' : '#197a42',
    cancelButtonColor: '#52525b',
    reverseButtons: true,
    heightAuto: false,
    scrollbarPadding: false,
    customClass: {
      popup: 'opc-swal-popup',
      title: 'opc-swal-title',
      htmlContainer: 'opc-swal-text',
      confirmButton: 'opc-swal-btn',
      cancelButton: 'opc-swal-btn',
    },
  });

  return result.isConfirmed;
}

export interface PromptInputOptions {
  title: string;
  inputLabel?: string;
  inputPlaceholder?: string;
  defaultValue?: string;
  inputType?: 'text' | 'number';
  confirmText?: string;
  cancelText?: string;
}

export async function promptInput({
  title,
  inputLabel,
  inputPlaceholder = '',
  defaultValue = '',
  inputType = 'text',
  confirmText = 'Xác nhận',
  cancelText = 'Hủy bỏ',
}: PromptInputOptions): Promise<string | null> {
  const result = await Swal.fire({
    title,
    input: inputType,
    inputLabel,
    inputPlaceholder,
    inputValue: defaultValue,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: '#197a42',
    cancelButtonColor: '#52525b',
    reverseButtons: true,
    heightAuto: false,
    scrollbarPadding: false,
    customClass: {
      popup: 'opc-swal-popup',
      title: 'opc-swal-title',
      input: 'opc-swal-input',
      confirmButton: 'opc-swal-btn',
      cancelButton: 'opc-swal-btn',
    },
  });

  if (!result.isConfirmed) return null;
  return String(result.value ?? '');
}
