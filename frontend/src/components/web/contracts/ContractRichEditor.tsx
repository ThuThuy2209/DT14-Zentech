// src/components/web/contracts/ContractRichEditor.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Redo2,
  RemoveFormatting,
  Sparkles,
  Table2,
  Underline,
  Undo2,
  PenLine,
} from 'lucide-react';
import {
  CONTRACT_VARIABLE_GROUPS,
  SIGNATURE_BLOCK_SNIPPET_HTML,
  convertTemplateToEditorHtml,
  serializeEditorHtmlToTemplate,
} from './contractDocumentHelpers';

interface ContractRichEditorProps {
  value: string;
  onChange: (serializedTemplate: string) => void;
  /** Tăng số này khi nạp mẫu từ nút bấm bên ngoài để editor cập nhật lại nội dung hiển thị */
  resetSignal?: number;
  placeholder?: string;
  showVariableBar?: boolean;
  minHeight?: number;
}

const DEFAULT_TABLE_HTML =
  '<table class="ctd-table"><thead><tr><th>STT</th><th>Nội dung / Hạng mục</th><th>Ghi chú</th></tr></thead><tbody><tr><td>1</td><td>&nbsp;</td><td>&nbsp;</td></tr><tr><td>2</td><td>&nbsp;</td><td>&nbsp;</td></tr></tbody></table><p><br></p>';

/**
 * Trình soạn thảo trực quan gọn nhẹ (không cần API key, không cài thêm thư viện)
 * cho phép chủ doanh nghiệp tự định dạng Đậm/Nghiêng/Căn lề/Bảng/Chữ ký
 * và bấm nút tiếng Việt để chèn thông tin tự động mà không cần gõ {{...}}.
 */
