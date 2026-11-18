'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { useAuthStore } from '@/lib/auth';
import api from '@/lib/axios';
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  CheckCircle,
  AlertCircle,
  Loader2,
  Calendar,
  User,
  FileText,
  ArrowLeft,
  PlusCircle,
  Clock,
  Filter,
  Tag,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';

interface LookupItem {
  id: string;
  invoiceId: string;
  invoiceNo: string;
  invoiceDate: string;
  customerName?: string;
  customerPhone?: string;
  customerId?: string;
  productId: string;
  productName: string;
  brand?: string;
  qty: number;
  rate: number;
  serialNumber?: string;
  warrantyStartDate?: string;
  warrantyEndDate?: string;
  withinWarranty: boolean;
  claims: Array<{
    id: string;
    issueDescription: string;
    status: string;
    createdAt: string;
  }>;
}

interface WarrantyClaim {
  id: string;
  issueDescription: string;
  status: 'OPEN' | 'FORWARDED' | 'RESOLVED' | 'REJECTED';
  resolutionNote?: string;
  createdAt: string;
  invoiceItem: {
    id: string;
    productName: string;
    serialNumber?: string;
    warrantyStartDate?: string;
    warrantyEndDate?: string;
    invoice: {
      invoiceNo: string;
      date: string;
      customerName?: string;
      customerPhone?: string;
    };
    product?: {
      name: string;
      brand?: string;
      warrantyMonths?: number;
    };
  };
  customer?: {
    name: string;
    phone: string;
  };
}

