import React, { useState, useEffect } from 'react';
import { StageBadge, ContactBadge } from '../components/StatusBadge';
import RemarksDrawer from '../components/RemarksDrawer';
import AlumniInspectModal from '../components/AlumniInspectModal';
import AlumniDiffReviewModal from '../components/AlumniDiffReviewModal';
import KpiCard from '../components/KpiCard';
import {
  PageShell,
  PageBanner,
  FilterBar,
  TableWrapper,
  AlertBanner,
  INPUT_CLASS,
  SELECT_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS
} from '../components/ui/Primitives';
import api from '../services/api';
import {
  Search, MessageSquare, RefreshCw, ShieldCheck, AlertTriangle,
  Eye, CheckCircle2, Clock, GitCompare
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const STAGE_OPTIONS = [
  { value: 'ALL', label: 'All Verification Stages' },
  { value: 'PENDING_SUBMISSION', label: 'Pending Submission' },
  { value: 'SUBMITTED_BY_STUDENT', label: 'Submitted by Student' },
  { value: 'VERIFIED_BY_BACK_OFFICER', label: 'Verified by Back Officer' },
  { value: 'REVISION_REQUESTED', label: 'Revision Requested' },
  { value: 'ADMIN_APPROVED', label: 'Admin Approved' },
  { value: 'VERIFICATION_REJECTED', label: 'Verification Rejected' },
  { value: 'ESCALATED', label: 'Escalated Issues' }
];

const BackOfficeDashboard = () => {
  const { user } = useAuth();
  const [alumniList, setAlumniList] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [verificationStageFilter, setVerificationStageFilter] = useState('ALL');
  const [selectedRemarkAlumni, setSelectedRemarkAlumni] = useState(null);
  const [selectedInspectId, setSelectedInspectId] = useState(null);
  const [selectedDiffAlumniId, setSelectedDiffAlumniId] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [actionMessage, setActionMessage] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [alumniRes, statsRes] = await Promise.all([
        api.get('/alumni', {
          params: {
            search,
            verificationStage: verificationStageFilter === 'ALL' ? '' : verificationStageFilter,
            page,
            limit
          }
        }),
        api.get('/alumni/stats')
      ]);

      setAlumniList(alumniRes.data.data || []);
      setTotalPages(alumniRes.data.pages || 1);
      setTotalRecords(alumniRes.data.total || 0);
      setStats(statsRes.data.stats || null);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching back office data:', error);
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Failed to load verification queue.' });
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, verificationStageFilter, page, limit]);

  const handleEscalateToHead = async (alumniId) => {
    setActionMessage(null);
    try {
      await api.put(`/alumni/${alumniId}/escalation`, {
        escalationLevel: 'LEVEL_3_HOD',
        remark: 'Escalated by Back Officer during record verification audit'
      });
      setActionMessage({ type: 'success', text: 'Issue escalated to Level-3 Head Officer Queue successfully!' });
      fetchData();
    } catch (error) {
      console.error('Escalation error:', error);
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Failed to escalate issue' });
    }
  };

  const handleRequestCorrection = (record) => {
    setSelectedRemarkAlumni(record);
  };

  return (
    <PageShell>
      {/* Hero Banner */}
      <PageBanner
        title="Chamber Back Officer Record Auditing & Verification Hub"
        subtitle="Audit student-submitted outreach records, perform field verification, forward verified records to Admin, or issue correction requests."
        icon={ShieldCheck}
        iconTint="violet"
        actions={
          <button
            type="button"
            onClick={fetchData}
            className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 transition-all shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#7C3AED] dark:text-purple-400 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Audit Queue</span>
          </button>
        }
      />

      {/* Global KPIs */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Pending Back Officer Review"
            value={stats.submittedByStudent || 0}
            subtitle="Submitted by Student Coordinators"
            icon={Clock}
            color="amber"
          />
          <KpiCard
            title="Verified by Back Officer"
            value={stats.verifiedByBackOfficer || stats.verifiedByHead || 0}
            subtitle={`${stats.backOfficerVerifiedPercentage || 0}% of total master database`}
            icon={CheckCircle2}
            color="emerald"
          />
          <KpiCard
            title="Fully Approved by Admin"
            value={stats.adminApproved || 0}
            subtitle={`${stats.fullyApprovedPercentage || 0}% of total master database`}
            icon={ShieldCheck}
            color="violet"
          />
          <KpiCard
            title="Flagged Escalations"
            value={stats.escalations?.total || 0}
            subtitle="Invalid details & unreachable numbers"
            icon={AlertTriangle}
            color="rose"
          />
        </div>
      )}

      {/* Action Feedback */}
      <AlertBanner
        type={actionMessage?.type}
        message={actionMessage?.text}
        onClose={() => setActionMessage(null)}
      />

      {/* Search & Verification Stage Filter */}
      <FilterBar>
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto flex-1">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search master list by name, phone, email..."
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>

          <select
            value={verificationStageFilter}
            onChange={(e) => {
              setVerificationStageFilter(e.target.value);
              setPage(1);
            }}
            className={SELECT_CLASS}
          >
            {STAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-400 font-medium tabular-nums">
          Showing <strong className="text-slate-900 dark:text-white">{alumniList.length}</strong> master records
        </div>
      </FilterBar>

      {/* Master Audit Table (Balanced Columns, No Desktop Horizontal Scroll) */}
      <TableWrapper>
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-left text-xs text-slate-800 dark:text-slate-200">
            <thead className={TABLE_HEAD_CLASS}>
              <tr>
                <th className="w-[17%] py-3.5 px-3.5">Alumni Profile</th>
                <th className="w-[8%] py-3.5 px-3">Batch & Dept</th>
                <th className="w-[14%] py-3.5 px-3">Assigned Coordinator</th>
                <th className="w-[12%] py-3.5 px-3">Contact Status</th>
                <th className="w-[15%] py-3.5 px-3">Verification Stage</th>
                <th className="w-[8%] py-3.5 px-3">Remarks</th>
                <th className="w-[26%] py-3.5 px-3.5 text-right">Back Officer Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {alumniList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400 italic">
                    No alumni records found matching current criteria.
                  </td>
                </tr>
              ) : (
                alumniList.map((record) => (
                  <tr key={record._id} className={TABLE_ROW_CLASS}>
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-900 dark:text-white truncate" title={record.name}>{record.name}</div>
                      <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px] truncate">{record.mobile || record.email || '—'}</div>
                    </td>
                    <td className="py-3 px-3 text-[#7C3AED] dark:text-purple-400 font-mono font-semibold whitespace-nowrap">
                      <div>{record.batch || '—'}</div>
                      {record.department && (
                        <div className="text-[10px] font-sans font-medium text-slate-500 dark:text-slate-400 truncate">{record.department}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-800 dark:text-slate-200 font-medium truncate" title={record.assignedTo?.name}>
                      {record.assignedTo ? record.assignedTo.name : <span className="text-slate-400 italic">Unassigned</span>}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap"><ContactBadge status={record.contactStatus} /></td>
                    <td className="py-3 px-3 whitespace-nowrap"><StageBadge stage={record.verificationStage} /></td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-mono text-[11px] font-semibold tabular-nums">
                        {record.adminRemarks?.length || 0}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center gap-1.5 justify-end">
                        {record.verificationStage === 'ADMIN_APPROVED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Fully Approved</span>
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setSelectedDiffAlumniId(record._id)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm transition-all"
                              title="Side-by-side comparison between original master data and student submission"
                            >
                              <GitCompare className="w-3.5 h-3.5" />
                              <span>Verify</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRequestCorrection(record)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white shadow-sm transition-all"
                              title="Request correction from assigned Student Coordinator"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Revise</span>
                            </button>

                            {record.escalationLevel !== 'LEVEL_3_HOD' && record.escalationLevel !== 'LEVEL_4_CHAMBER_HEAD' && (
                              <button
                                type="button"
                                onClick={() => handleEscalateToHead(record._id)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition-all"
                                title="Escalate issue (invalid contact / unreachable) to Head Officer Queue"
                              >
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Escalate</span>
                              </button>
                            )}
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedInspectId(record._id)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 transition-all"
                          title="Inspect Full Profile Details"
                        >
                          <Eye className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                          <span>Inspect</span>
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

      {/* Pagination Bar */}
      <FilterBar>
        <div className="text-xs text-slate-600 dark:text-slate-400 font-medium tabular-nums">
          Showing Page <strong className="text-slate-900 dark:text-white">{page}</strong> of{' '}
          <strong className="text-slate-900 dark:text-white">{totalPages}</strong> (Total{' '}
          <strong className="text-[#7C3AED] dark:text-purple-400">{totalRecords}</strong> Records)
        </div>
        <div className="flex items-center gap-3">
          <select
            value={limit}
            onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
            className={SELECT_CLASS}
          >
            <option value={25}>25 per page</option>
            <option value={50}>50 per page</option>
            <option value={100}>100 per page</option>
            <option value={250}>250 per page</option>
          </select>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(prev => Math.max(1, prev - 1))}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-300 dark:border-slate-700 shadow-sm"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
            >
              Next
            </button>
          </div>
        </div>
      </FilterBar>

      {/* Modals & Drawers */}
      <RemarksDrawer
        alumni={selectedRemarkAlumni}
        isOpen={!!selectedRemarkAlumni}
        onClose={() => setSelectedRemarkAlumni(null)}
        onRefresh={fetchData}
      />

      <AlumniInspectModal
        alumniId={selectedInspectId}
        userRole={user?.role}
        isOpen={!!selectedInspectId}
        onClose={() => setSelectedInspectId(null)}
        onActionComplete={fetchData}
      />

      <AlumniDiffReviewModal
        alumniId={selectedDiffAlumniId}
        isOpen={!!selectedDiffAlumniId}
        onClose={() => setSelectedDiffAlumniId(null)}
        onActionComplete={fetchData}
      />
    </PageShell>
  );
};

export default BackOfficeDashboard;
