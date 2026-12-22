'use client';

import React, { useState } from 'react';
import { WorkflowAst } from '@/modules/workflows/domain/contracts/workflow-ast.contract';
import { validateWorkflowAst } from '@/modules/workflows/domain/ast-validator';
import { AI_CONFIG } from '@/config/ai';
import { getAiCopy } from '@/copy/ai';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { AlertCircle, Check, Copy, Sparkles, Upload } from 'lucide-react';

interface JsonAstModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAst: WorkflowAst;
  onImport: (ast: WorkflowAst) => void;
}

export function JsonAstModal({ isOpen, onClose, currentAst, onImport }: JsonAstModalProps) {
  const aiCopy = getAiCopy('en');
  const [activeTab, setActiveTab] = useState<'export' | 'import'>('export');
  const [importText, setImportText] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessages, setErrorMessages] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const currentJsonString = JSON.stringify(currentAst, null, 2);

  const handleGenerateWithAi = async () => {
    if (!aiPrompt.trim()) return;
    setErrorMessages([]);
    setIsGenerating(true);
    try {
      const res = await fetch(AI_CONFIG.api.workflowGenerateAst, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      const payload = (await res.json()) as { ast?: WorkflowAst; error?: string; details?: string[] };
      if (!res.ok || !payload.ast) {
        setErrorMessages([payload.error ?? 'AI AST generation failed.', ...(payload.details ?? [])]);
        return;
      }
      setImportText(JSON.stringify(payload.ast, null, 2));
    } catch (err) {
      setErrorMessages([(err as Error).message]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(currentJsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleImportSubmit = () => {
    setErrorMessages([]);
    try {
      const parsed = JSON.parse(importText);
      const validation = validateWorkflowAst(parsed);

      if (!validation.isValid) {
        setErrorMessages(validation.errors);
        return;
      }

      onImport(parsed as WorkflowAst);
      onClose();
    } catch (err) {
      setErrorMessages([`Invalid JSON syntax: ${(err as Error).message}`]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-2xl rounded-xl border bg-card p-6 shadow-xl">
        <div className="flex items-center justify-between border-b pb-4">
          <h2 className="text-lg font-semibold text-foreground">
            {activeTab === 'export' ? WORKFLOWS_COPY_EN.header.exportJsonButton : WORKFLOWS_COPY_EN.header.importJsonButton}
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('export')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'export' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              Export
            </button>
            <button
              onClick={() => setActiveTab('import')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'import' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              Import (AI)
            </button>
          </div>
        </div>

        <div className="mt-4">
          {activeTab === 'export' ? (
            <div>
              <div className="relative">
                <textarea
                  readOnly
                  value={currentJsonString}
                  rows={14}
                  className="w-full rounded-md border bg-muted/40 p-3 font-mono text-xs text-foreground focus:outline-none"
                />
                <button
                  onClick={handleCopy}
                  className="absolute right-3 top-3 flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs font-medium shadow-sm hover:bg-muted"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy JSON'}
                </button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                This schema can be fed directly into an AI assistant to generate or modify workflows.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#C59B48]/40 bg-[#F9F8F6] p-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder={aiCopy.workflowInspector.generateAstPlaceholder}
                    className="flex-1 rounded-md border border-[#D8D3C8] bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateWithAi}
                    disabled={isGenerating || aiPrompt.trim().length < 5}
                    className="flex items-center gap-1.5 rounded-md bg-[#1C3B2B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C3B2B]/90 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#C59B48]" />
                    {isGenerating ? '...' : aiCopy.workflowInspector.generateAstButton}
                  </button>
                </div>
              </div>
              <textarea
                placeholder="Paste AI-generated or custom Workflow JSON AST here..."
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={10}
                className="w-full rounded-md border bg-background p-3 font-mono text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />

              {errorMessages.length > 0 && (
                <div className="mt-2 rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertCircle className="h-4 w-4" />
                    Validation Failed:
                  </div>
                  <ul className="mt-1 list-inside list-disc space-y-0.5">
                    {errorMessages.map((msg, idx) => (
                      <li key={idx}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t pt-4">
          <button
            onClick={onClose}
            className="rounded-md border px-4 py-2 text-xs font-medium hover:bg-muted"
          >
            Cancel
          </button>
          {activeTab === 'import' && (
            <button
              onClick={handleImportSubmit}
              disabled={!importText.trim()}
              className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Import & Render
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
