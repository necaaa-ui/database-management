import React, { useState, useEffect } from 'react';
import { StageBadge, ContactBadge, EscalationBadge } from '../components/StatusBadge';
import CallLogModal from '../components/CallLogModal';
import AlumniVerificationModal from '../components/AlumniVerificationModal';
import StudentRemarksModal from '../components/StudentRemarksModal';
import MonthlyOutreachMatrix from '../components/MonthlyOutreachMatrix';
import StudentWalletCard from '../components/StudentWalletCard';
import KpiCard from '../components/KpiCard';
import {
  PageShell,
  PageBanner,
  FilterBar,
  TableWrapper,
  TabBar,
  AlertBanner,
  INPUT_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS
} from '../components/ui/Primitives';
import api from '../services/api';
import {
  Phone, Edit3, Search, RefreshCw, CheckCircle2, Clock,
  ShieldCheck, AlertCircle, MessageSquare, Table, ListFilter, Wallet, UserCheck
} from 'lucide-react';

const StudentDashboard = () => {
  const [alumniList, setAlumniList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('list');
  const [selectedCallAlumni, setSelectedCallAlumni] = useState(null);
  const [selectedVerificationId, setSelectedVerificationId] = useState(null);
  const [selectedRemarksAlumni, setSelectedRemarksAlumni] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const [escalating, setEscalating] = useState(false);
  const escalateToStaff = async id => {
    const remark = window.prompt('Describe the issue for your Staff Coordinator');
    if (!remark?.trim()) return;
    setEscalating(true);
    try {
      await api.put('/alumni/' + id + '/escalation', { escalationLevel: 'LEVEL_2_STAFF', remark: remark.trim() });
      await fetchAssignedAlumni();
    } catch (error) {
      setErrorMsg(error.response?.data?.message || 'Unable to escalate to Staff');
    } finally {
      setEscalating(false);
    }
  };

  const fetchAssignedAlumni = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await api.get('/alumni', {
        params: { search, limit: 500 }
      });
      setAlumniList(response.data.data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching assigned alumni:', error);
      setErrorMsg(error.response?.data?.message || 'Failed to load assigned alumni records.');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignedAlumni();
  }, [search]);

  const totalAssigned = alumniList.length;
  const pendingCount = alumniList.filter(a => a.verificationStage === 'PENDING_SUBMISSION').length;
  const submittedCount = alumniList.filter(a => a.verificationStage === 'SUBMITTED_BY_STUDENT').length;
  const verifiedCount = alumniList.filter(a => ['VERIFIED_BY_BACK_OFFICER', 'VERIFIED_BY_HEAD', 'ADMIN_APPROVED'].includes(a.verificationStage)).length;
  const rejectedRecords = alumniList.filter(a => a.verificationStage === 'VERIFICATION_REJECTED');

  const tabs = [
    { id: 'list', label: 'Assigned Alumni Queue', icon: ListFilter, count: alumniList.length },
    { id: 'matrix', label: 'Monthly Outreach Analysis Matrix', icon: Table },
    { id: 'wallet', label: 'Incentives & Wallet', icon: Wallet }
  ];

  return (
    <PageShell>
      {/* Hero Banner */}
      <PageBanner
        title="Student Coordinator Workspace"
        subtitle="Call assigned alumni, verify pre-filled master sheet details, and track ₹10 verified outreach rewards."
        icon={UserCheck}
        iconTint="violet"
        actions={
          <button
            type="button"
            onClick={fetchAssignedAlumni}
            className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 transition-all shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#7C3AED] dark:text-purple-400 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Workspace</span>
          </button>
        }
      />

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Assigned Quota"
          value={totalAssigned}
          subtitle="Total records allocated to you"
          icon={Clock}
          color="violet"
        />
        <KpiCard
          title="Pending Verification"
          value={pendingCount}
          subtitle="Awaiting outreach & submission"
          icon={AlertCircle}
          color="amber"
        />
        <KpiCard
          title="Submitted for Officer Check"
          value={submittedCount}
          subtitle="In Back Officer review queue"
          icon={CheckCircle2}
          color="sky"
        />
        <KpiCard
          title="Verified & Approved"
          value={verifiedCount}
          subtitle="Eligible for ₹10 incentive"
          icon={ShieldCheck}
          color="emerald"
        />
      </div>

      {/* Fetch Error Banner */}
      <AlertBanner type="error" message={errorMsg} onClose={() => setErrorMsg(null)} />

      {/* Rejection Alert when Back Officer rejected a submission */}
      {rejectedRecords.length > 0 && (
        <AlertBanner
          type="error"
          message={`${rejectedRecords.length} alumni submission(s) marked as Verification Rejected. Open "Remarks" on the flagged row(s) to review Back Officer feedback and resubmit corrected details.`}
        />
      )}

      {/* Workspace Navigation Tabs */}
      <TabBar tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab 1: Assigned Alumni Queue */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          <FilterBar>
            <div className="relative w-full md:w-96">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                placeholder="Search by alumni name, batch, company..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-mono font-medium tabular-nums">
              Showing {alumniList.length} assigned records
            </div>
          </FilterBar>

          <TableWrapper>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="py-3.5 px-4">Alumni Profile</th>
                    <th className="py-3.5 px-4">Batch & Dept</th>
                    <th className="py-3.5 px-4">Outreach Status</th>
                    <th className="py-3.5 px-4">Verification Stage</th>
                    <th className="py-3.5 px-4">Company & Role</th>
                    <th className="py-3.5 px-4 text-center">Outreach Trail</th>
                    <th className="py-3.5 px-4 text-right">Student Verification Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500 dark:text-slate-400">
                        Loading assigned alumni records...
                      </td>
                    </tr>
                  ) : alumniList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500 dark:text-slate-400 italic">
                        No alumni records assigned matching filter criteria.
                      </td>
                    </tr>
                  ) : (
                    alumniList.map((record) => (
                      <tr key={record._id} className={TABLE_ROW_CLASS}>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">{record.name}</div>
                          <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                            {record.mobile || record.email || '—'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#7C3AED] dark:text-purple-400">
                          <span>{record.batch || '—'}</span>
                          {record.department && (
                            <span className="ml-1.5 text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {record.department}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4"><ContactBadge status={record.contactStatus} /></td>
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            <StageBadge stage={record.verificationStage} />
                        <EscalationBadge level={record.escalationLevel} />
                        {record.verificationStage !== 'ADMIN_APPROVED' && (!record.escalationLevel || record.escalationLevel === 'NONE') && (
                          <button type="button" disabled={escalating} onClick={() => escalateToStaff(record._id)}
                            className="block mt-2 rounded-full bg-[#7C3AED] text-white text-xs font-semibold px-3 py-2 disabled:opacity-50">
                            Escalate to Staff
                          </button>
                        )}
                            {record.verificationStage === 'VERIFICATION_REJECTED' && record.rejectionReason && (
                              <div className="text-[11px] text-rose-700 dark:text-rose-300 max-w-xs truncate" title={record.rejectionReason}>
                                Reason: {record.rejectionReason}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {record.professional?.company || <span className="text-slate-400 italic">Not set</span>}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 text-[11px]">{record.professional?.position || ''}</div>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                            {record.callLogs?.length || 0} attempts
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedCallAlumni(record)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 transition-all"
                              title="Log Call / Outreach Attempt"
                            >
                              <Phone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                              <span>Log Call</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setSelectedRemarksAlumni(record)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-all"
                              title="View Officer Remarks"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                              <span>Remarks ({record.adminRemarks?.length || 0})</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setSelectedVerificationId(record._id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm transition-all"
                              title="Verify Details & Submit for Officer Approval"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Verify & Edit</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </TableWrapper>
        </div>
      )}

      {/* Tab 2: Monthly Outreach Analysis Matrix */}
      {activeTab === 'matrix' && <MonthlyOutreachMatrix />}

      {/* Tab 3: Student Incentive Wallet */}
      {activeTab === 'wallet' && <StudentWalletCard />}

      {/* Modals */}
      <CallLogModal
        alumni={selectedCallAlumni}
        isOpen={!!selectedCallAlumni}
        onClose={() => setSelectedCallAlumni(null)}
        onRefresh={fetchAssignedAlumni}
      />

      <AlumniVerificationModal
        alumniId={selectedVerificationId}
        isOpen={!!selectedVerificationId}
        onClose={() => setSelectedVerificationId(null)}
        onRefresh={fetchAssignedAlumni}
      />

      <StudentRemarksModal
        alumni={selectedRemarksAlumni}
        isOpen={!!selectedRemarksAlumni}
        onClose={() => setSelectedRemarksAlumni(null)}
      />
    </PageShell>
  );
};

export default StudentDashboard;
