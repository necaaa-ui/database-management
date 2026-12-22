import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Wallet, Clock, CheckCircle2, AlertCircle, ShieldCheck, RefreshCw, FileText } from 'lucide-react';

const StudentWalletCard = () => {
  const [walletData, setWalletData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState(null);

  const fetchWallet = async () => {
    setLoading(true);
    try {
      let res;
      try {
        res = await api.get('/student/wallet');
      } catch (err1) {
        if (err1.response && err1.response.status === 404) {
          res = await api.get('/alumni/wallet');
        } else {
          throw err1;
        }
      }
      setWalletData(res.data.data || null);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching student wallet:', error);
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Failed to load wallet details' });
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWallet();
  }, []);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'APPROVED_CHEQUE_ISSUED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>Cheque Issued & Paid</span>
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-300">
            <AlertCircle className="w-3 h-3 text-rose-600" />
            <span>Request Rejected</span>
          </span>
        );
      case 'PENDING':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-600" />
            <span>Pending Admin Cheque Initiation</span>
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#151D2F] p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center text-slate-500 dark:text-slate-400 italic">
        Loading Student Coordinator Wallet details...
      </div>
    );
  }

  const {
    verifiedCount = 0,
    totalEarnedAmount = 0,
    withdrawnAmount = 0,
    currentBalance = 0,
    lastPayoutRequestAt,
    pendingRequest = false,
    pendingRequestData = null,
    history = []
  } = walletData || {};

  return (
    <div className="space-y-6">
      
      {/* Action Notification Message */}
      {actionMessage && (
        <div className={`p-4 rounded-xl border text-xs font-semibold ${
          actionMessage.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800' 
            : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800'
        }`}>
          {actionMessage.text}
        </div>
      )}

      {/* Main Wallet Summary Card Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Card: Balance & Claim Action */}
        <div className="lg:col-span-2 bg-white dark:bg-[#151D2F] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between space-y-6">
          
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <Wallet size={20} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Student Incentive Wallet</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Earn ₹10 INR per ADMIN_APPROVED alumni record</p>
                </div>
              </div>

              <div className="mt-6">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Available Redeemable Balance</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">₹ {currentBalance.toLocaleString()}</span>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">INR</span>
                </div>
              </div>
            </div>

            <button
              onClick={fetchWallet}
              className="p-2 rounded-xl bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 transition shadow-sm"
              title="Refresh Wallet Balance"
            >
              <RefreshCw className={`w-4 h-4 text-indigo-600 dark:text-indigo-400 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Breakdown Stats Strip */}
          <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Verified Records</span>
              <span className="text-slate-900 dark:text-white font-bold">{verifiedCount} records</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Total Lifetime Earned</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-bold">₹ {totalEarnedAmount}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Total Withdrawn</span>
              <span className="text-indigo-700 dark:text-indigo-400 font-bold">₹ {withdrawnAmount}</span>
            </div>
          </div>

          {/* Payout Review Status Strip (Initiated by Head Officer -> Admin Approval) */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
            {pendingRequest ? (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    Forwarded by Head Officer
                    {pendingRequestData?.forwardedByHeadOfficer?.name ? ` (${pendingRequestData.forwardedByHeadOfficer.name})` : ''}
                    {' — '}Pending Admin Cheque Initiation
                  </span>
                </div>
                <span className="text-[11px] bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded font-mono">
                  Under Admin Review
                </span>
              </div>
            ) : currentBalance > 0 ? (
              <div className="p-3.5 rounded-xl bg-violet-50 dark:bg-purple-950/30 border border-violet-200 dark:border-purple-800 text-violet-900 dark:text-purple-200 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#7C3AED] dark:text-purple-400 shrink-0" />
                  <span>
                    Eligible balance of <strong>₹{currentBalance}</strong> is awaiting Head Officer confirmation & forwarding to Admin.
                  </span>
                </div>
                <span className="text-[11px] bg-violet-100 dark:bg-purple-900/60 text-[#7C3AED] dark:text-purple-300 px-2 py-0.5 rounded font-semibold">
                  Awaiting Head Officer Forward
                </span>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 text-xs text-center font-medium">
                No redeemable balance available. Earn ₹10 per record when Admin grants final approval.
              </div>
            )}
          </div>

        </div>

        {/* Right Card: Incentive Rules & Info */}
        <div className="bg-white dark:bg-[#151D2F] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Coordinator Incentive Rules</span>
          </h4>

          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-3 font-medium">
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
              <span><strong>₹10 Credit Rate:</strong> Earn ₹10 INR for every alumni profile successfully updated and verified.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
              <span><strong>Eligibility Condition:</strong> Balance is ONLY credited when the record achieves final <strong className="text-indigo-700 dark:text-indigo-400">ADMIN_APPROVED</strong> status.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
              <span><strong>Head Officer Verification:</strong> Head Officer reviews your verified alumni records and forwards eligible payouts to Admin.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-500 mt-1.5 shrink-0" />
              <span><strong>Cheque Dispatches:</strong> Forwarded payouts are reviewed and approved or rejected by Admin for institutional cheque issuance.</span>
            </li>
          </ul>

          {lastPayoutRequestAt && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
              Last Forwarded Date: <strong className="text-slate-800 dark:text-slate-200 font-mono">{new Date(lastPayoutRequestAt).toLocaleDateString()}</strong>
            </div>
          )}
        </div>

      </div>

      {/* Payout History Table */}
      <div className="bg-white dark:bg-[#151D2F] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden space-y-0">
        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Payout Request & Cheque History ({history.length})
          </h4>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
            <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold text-[11px] border-b border-slate-200 dark:border-slate-700 uppercase">
              <tr>
                <th className="py-3.5 px-4">Forwarded Date</th>
                <th className="py-3.5 px-4">Forwarded By</th>
                <th className="py-3.5 px-4">Verified Records</th>
                <th className="py-3.5 px-4">Forwarded Amount</th>
                <th className="py-3.5 px-4">Cheque Status</th>
                <th className="py-3.5 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400 italic">
                    No payouts forwarded by Head Officer yet.
                  </td>
                </tr>
              ) : (
                history.map((reqItem) => (
                  <tr key={reqItem._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3.5 px-4 font-mono font-medium text-slate-800 dark:text-slate-200">
                      {new Date(reqItem.forwardedAt || reqItem.requestDate).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {reqItem.forwardedByHeadOfficer?.name || 'Head Officer'}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                      {reqItem.verifiedRecordsCount} records
                    </td>
                    <td className="py-3.5 px-4 font-extrabold text-emerald-700 dark:text-emerald-400 font-mono">
                      ₹ {reqItem.requestedAmount}
                    </td>
                    <td className="py-3.5 px-4">
                      {getStatusBadge(reqItem.status)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 italic">
                      {reqItem.adminNotes || reqItem.headOfficerNotes || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

export default StudentWalletCard;
