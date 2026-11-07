'use client';

import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, FileText, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { STORAGE_COPY } from '@/copy/storage';

export interface PreviewableDocument {
  id: string;
  fileName: string;
  fileCategory?: string;
  mimeType?: string;
}

interface DocumentPreviewDialogProps {
  isOpen: boolean;
  onClose: () => void;
  document: PreviewableDocument | null;
}

export function DocumentPreviewDialog({
  isOpen,
  onClose,
  document,
}: DocumentPreviewDialogProps) {
  const [zoomLevel, setZoomLevel] = useState(1);

  if (!document) return null;

  const viewUrl = `/api/storage/files/${encodeURIComponent(document.id)}?action=view`;
  const downloadUrl = `/api/storage/files/${encodeURIComponent(document.id)}?action=download`;
  const isImage =
    document.mimeType?.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp)$/i.test(document.fileName);

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.25, 0.5));
  const handleResetZoom = () => setZoomLevel(1);

  return (
    <Dialog open={isOpen} onOpenChange={(open: boolean) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col bg-white rounded-2xl p-6 overflow-hidden">
        <DialogHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
          <div className="space-y-1 text-right">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-600" />
              <DialogTitle className="text-base font-bold text-slate-900 truncate max-w-md">
                {document.fileName}
              </DialogTitle>
              {document.fileCategory && (
                <Badge variant="outline" className="text-xs">
                  {document.fileCategory}
                </Badge>
              )}
            </div>
            <DialogDescription className="text-xs text-slate-400">
              معاينة مشفرة ومحمية من الخزينة الإكلينيكية
            </DialogDescription>
          </div>

          <div className="flex items-center gap-2">
            {isImage && (
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleZoomOut}
                  className="h-7 w-7 text-slate-600"
                  title="تصغير"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </Button>
                <span className="text-[11px] font-mono font-medium px-1">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleZoomIn}
                  className="h-7 w-7 text-slate-600"
                  title="تكبير"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleResetZoom}
                  className="h-7 w-7 text-slate-600"
                  title="إعادة ضبط"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}

            <Button variant="default" size="sm" asChild className="gap-1.5 text-xs h-8 font-bold">
              <a href={downloadUrl} download={document.fileName}>
                <Download className="w-3.5 h-3.5" />
                <span>{STORAGE_COPY.ar.actionDownload}</span>
              </a>
            </Button>
          </div>
        </DialogHeader>

        {/* Preview viewport */}
        <div className="flex-1 overflow-auto bg-slate-50 rounded-xl p-4 flex items-center justify-center min-h-[50vh] max-h-[72vh] my-2">
          {isImage ? (
            <div className="overflow-auto max-w-full max-h-full transition-transform duration-150">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={viewUrl}
                alt={document.fileName}
                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                className="max-h-[65vh] max-w-full object-contain mx-auto rounded-lg shadow-xs"
              />
            </div>
          ) : (
            <iframe
              src={viewUrl}
              title={document.fileName}
              className="w-full h-[68vh] rounded-lg border border-slate-200 bg-white"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
