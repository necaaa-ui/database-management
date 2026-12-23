import React, { useState, useEffect } from 'react';
import { EscalationBadge } from '../components/StatusBadge';
import AlumniInspectModal from '../components/AlumniInspectModal';
import KpiCard from '../components/KpiCard';
import {
  PageShell,
  PageBanner,
  PanelCard,
  TableWrapper,
  TabBar,
  AlertBanner,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS
} from '../components/ui/Primitives';
import { allAlumni } from '../services/allAlumni';
import api from '../services/api';
import {
  ShieldCheck, AlertTriangle, RefreshCw, CheckCircle2,
  Clock, Users, ArrowRight, Eye, Database, Download, BarChart2, Wallet, Send, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const HeadOfficerDashboard = () => {
  const { user } = useAuth();
  const [alumniList, setAlumniList] = useState([]);
  const [inactiveStudents, setInactiveStudents] = useState([]);
  const [studentIncentives, setStudentIncentives] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('incentives');
  const [actionMessage, setActionMessage] = useState(null);
  const [selectedInspectId, setSelectedInspectId] = useState(null);
  const [forwardTarget, setForwardTarget] = useState(null);
  const [forwardNotes, setForwardNotes] = useState('');
  const [forwarding, setForwarding] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [alumniRes, inactiveRes, statsRes, incentivesRes] = await Promise.all([
        allAlumni(),
        api.get('/officer/inactive-students'),
        api.get('/alumni/stats'),
        api.get('/officer/student-incentives').catch(() => ({ data: { data: [] } }))
      ]);

      setAlumniList(alumniRes.data.data || []);
      setInactiveStudents(inactiveRes.data.data || []);
      setStats(statsRes.data.stats || null);
      setStudentIncentives(incentivesRes.data.data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching head officer data:', error);
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Failed to load Head Officer dashboard data.' });
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleForwardPayout = async () => {
    if (!forwardTarget) return;
    setForwarding(true);
    setActionMessage(null);
    try {
      const res = await api.post('/officer/forward-payout', {
        studentId: forwardTarget._id,
        headOfficerNotes: forwardNotes
      });
      setActionMessage({
        type: 'success',
        text: res.data.message || `Forwarded ${forwardTarget.name}'s payout request to Admin.`
      });
      setForwardTarget(null);
      setForwardNotes('');
      await fetchData();
    } catch (error) {
      setActionMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to forward payout request to Admin.'
      });
    } finally {
      setForwarding(false);
    }
  };

  const handleEscalationUpdate = async (alumniId, newLevel) => {
    setActionMessage(null);
    try {
      await api.put(`/alumni/${alumniId}/escalation`, {
        escalationLevel: newLevel,
        remark: `Escalation status updated by Head Officer (${user?.name || 'Head Officer'})`
      });
      setActionMessage({ type: 'success', text: `Escalation updated successfully!` });
      fetchData();
    } catch (error) {
      console.error('Error updating escalation:', error);
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Failed to update escalation' });
    }
  };

  const handleDownloadDepartmentReport = () => {
    if (!alumniList || alumniList.length === 0) return;
    const headers = ['Name', 'Mobile', 'Batch', 'Department', 'Contact Status', 'Verification Stage', 'Escalation Level', 'Assigned Student'];
    const rows = alumniList.map(a => [
      `"${a.name || ''}"`,
      `"${a.mobile || ''}"`,
      `"${a.batch || ''}"`,
      `"${a.department || ''}"`,
      `"${a.contactStatus || ''}"`,
      `"${a.verificationStage || ''}"`,
      `"${a.escalationLevel || 'NONE'}"`,
      `"${a.assignedTo?.name || 'Unassigned'}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Department_Alumni_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const level3Escalations = alumniList.filter(a => a.verificationStage !== 'ADMIN_APPROVED' && a.escalationLevel === 'LEVEL_3_HOD');
  const inactiveCount = inactiveStudents.filter(s => s.isInactive).length;
  const readyToForwardCount = studentIncentives.filter(s => s.canForward).length;

  const tabs = [
    {
      id: 'incentives',
      label: 'Student Incentives & Payout Forwarding',
      icon: Wallet,
      count: readyToForwardCount,
      badgeTone: readyToForwardCount > 0 ? 'primary' : undefined
    },
    {
      id: 'escalations',
      label: 'Escalated Alumni Issues Queue',
      icon: AlertTriangle,
      count: level3Escalations.length,
      badgeTone: level3Escalations.length > 0 ? 'danger' : undefined
    },
    {
      id: 'inactivity',
      label: 'Coordinator Activity Monitor',
      icon: Clock,
      count: inactiveCount,
      badgeTone: inactiveCount > 0 ? 'danger' : undefined
    }
  ];

  return (
    <PageShell>
      {/* Hero Banner */}
      <PageBanner
        title="Head Officer Governance & Escalations Command"
        subtitle="High-level department outreach progress monitoring, Level-3 issue escalations queue, and read-only Student Coordinator activity governance."
        icon={ShieldCheck}
        iconTint="violet"
        actions={
          <>
            <button
              type="button"
              onClick={handleDownloadDepartmentReport}
              className="flex items-center gap-2 text-xs font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2.5 rounded-lg shadow-sm shadow-purple-600/20 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Department Report</span>
            </button>
            <button
              type="button"
              onClick={fetchData}
              className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 transition-all shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#7C3AED] dark:text-purple-400 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Portal</span>
            </button>
          </>
        }
      />

      {/* Global KPIs */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Total Department Alumni"
            value={stats.total}
            subtitle="Master database total"
            icon={Database}
            color="violet"
          />
          <KpiCard
            title="Outreach Progress"
            value={`${stats.reachedPercentage}%`}
            subtitle={`${stats.reachedCount || stats.reachedComplete || 0} outreach complete`}
            icon={CheckCircle2}
            color="emerald"
          />
          <KpiCard
            title="Remaining Outreach"
            value={stats.remainingCount ?? (stats.total - (stats.reachedCount || 0))}
            subtitle="Pending outreach completion"
            icon={Clock}
            color="amber"
          />
          <KpiCard
            title="Level-3 Escalations"
            value={level3Escalations.length}
            subtitle="Unreachable / Invalid contact issues"
            icon={AlertTriangle}
            color="rose"
          />
        </div>
      )}

      {/* Department Progress Summary Bar */}
      {stats && (
        <PanelCard className="p-6 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#7C3AED] dark:text-purple-400" />
              <span>Department Outreach Completion Rate</span>
            </span>
            <span className="text-emerald-700 dark:text-emerald-400 font-extrabold text-sm tabular-nums">
              {stats.reachedPercentage}% Completed
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-3 overflow-hidden border border-slate-200/80 dark:border-slate-700">
            <div
              className="bg-gradient-to-r from-[#7C3AED] to-emerald-500 h-3 rounded-full transition-all duration-700"
              style={{ width: `${Math.min(100, Math.max(0, stats.reachedPercentage || 0))}%` }}
            />
          </div>
        </PanelCard>
      )}

      {/* Feedback Banner */}
      <AlertBanner
        type={actionMessage?.type}
        message={actionMessage?.text}
        onClose={() => setActionMessage(null)}
      />

      {/* Tabs */}
      <TabBar tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab: Student Incentives & Payout Forwarding */}
      {activeTab === 'incentives' && (
        <PanelCard className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
                <Wallet className="w-5 h-5 text-[#7C3AED] dark:text-purple-400" />
                <span>Student Coordinator Verified Records & Incentive Forwarding</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Review each student coordinator&apos;s verified alumni count and forward eligible incentive amounts (₹10 / Admin-approved record) to Admin for cheque approval or rejection.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-violet-50 dark:bg-purple-950/70 text-[#7C3AED] dark:text-purple-300 border border-violet-200 dark:border-purple-700 tabular-nums shrink-0">
              Ready to Forward: {readyToForwardCount}
            </span>
          </div>

          <TableWrapper>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="py-3 px-4">Student Coordinator</th>
                    <th className="py-3 px-4">Dept & Year</th>
                    <th className="py-3 px-4 text-center">Officer Verified</th>
                    <th className="py-3 px-4 text-center">Admin Approved</th>
                    <th className="py-3 px-4">Eligible Balance</th>
                    <th className="py-3 px-4">Payout Status</th>
                    <th className="py-3 px-4 text-right">Head Officer Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {studentIncentives.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400 italic">
                        No approved student coordinators found.
                      </td>
                    </tr>
                  ) : (
                    studentIncentives.map((student) => (
                      <tr key={student._id} className={TABLE_ROW_CLASS}>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">{student.name}</div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{student.email}</div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                          {student.department || '—'} {student.year ? `(${student.year})` : ''}
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
                          {student.backOfficerVerifiedCount} / {student.totalAssigned}
                        </td>
                        <td className="py-3.5 px-4 text-center font-extrabold text-[#7C3AED] dark:text-purple-400 tabular-nums">
                          {student.adminApprovedCount} records
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-emerald-700 dark:text-emerald-400 text-sm tabular-nums">
                          ₹{student.eligibleAmount}
                          {student.withdrawnAmount > 0 && (
                            <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                              Paid: ₹{student.withdrawnAmount}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {student.pendingRequest ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700 whitespace-nowrap">
                              <Clock className="w-3 h-3" />
                              Forwarded (₹{student.pendingRequest.requestedAmount} Pending Admin)
                            </span>
                          ) : student.canForward ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 whitespace-nowrap">
                              <CheckCircle2 className="w-3 h-3" />
                              Eligible to Forward
                            </span>
                          ) : student.latestRequest?.status === 'APPROVED_CHEQUE_ISSUED' && student.eligibleAmount === 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                              All Verified Paid
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                              No Balance
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            disabled={!student.canForward}
                            onClick={() => {
                              setForwardTarget(student);
                              setForwardNotes('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                            title={student.canForward ? 'Forward incentive payout to Admin' : 'Requires eligible balance and no pending request'}
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{student.pendingRequest ? 'Forwarded' : 'Forward'}</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </TableWrapper>
        </PanelCard>
      )}

      {/* Tab 1: Level-3 Escalated Alumni Issues Queue */}
      {activeTab === 'escalations' && (
        <PanelCard className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              <span>Level-3 Escalated Alumni Issues Queue</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Alumni records where contact numbers were invalid, wrong, or unreachable, requiring Head Officer intervention.
            </p>
          </div>

          <TableWrapper>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="py-3 px-4">Alumni Name</th>
                    <th className="py-3 px-4">Batch</th>
                    <th className="py-3 px-4">Mobile Phone</th>
                    <th className="py-3 px-4">Escalation Stage</th>
                    <th className="py-3 px-4 text-right">Head Officer Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {level3Escalations.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400 italic">
                        No active Level-3 Head escalations requiring resolution.
                      </td>
                    </tr>
                  ) : (
                    level3Escalations.map((item) => (
                      <tr key={item._id} className={TABLE_ROW_CLASS}>
                        <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">{item.name}</td>
                        <td className="py-3.5 px-4 text-[#7C3AED] dark:text-purple-400 font-mono font-semibold">{item.batch || '—'}</td>
                        <td className="py-3.5 px-4 font-mono text-slate-700 dark:text-slate-300">{item.mobile || item.email || '—'}</td>
                        <td className="py-3.5 px-4"><EscalationBadge level={item.escalationLevel} /></td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedInspectId(item._id)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900 border border-sky-200 dark:border-sky-800 inline-flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                              <span>Inspect Issue</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEscalationUpdate(item._id, 'NONE')}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 shadow-sm"
                              title="Resolve issue & return record to routine outreach"
                            >
                              <span>Resolve Escalation</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEscalationUpdate(item._id, 'LEVEL_4_CHAMBER_HEAD')}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#7C3AED] hover:bg-[#6D28D9] text-white inline-flex items-center gap-1 shadow-sm"
                              title="Escalate to Level-4 Admin (Final)"
                            >
                              <span>Escalate to Admin (Final)</span>
                              <ArrowRight className="w-3.5 h-3.5" />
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
        </PanelCard>
      )}

      {/* Tab 2: Read-Only Student Coordinator Activity Monitor */}
      {activeTab === 'inactivity' && (
        <PanelCard className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#7C3AED] dark:text-purple-400" />
                <span>Student Coordinator Activity Monitor</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Read-only monitoring of Student Coordinators with pending outreach assignments. Quota management and outreach initiative emails are administered exclusively by Department Staff Coordinators.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
              Read-Only Monitoring
            </span>
          </div>

          <TableWrapper>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Department & Year</th>
                    <th className="py-3 px-4">Contact Info</th>
                    <th className="py-3 px-4">Pending Records</th>
                    <th className="py-3 px-4">Inactivity Status</th>
                    <th className="py-3 px-4 text-right">Monitoring Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {inactiveStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400 italic">
                        All Student Coordinators are actively logging outreach activity.
                      </td>
                    </tr>
                  ) : (
                    inactiveStudents.map((student) => (
                      <tr key={student._id} className={TABLE_ROW_CLASS}>
                        <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">{student.name}</td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{student.department || 'CSE'} ({student.year || '3rd Year'})</td>
                        <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-400">{student.email}</td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700 tabular-nums">
                            {student.pendingCount} pending
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {student.isInactive ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-700 whitespace-nowrap">
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                              <span>Inactive (3+ Days)</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Active</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                            Monitored by Staff
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </TableWrapper>
        </PanelCard>
      )}

      {/* Forward Payout Confirmation Modal */}
      {forwardTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#151D2F] w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#1E293B]">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-[#7C3AED] dark:text-purple-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Forward Incentive Payout to Admin</h3>
              </div>
              <button
                type="button"
                onClick={() => setForwardTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Student Coordinator:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{forwardTarget.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Admin-Approved Records:</span>
                  <span className="font-bold text-[#7C3AED] dark:text-purple-400">{forwardTarget.adminApprovedCount} records</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700 text-sm font-extrabold">
                  <span className="text-slate-900 dark:text-white">Payout Amount to Forward:</span>
                  <span className="text-emerald-700 dark:text-emerald-400">₹{forwardTarget.eligibleAmount}</span>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Head Officer Recommendation Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={forwardNotes}
                  onChange={(e) => setForwardNotes(e.target.value)}
                  placeholder="Verified student outreach records; recommended for cheque approval..."
                  className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setForwardTarget(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleForwardPayout}
                  disabled={forwarding}
                  className="px-4 py-2 rounded-lg text-xs font-bold bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{forwarding ? 'Forwarding...' : 'Confirm & Forward to Admin'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Inspection Drawer */}
      <AlumniInspectModal
        alumniId={selectedInspectId}
        isOpen={!!selectedInspectId}
        onClose={() => setSelectedInspectId(null)}
        onActionComplete={fetchData}
      />
    </PageShell>
  );
};

export default HeadOfficerDashboard;
