// src/pages/documents/documents.types.ts
export type DocumentTypeFilter =
  | 'ALL'
  | 'CONTRACT'
  | 'INVOICE'
  | 'ACCEPTANCE'
  | 'TAX'
  | 'OTHER';

export interface DocumentUploadForm {
  file: File | null;
  documentName: string;
  documentType: string;
}