export default function WarrantyPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'lookup' | 'claims'>('lookup');

  // Lookup state
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupResults, setLookupResults] = useState<LookupItem[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // New Claim Modal state
  const [claimModalItem, setClaimModalItem] = useState<LookupItem | null>(null);
  const [issueDescription, setIssueDescription] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);

  // Claims list state
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [loadingClaims, setLoadingClaims] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Update Status Modal state
  const [selectedClaim, setSelectedClaim] = useState<WarrantyClaim | null>(null);
  const [newStatus, setNewStatus] = useState<'OPEN' | 'FORWARDED' | 'RESOLVED' | 'REJECTED'>('OPEN');
  const [resolutionNote, setResolutionNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    fetchClaims();
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setLookupError(null);
    setClaimSuccess(null);
    setHasSearched(true);

    try {
      const res = await api.get('/warranty/lookup', {
        params: { q: searchQuery.trim() },
      });
      setLookupResults(res.data || []);
      if (!res.data || res.data.length === 0) {
        setLookupError(`No warranty item found matching "${searchQuery}"`);
      }
    } catch (err: any) {
      setLookupError(err.response?.data?.message || 'Failed to lookup warranty');
    } finally {
      setSearching(false);
    }
  };

  const fetchClaims = async () => {
    setLoadingClaims(true);
    try {
      const res = await api.get('/warranty/claims');
      setClaims(res.data || []);
    } catch (err) {
      console.error('Failed to fetch claims', err);
    } finally {
      setLoadingClaims(false);
    }
  };

  const handleCreateClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimModalItem || !issueDescription.trim()) return;

    setSubmittingClaim(true);
    try {
      await api.post('/warranty/claims', {
        invoiceItemId: claimModalItem.id,
        customerId: claimModalItem.customerId,
        issueDescription: issueDescription.trim(),
      });
      setClaimSuccess(`Warranty claim filed successfully for ${claimModalItem.productName}!`);
      setClaimModalItem(null);
      setIssueDescription('');
      fetchClaims();
      // Refresh lookup
      if (searchQuery) handleLookup(e);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to submit warranty claim');
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleUpdateStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClaim) return;

    setUpdatingStatus(true);
    try {
      await api.patch(`/warranty/claims/${selectedClaim.id}/status`, {
        status: newStatus,
        resolutionNote: resolutionNote.trim() || undefined,
      });
      setSelectedClaim(null);
      fetchClaims();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update claim status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const filteredClaims = claims.filter((c) => {
    if (statusFilter === 'ALL') return true;
    return c.status === statusFilter;
  });

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Navbar />

      <main className="max-w-7xl mx-auto px-6 pt-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
              <button
                onClick={() => router.push('/dashboard')}
                className="hover:text-brand-600 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Dashboard
              </button>
              <span>/</span>
              <span className="text-slate-900 font-semibold">Warranty &amp; Claims</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-3">
              <ShieldCheck className="w-8 h-8 text-brand-600" /> Warranty Management Center
            </h1>
            <p className="text-slate-600 text-sm mt-1">
              Live warranty lookup by serial number / phone / invoice, and end-to-end claim lifecycle management.
            </p>
          </div>

          {/* Navigation Tabs */}
          <div className="flex bg-slate-200/70 p-1 rounded-xl gap-1 self-start sm:self-auto">
            <button
              onClick={() => setActiveTab('lookup')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === 'lookup'
                  ? 'bg-white text-brand-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Search className="w-4 h-4" /> Live Warranty Lookup
            </button>
            <button
              onClick={() => setActiveTab('claims')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === 'claims'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-4 h-4" /> Claims Lifecycle ({claims.length})
            </button>
          </div>
        </div>

        {/* LOOKUP TAB */}
        {activeTab === 'lookup' && (
          <div className="space-y-8">
            {/* Search Bar */}
            <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-2 flex items-center gap-2">
                <Search className="w-5 h-5 text-brand-600" /> Live Serial Number / Phone / Invoice Lookup
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Instantly check warranty status and raise service claims.
              </p>

              <form onSubmit={handleLookup} className="flex gap-3 max-w-xl">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Enter Serial Number, Customer Phone, or Invoice No..."
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-brand-500 font-medium"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                </div>
                <button
                  type="submit"
                  disabled={searching || !searchQuery.trim()}
                  className="px-5 py-2.5 bg-brand-700 hover:bg-brand-800 disabled:bg-slate-300 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search Status'}
                </button>
              </form>

              {lookupError && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>{lookupError}</span>
                </div>
              )}

              {claimSuccess && (
                <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <span>{claimSuccess}</span>
                </div>
              )}
            </div>

            {/* Results Grid */}
            {hasSearched && lookupResults.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {lookupResults.map((item) => (
                  <div
                    key={item.id}
                    className="glass-card rounded-2xl p-6 border border-slate-200 shadow-md relative overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Status Bar */}
                      <div className="flex items-center justify-between gap-2 mb-4">
                        {item.withinWarranty ? (
                          <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-full flex items-center gap-1.5 border border-emerald-300">
                            <ShieldCheck className="w-4 h-4 text-emerald-600" /> IN WARRANTY
                          </span>
                        ) : (
                          <span className="px-3 py-1 bg-red-100 text-red-800 font-extrabold text-xs rounded-full flex items-center gap-1.5 border border-red-300">
                            <ShieldAlert className="w-4 h-4 text-red-600" /> WARRANTY EXPIRED
                          </span>
                        )}

                        <span className="text-xs font-bold text-slate-500 font-mono">
                          Inv #{item.invoiceNo}
                        </span>
                      </div>

                      {/* Product details */}
                      <h3 className="text-lg font-bold text-slate-900 mb-1">
                        {item.productName}
                      </h3>
                      {item.brand && (
                        <p className="text-xs font-semibold text-slate-500 mb-3">Brand: {item.brand}</p>
                      )}

                      {/* Serial Number snapshot */}
                      {item.serialNumber && (
                        <div className="p-2.5 bg-slate-100 border border-slate-200 rounded-xl mb-4 text-xs">
                          <span className="text-slate-500 font-medium">Serial Number: </span>
                          <span className="font-mono font-bold text-brand-700">{item.serialNumber}</span>
                        </div>
                      )}

                      {/* Warranty dates */}
                      <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200 mb-4">
                        <div>
                          <p className="text-slate-500 text-[10px] uppercase font-bold">Start Date</p>
                          <p className="font-semibold text-slate-800">
                            {item.warrantyStartDate
                              ? new Date(item.warrantyStartDate).toLocaleDateString('en-IN')
                              : new Date(item.invoiceDate).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 text-[10px] uppercase font-bold">End Date</p>
                          <p className="font-extrabold text-slate-900">
                            {item.warrantyEndDate
                              ? new Date(item.warrantyEndDate).toLocaleDateString('en-IN')
                              : 'No Warranty'}
                          </p>
                        </div>
                      </div>

                      {/* Customer info */}
                      <div className="text-xs text-slate-600 space-y-1 mb-4">
                        <p className="flex items-center gap-1.5 font-medium">
                          <User className="w-3.5 h-3.5 text-slate-400" /> Customer: {item.customerName || 'Walk-in'} ({item.customerPhone || 'N/A'})
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" /> Purchased: {new Date(item.invoiceDate).toLocaleDateString('en-IN')}
                        </p>
                      </div>

                      {/* Claims history if any */}
                      {item.claims && item.claims.length > 0 && (
                        <div className="mb-4">
                          <p className="text-[10px] font-bold uppercase text-slate-500 mb-1">Previous Claims:</p>
                          <div className="space-y-1">
                            {item.claims.map((c) => (
                              <div key={c.id} className="p-2 bg-amber-50 text-amber-900 rounded-lg text-[11px] font-medium flex justify-between">
                                <span>{c.issueDescription}</span>
                                <span className="font-bold">{c.status}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action button */}
                    <button
                      onClick={() => {
                        setClaimModalItem(item);
                        setIssueDescription('');
                      }}
                      className="w-full py-2.5 px-4 bg-brand-700 hover:bg-brand-800 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
                    >
                      <PlusCircle className="w-4 h-4" /> Raise Warranty Claim
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CLAIMS LIFECYCLE TAB */}
        {activeTab === 'claims' && (
          <div className="space-y-6">
            {/* Filter bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 glass-card rounded-2xl p-4 border border-slate-200">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-slate-500" />
                <span className="text-xs font-bold text-slate-700">Filter Status:</span>
                {['ALL', 'OPEN', 'FORWARDED', 'RESOLVED', 'REJECTED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      statusFilter === st
                        ? 'bg-brand-700 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <button
                onClick={fetchClaims}
                className="p-2 hover:bg-slate-100 rounded-xl text-slate-600 flex items-center gap-1 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingClaims ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>

            {/* Claims Table */}
            <div className="glass-card rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {loadingClaims ? (
                <div className="py-12 text-center text-xs text-slate-500">Loading claims ledger...</div>
              ) : filteredClaims.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">No warranty claims match filter.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Claim Date</th>
                        <th className="py-3 px-4">Product / Serial</th>
                        <th className="py-3 px-4">Customer Details</th>
                        <th className="py-3 px-4">Issue Description</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                      {filteredClaims.map((claim) => (
                        <tr key={claim.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 text-slate-500 font-mono">
                            {new Date(claim.createdAt).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">
                              {claim.invoiceItem?.productName || 'N/A'}
                            </div>
                            {claim.invoiceItem?.serialNumber && (
                              <div className="text-[10px] text-brand-600 font-mono">
                                S/N: {claim.invoiceItem.serialNumber}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">
                              {claim.customer?.name || claim.invoiceItem?.invoice?.customerName || 'Walk-in'}
                            </div>
                            <div className="text-slate-500 text-[11px]">
                              {claim.customer?.phone || claim.invoiceItem?.invoice?.customerPhone || 'N/A'}
                            </div>
                          </td>
                          <td className="py-3 px-4 max-w-xs">
                            <p className="text-slate-800">{claim.issueDescription}</p>
                            {claim.resolutionNote && (
                              <p className="text-[11px] text-emerald-700 font-semibold mt-1 bg-emerald-50 p-1.5 rounded">
                                Resolution: {claim.resolutionNote}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {claim.status === 'OPEN' && (
                              <span className="px-2.5 py-1 bg-blue-100 text-blue-800 font-extrabold text-[10px] rounded-full border border-blue-200">
                                OPEN
                              </span>
                            )}
                            {claim.status === 'FORWARDED' && (
                              <span className="px-2.5 py-1 bg-amber-100 text-amber-800 font-extrabold text-[10px] rounded-full border border-amber-200">
                                FORWARDED
                              </span>
                            )}
                            {claim.status === 'RESOLVED' && (
                              <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-extrabold text-[10px] rounded-full border border-emerald-200">
                                RESOLVED
                              </span>
                            )}
                            {claim.status === 'REJECTED' && (
                              <span className="px-2.5 py-1 bg-red-100 text-red-800 font-extrabold text-[10px] rounded-full border border-red-200">
                                REJECTED
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => {
                                setSelectedClaim(claim);
                                setNewStatus(claim.status);
                                setResolutionNote(claim.resolutionNote || '');
                              }}
                              className="px-3 py-1 bg-slate-800 hover:bg-slate-900 text-white font-bold text-[11px] rounded-lg transition-all cursor-pointer"
                            >
                              Update Status
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL: CREATE WARRANTY CLAIM */}
        {claimModalItem && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
              <h3 className="text-lg font-extrabold text-slate-900 mb-1 flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-brand-600" /> Raise Warranty Claim
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Product: <span className="font-bold text-slate-800">{claimModalItem.productName}</span>
                {claimModalItem.serialNumber && ` (S/N: ${claimModalItem.serialNumber})`}
              </p>

              <form onSubmit={handleCreateClaim} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Defect / Issue Description *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={issueDescription}
                    onChange={(e) => setIssueDescription(e.target.value)}
                    placeholder="Describe the complaint or defect observed by customer..."
                    className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-brand-500 font-medium"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setClaimModalItem(null)}
                    className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingClaim || !issueDescription.trim()}
                    className="px-5 py-2 bg-brand-700 hover:bg-brand-800 disabled:bg-slate-300 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-2"
                  >
                    {submittingClaim ? <Loader2 className="w-4 h-4 animate-spin" /> : 'File Claim'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: UPDATE CLAIM STATUS */}
        {selectedClaim && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
              <h3 className="text-lg font-extrabold text-slate-900 mb-1">
                Update Claim Status
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Product: <span className="font-bold text-slate-800">{selectedClaim.invoiceItem?.productName}</span>
              </p>

              <form onSubmit={handleUpdateStatusSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Claim Lifecycle Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-brand-500"
                  >
                    <option value="OPEN">OPEN (Under Inspection)</option>
                    <option value="FORWARDED">FORWARDED (Sent to Service Center / Brand)</option>
                    <option value="RESOLVED">RESOLVED (Repaired / Replaced)</option>
                    <option value="REJECTED">REJECTED (Out of scope / physical damage)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Resolution Note / Service Reference
                  </label>
                  <textarea
                    rows={3}
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Enter technician notes, repair ticket #, replacement details..."
                    className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-brand-500 font-medium"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedClaim(null)}
                    className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updatingStatus}
                    className="px-5 py-2 bg-slate-900 hover:bg-black disabled:bg-slate-300 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-2"
                  >
                    {updatingStatus ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Status'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
