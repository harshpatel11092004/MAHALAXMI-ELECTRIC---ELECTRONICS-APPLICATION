'use client';

import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { bulkImportProducts, getCsvTemplate } from '@/lib/api/products';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [csvContent, setCsvContent] = useState('');
  const [fileName, setFileName] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [validRows, setValidRows] = useState<any[]>([]);
  const [invalidRows, setInvalidRows] = useState<{ row: number; data: any; reason: string }[]>([]);
  const [importedCount, setImportedCount] = useState(0);

  if (!isOpen) return null;

  const handleDownloadTemplate = async () => {
    try {
      const template = await getCsvTemplate();
      const blob = new Blob([template], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'products_import_template.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download template', err);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvContent(text || '');
    };
    reader.readAsText(file);
  };

  const handlePreview = async () => {
    if (!csvContent.trim()) {
      setError('Please upload a CSV file first');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await bulkImportProducts(csvContent, false);
      setValidRows(res.validRows || []);
      setInvalidRows(res.invalidRows || []);
      setStep(2);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to parse CSV file');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (validRows.length === 0) {
      setError('No valid rows available to import');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await bulkImportProducts(csvContent, true);
      setImportedCount(res.importedCount || validRows.length);
      setStep(3);
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to execute bulk import');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setCsvContent('');
    setFileName('');
    setValidRows([]);
    setInvalidRows([]);
    setError(null);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Bulk CSV Product Import</h2>
              <p className="text-xs text-slate-400">Step {step} of 3</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Wizard Steps Navigation Bar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold">
          <div className={`flex items-center gap-2 ${step >= 1 ? 'text-indigo-600' : 'text-slate-400'}`}>
            <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[11px]">
              1
            </span>
            <span>Upload File</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
          <div className={`flex items-center gap-2 ${step >= 2 ? 'text-indigo-600' : 'text-slate-400'}`}>
            <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[11px]">
              2
            </span>
            <span>Preview & Validate</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
          <div className={`flex items-center gap-2 ${step === 3 ? 'text-emerald-600' : 'text-slate-400'}`}>
            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[11px]">
              3
            </span>
            <span>Import Complete</span>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: UPLOAD */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <div>
                  <h3 className="text-xs font-bold text-slate-800">1. Need a template?</h3>
                  <p className="text-xs text-slate-500">
                    Download our sample CSV template pre-filled with correct column headers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Download Template</span>
                </button>
              </div>

              <div className="border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center hover:border-indigo-400 transition bg-slate-50/50">
                <Upload className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                <h3 className="text-sm font-bold text-slate-800 mb-1">
                  Upload Products CSV File
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Select a UTF-8 formatted .csv file containing product rows.
                </p>

                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="csv-file-input"
                />
                <label
                  htmlFor="csv-file-input"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-md shadow-indigo-600/20"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Browse CSV File</span>
                </label>

                {fileName && (
                  <p className="mt-3 text-xs font-semibold text-emerald-700 font-mono">
                    Selected file: {fileName} ({csvContent.length} bytes)
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={loading || !csvContent.trim()}
                  onClick={handlePreview}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  <span>Preview & Validate Rows</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: PREVIEW */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 text-xs font-bold">
                <span className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {validRows.length} Valid Rows Ready
                </span>
                {invalidRows.length > 0 && (
                  <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                    {invalidRows.length} Flagged Rows (Will be Skipped)
                  </span>
                )}
              </div>

              {/* Table Preview */}
              <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 font-semibold text-slate-600 uppercase border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Row</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Product Name</th>
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5">Selling Price</th>
                      <th className="p-2.5">Stock</th>
                      <th className="p-2.5">Note/Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {validRows.map((r, i) => (
                      <tr key={`valid-${i}`} className="bg-emerald-50/40 hover:bg-emerald-50">
                        <td className="p-2.5 font-mono text-slate-500">#{i + 2}</td>
                        <td className="p-2.5 font-bold text-emerald-700">Valid</td>
                        <td className="p-2.5 font-semibold text-slate-900">{r.name}</td>
                        <td className="p-2.5 text-slate-600">{r.categoryName || '—'}</td>
                        <td className="p-2.5 font-semibold">₹{r.sellingPrice}</td>
                        <td className="p-2.5">{r.openingStock} {r.sellingUnit}</td>
                        <td className="p-2.5 text-slate-400">—</td>
                      </tr>
                    ))}
                    {invalidRows.map((inv, i) => (
                      <tr key={`invalid-${i}`} className="bg-red-50/50 hover:bg-red-50">
                        <td className="p-2.5 font-mono text-red-700">#{inv.row}</td>
                        <td className="p-2.5 font-bold text-red-700">Flagged</td>
                        <td className="p-2.5 font-semibold text-slate-800">
                          {inv.data?.name || '—'}
                        </td>
                        <td className="p-2.5 text-slate-600">{inv.data?.category || '—'}</td>
                        <td className="p-2.5">₹{inv.data?.sellingprice || '0'}</td>
                        <td className="p-2.5">—</td>
                        <td className="p-2.5 font-semibold text-red-700">{inv.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Re-upload CSV
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={loading || validRows.length === 0}
                    onClick={handleConfirmImport}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition shadow-md shadow-emerald-600/20"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>Confirm Import ({validRows.length} Products)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: COMPLETE */}
          {step === 3 && (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Bulk CSV Import Successful!
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Imported <strong>{importedCount}</strong> new products into inventory database.
                </p>
                {invalidRows.length > 0 && (
                  <p className="text-xs text-amber-700 font-semibold mt-1">
                    Skipped {invalidRows.length} invalid/duplicate rows.
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    handleReset();
                  }}
                  className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-md"
                >
                  Done & Back to Inventory
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