export const ContractRichEditor: React.FC<ContractRichEditorProps> = ({
  value,
  onChange,
  resetSignal = 0,
  placeholder = 'Bắt đầu soạn nội dung hợp đồng, hoặc bấm "Nạp mẫu chuẩn HĐ Phần mềm" để chỉnh sửa nhanh...',
  showVariableBar = true,
  minHeight = 320,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastSerializedRef = useRef<string | null>(null);
  const lastResetSignalRef = useRef<number>(-1);
  const [activeGroupIdx, setActiveGroupIdx] = useState(0);
  const [isEmpty, setIsEmpty] = useState(() => !value.trim());

  // Chỉ đồng bộ lại DOM khi mở modal / bấm nạp mẫu từ bên ngoài (tránh nhảy con trỏ khi đang gõ)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const isExternalReset = resetSignal !== lastResetSignalRef.current;
    const isExternalValue = lastSerializedRef.current === null || value !== lastSerializedRef.current;
    if (isExternalReset || isExternalValue) {
      lastResetSignalRef.current = resetSignal;
      lastSerializedRef.current = value;
      el.innerHTML = convertTemplateToEditorHtml(value);
      setIsEmpty(!el.textContent?.trim() && !el.querySelector('[data-var], table'));
    }
  }, [value, resetSignal]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const serialized = serializeEditorHtmlToTemplate(el.innerHTML);
    lastSerializedRef.current = serialized;
    setIsEmpty(!el.textContent?.trim() && !el.querySelector('[data-var], table'));
    onChange(serialized);
  };

  const saveSelection = () => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelectionAndFocus = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (savedRangeRef.current && el.contains(savedRangeRef.current.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    } else {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
      savedRangeRef.current = range.cloneRange();
    }
  };

  const runCommand = (cmd: string, arg?: string) => {
    restoreSelectionAndFocus();
    document.execCommand(cmd, false, arg);
    saveSelection();
    emitChange();
  };

  const insertHtmlAtCursor = (snippetHtml: string) => {
    restoreSelectionAndFocus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    range.deleteContents();

    const tpl = document.createElement('template');
    tpl.innerHTML = snippetHtml;
    const frag = tpl.content;
    const lastNode = frag.lastChild;
    range.insertNode(frag);

    if (lastNode) {
      const nextRange = document.createRange();
      nextRange.setStartAfter(lastNode);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    }
    emitChange();
  };

  const insertVariableChip = (key: string, label: string) => {
    const safeKey = key.replace(/[^a-z0-9_]/gi, '').toLowerCase();
    const safeLabel = label
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    insertHtmlAtCursor(
      `<span class="ctd-var-chip" contenteditable="false" data-var="${safeKey}">${safeLabel}</span>&nbsp;`
    );
  };

  const activeGroup = CONTRACT_VARIABLE_GROUPS[activeGroupIdx] || CONTRACT_VARIABLE_GROUPS[0];

  return (
    <div className="cre-wrap">
      {/* Thanh công cụ định dạng kiểu Word */}
      <div className="cre-toolbar" role="toolbar" aria-label="Công cụ định dạng văn bản">
        <div className="cre-tool-group">
          <button
            type="button"
            className="cre-tool-btn"
            title="Hoàn tác"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('undo')}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Làm lại"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('redo')}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="cre-divider" />

        <div className="cre-tool-group">
          <button
            type="button"
            className="cre-tool-btn"
            title="Đoạn văn thường"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('formatBlock', 'p')}
          >
            <Pilcrow className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Tiêu đề chính (H1)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('formatBlock', 'h1')}
          >
            <Heading1 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Tiêu đề Điều / Mục (H2)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('formatBlock', 'h2')}
          >
            <Heading2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="cre-divider" />

        <div className="cre-tool-group">
          <button
            type="button"
            className="cre-tool-btn"
            title="In đậm (Ctrl+B)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('bold')}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="In nghiêng (Ctrl+I)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('italic')}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Gạch chân (Ctrl+U)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('underline')}
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Xóa định dạng"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('removeFormat')}
          >
            <RemoveFormatting className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="cre-divider" />

        <div className="cre-tool-group">
          <button
            type="button"
            className="cre-tool-btn"
            title="Căn trái"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('justifyLeft')}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Căn giữa"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('justifyCenter')}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Căn phải"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('justifyRight')}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Canh đều 2 bên"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('justifyFull')}
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="cre-divider" />

        <div className="cre-tool-group">
          <button
            type="button"
            className="cre-tool-btn"
            title="Danh sách gạch đầu dòng"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('insertUnorderedList')}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Danh sách đánh số"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('insertOrderedList')}
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn"
            title="Đường kẻ ngang"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('insertHorizontalRule')}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="cre-tool-btn cre-tool-btn--label"
            title="Chèn bảng 3 cột đơn giản"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insertHtmlAtCursor(DEFAULT_TABLE_HTML)}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Bảng</span>
          </button>
          <button
            type="button"
            className="cre-tool-btn cre-tool-btn--label"
            title="Chèn khung chữ ký Bên A & Bên B"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insertHtmlAtCursor(SIGNATURE_BLOCK_SNIPPET_HTML)}
          >
            <PenLine className="w-3.5 h-3.5" />
            <span>Chữ ký</span>
          </button>
        </div>
      </div>

      {/* Thanh chèn thông tin tự động bằng tiếng Việt (không cần biết {{...}}) */}
      {showVariableBar && (
        <div className="cre-var-panel">
          <div className="cre-var-tabs">
            <span className="cre-var-title">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Chèn thông tin tự động:</span>
            </span>
            {CONTRACT_VARIABLE_GROUPS.map((grp, idx) => (
              <button
                key={grp.group}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setActiveGroupIdx(idx)}
                className={`cre-var-tab ${activeGroupIdx === idx ? 'cre-var-tab--active' : ''}`}
              >
                {grp.group}
              </button>
            ))}
          </div>

          <div className="cre-var-chips">
            {activeGroup.items.map((item) => (
              <button
                key={item.key}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertVariableChip(item.key, item.label)}
                className="cre-var-btn"
                title={`Bấm để chèn "${item.label}" vào vị trí con trỏ`}
              >
                + {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Vùng soạn thảo A4 trực quan */}
      <div className="cre-canvas-wrap">
        {isEmpty && <div className="cre-placeholder">{placeholder}</div>}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          className="cre-editor ctd-sheet"
          style={{ minHeight }}
          onInput={emitChange}
          onBlur={() => {
            saveSelection();
            emitChange();
          }}
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
        />
      </div>
    </div>
  );
};
