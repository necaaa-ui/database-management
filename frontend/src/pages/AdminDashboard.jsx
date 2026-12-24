import React, { useState, useEffect } from 'react';
import { StageBadge, EscalationBadge } from '../components/StatusBadge';
import ExcelUploadModal from '../components/ExcelUploadModal';
import AlumniInspectModal from '../components/AlumniInspectModal';
import PendingStudentsApproval from '../components/PendingStudentsApproval';
import AddStudentModal from '../components/AddStudentModal';
import KpiCard from '../components/KpiCard';
import {
  PageShell,
  PageBanner,
  PanelCard,
  FilterBar,
  TableWrapper,
  TabBar,
  AlertBanner,
  ConfirmModal,
  INPUT_CLASS,
  SELECT_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS
} from '../components/ui/Primitives';
import VerifiedExport from '../components/VerifiedExport';
import { allAlumni } from '../services/allAlumni';
import api from '../services/api';
import {
  ShieldCheck, Upload, Award, Users, Database, BarChart2,
  CheckCircle2, UserPlus, RefreshCw, AlertCircle, Eye,
  UserCheck, Search, Wallet, Check, X, Trash2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const AdminDashboard = () => {
  const { user } = useAuth();
  const [alumniList, setAlumniList] = useState([]);
  const [stats, setStats] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [payoutRequests, setPayoutRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('approval');
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);
  const [selectedInspectId, setSelectedInspectId] = useState(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState(null);
  const [search, setSearch] = useState('');

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    role: 'STAFF_COORDINATOR',
    department: 'CSE'
  });
  const [creatingUser, setCreatingUser] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [alumniRes, statsRes, usersRes, payoutRes] = await Promise.all([
        allAlumni(),
        api.get('/alumni/stats'),
        api.get('/admin/users'),
        api.get('/admin/payout-requests').catch(() => ({ data: { data: [] } }))
      ]);

      setAlumniList(alumniRes.data.data || []);
      setStats(statsRes.data.stats || null);
      setUsersList(usersRes.data.data || []);
      setPayoutRequests(payoutRes.data.data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching admin data:', error);
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Failed to load admin dashboard data.' });
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleProcessPayout = async (payoutId, action) => {
    setActionMessage(null);
    try {
      const response = await api.put(`/admin/payout-requests/${payoutId}/process`, { action });
      setActionMessage({ type: 'success', text: response.data.message });
      fetchData();
    } catch (error) {
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Failed to process payout request' });
    }
  };

  const resolveFinal = async id => {
    try {
      await api.put('/alumni/' + id + '/escalation', { escalationLevel: 'NONE', remark: 'Resolved by Admin' });
      setActionMessage({ type: 'success', text: 'Final escalation resolved' });
      await fetchData();
    } catch (error) {
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Resolution failed' });
    }
  };

  const handleAdminApprove = async (alumniId) => {
    setActionMessage(null);
    try {
      const response = await api.post(`/admin/approve/${alumniId}`);
      setActionMessage({ type: 'success', text: response.data.message });
      fetchData();
    } catch (error) {
      try {
        const res2 = await api.put(`/alumni/${alumniId}/admin-approve`);
        setActionMessage({ type: 'success', text: res2.data.message });
        fetchData();
      } catch (err2) {
        setActionMessage({ type: 'error', text: error.response?.data?.message || 'Approval failed' });
      }
    }
  };

  const handleBulkApprove = async () => {
    setActionMessage(null);
    try {
      const response = await api.put('/admin/bulk-approve');
      setActionMessage({ type: 'success', text: response.data.message });
      fetchData();
    } catch (error) {
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Bulk approval failed' });
    }
  };

  const handleCreateUserSubmit = async (e) => {
    e.preventDefault();
    setCreatingUser(true);
    setActionMessage(null);
    try {
      const response = await api.post('/admin/users', newUser);
      setActionMessage({ type: 'success', text: response.data.message });
      setNewUser({ name: '', email: '', role: 'STAFF_COORDINATOR', department: 'CSE' });
      setCreatingUser(false);
      fetchData();
    } catch (error) {
      setCreatingUser(false);
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'Failed to create user account' });
    }
  };

  const handleToggleUserStatus = async (usr) => {
    setActionMessage(null);
    try {
      const response = await api.patch(`/admin/users/${usr._id}/status`);
      setActionMessage({ type: 'success', text: response.data.message });
      fetchData();
    } catch (error) {
      setActionMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to update user status'
      });
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteConfirmUser) return;
    setActionMessage(null);
    try {
      const response = await api.delete(`/admin/users/${deleteConfirmUser._id}`);
      setActionMessage({ type: 'success', text: response.data.message });
      setDeleteConfirmUser(null);
      fetchData();
    } catch (error) {
      setActionMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to delete user account'
      });
      setDeleteConfirmUser(null);
    }
  };

  const backOfficerVerifiedBatch = alumniList.filter(a => {
    const isVerified = a.verificationStage === 'VERIFIED_BY_BACK_OFFICER' || a.verificationStage === 'VERIFIED_BY_HEAD';
    if (!isVerified) return false;
    if (!search || search.trim() === '') return true;
    const s = search.toLowerCase().trim();
    return (
      (a.name && a.name.toLowerCase().includes(s)) ||
      (a.mobile && a.mobile.includes(s)) ||
      (a.email && a.email.toLowerCase().includes(s)) ||
      (a.batch && a.batch.toString().includes(s))
    );
  });

  const level4Escalations = alumniList.filter(a => a.verificationStage !== 'ADMIN_APPROVED' && a.escalationLevel === 'LEVEL_4_CHAMBER_HEAD');
  const pendingPayoutCount = payoutRequests.filter(p => p.status === 'PENDING').length;

  const tabs = [
    { id: 'approval', label: 'Final Approval Queue', icon: Award, count: backOfficerVerifiedBatch.length },
    { id: 'student-approvals', label: 'Pending Student Approvals', icon: UserCheck },
    { id: 'users', label: 'System Users & RBAC', icon: Users, count: usersList.length },
    { id: 'escalations', label: 'Level-4 Admin Escalations', icon: AlertCircle, count: level4Escalations.length, badgeTone: level4Escalations.length > 0 ? 'danger' : undefined },
    { id: 'payouts', label: 'Cheque Validation Requests', icon: Wallet, count: pendingPayoutCount }
  ];

  return (
    <PageShell>
      {/* Hero Banner */}
      <PageBanner
        title="System Administrator Command Center"
        subtitle="Master sheet ingestion, user provisioning & RBAC governance, and final approval of Back Officer-verified records."
        icon={ShieldCheck}
        iconTint="violet"
        actions={
          <>
            <button
              type="button"
              onClick={() => setIsAddStudentModalOpen(true)}
              className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 shadow-sm transition-all"
            >
              <UserPlus className="w-4 h-4 text-[#7C3AED] dark:text-purple-400" />
              <span>Add Student Coordinator</span>
            </button>

            <button
              type="button"
              onClick={() => setIsExcelModalOpen(true)}
              className="flex items-center gap-2 text-xs font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2.5 rounded-lg shadow-sm shadow-purple-600/20 transition-all"
            >
              <Upload className="w-4 h-4" />
              <span>Master Excel Ingestion</span>
            </button>

            <button
              type="button"
              onClick={fetchData}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 shadow-sm transition-all"
              title="Refresh Admin Dashboard"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#7C3AED] dark:text-purple-400 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </>
        }
      />

      {/* Global KPIs */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Total Alumni Ingested"
            value={stats.total}
            subtitle="Master database total"
            icon={Database}
            color="violet"
          />
          <KpiCard
            title="Reached %"
            value={`${stats.reachedPercentage}%`}
            subtitle={`${stats.reachedCount || stats.reachedComplete || 0} outreach complete`}
            icon={BarChart2}
            color="emerald"
          />
          <KpiCard
            title="Back Officer Verified %"
            value={`${stats.backOfficerVerifiedPercentage || stats.headVerifiedPercentage || 0}%`}
            subtitle={`${stats.verifiedByBackOfficer || stats.verifiedByHead || 0} verified records`}
            icon={ShieldCheck}
            color="purple"
          />
          <KpiCard
            title="Fully Approved %"
            value={`${stats.fullyApprovedPercentage}%`}
            subtitle={`${stats.adminApproved} final approved`}
            icon={Award}
            color="amber"
          />
        </div>
      )}

      <VerifiedExport />

      {/* Action Feedback */}
      <AlertBanner
        type={actionMessage?.type}
        message={actionMessage?.text}
        onClose={() => setActionMessage(null)}
      />

      {/* Navigation Tabs */}
      <TabBar tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab: Pending Student Approvals */}
      {activeTab === 'student-approvals' && (
        <PendingStudentsApproval onRefreshParent={fetchData} />
      )}

      {/* Tab: Final Approval Queue */}
      {activeTab === 'approval' && (
        <div className="space-y-4">
          <FilterBar>
            <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search verified queue by name, phone, batch..."
                  className={`${INPUT_CLASS} pl-9`}
                />
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 font-medium hidden lg:block">
                Records verified by <strong className="text-[#7C3AED] dark:text-purple-400">Back Officer</strong> awaiting final acceptance
              </div>
            </div>

            {backOfficerVerifiedBatch.length > 0 && (
              <button
                type="button"
                onClick={handleBulkApprove}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition-all shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Bulk Approve All Verified ({backOfficerVerifiedBatch.length})</span>
              </button>
            )}
          </FilterBar>

          <TableWrapper>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="py-3.5 px-4">Alumni Name</th>
                    <th className="py-3.5 px-4">Batch</th>
                    <th className="py-3.5 px-4">Verified By (Back Officer)</th>
                    <th className="py-3.5 px-4">Verification Date</th>
                    <th className="py-3.5 px-4">Current Stage</th>
                    <th className="py-3.5 px-4 text-right">Admin Final Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {backOfficerVerifiedBatch.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400 italic">
                        No records currently waiting for final admin approval.
                      </td>
                    </tr>
                  ) : (
                    backOfficerVerifiedBatch.map((record) => (
                      <tr key={record._id} className={TABLE_ROW_CLASS}>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">{record.name}</div>
                          <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">{record.mobile || record.email || '—'}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#7C3AED] dark:text-purple-400">{record.batch || '—'}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#6D28D9] dark:text-purple-300 flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#7C3AED] dark:text-purple-400" />
                            <span>{record.verifiedByBackOfficer?.name || 'Back Officer Verified'}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{record.verifiedByBackOfficer?.email || ''}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                          {record.backOfficerVerificationDate
                            ? new Date(record.backOfficerVerificationDate).toLocaleDateString()
                            : new Date(record.updatedAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4"><StageBadge stage={record.verificationStage} /></td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedInspectId(record._id)}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 transition-all"
                              title="Inspect Full Profile & Verification Drawer"
                            >
                              <Eye className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                              <span>Inspect</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleAdminApprove(record._id)}
                              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm transition-all"
                            >
                              <Award className="w-3.5 h-3.5" />
                              <span>Accept & Final Approve</span>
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

      {/* Tab: User Access & Role Provisioning */}
      {activeTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

          <PanelCard className="p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#F5F3FF] dark:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/60 text-[#7C3AED] dark:text-purple-400">
                <UserPlus className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">
                Provision System Account
              </h3>
            </div>

            <form onSubmit={handleCreateUserSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  placeholder="e.g. Dr. Ramesh Kumar"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Official Email Address</label>
                <input
                  type="email"
                  required
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  placeholder="e.g. ramesh@college.edu"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Assign User Role</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  className={`${SELECT_CLASS} w-full`}
                >
                  <option value="STAFF_COORDINATOR">Staff Coordinator</option>
                  <option value="HEAD_OFFICER">Head Officer</option>
                  <option value="CHAMBER_BACK_OFFICER">Chamber Back Officer</option>
                  <option value="ADMIN">System Administrator</option>
                </select>
              </div>

              <div>
                <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Department</label>
                <select
                  value={newUser.department}
                  onChange={(e) => setNewUser({ ...newUser, department: e.target.value })}
                  className={`${SELECT_CLASS} w-full`}
                >
                  <option value="CSE">CSE</option>
                  <option value="IT">IT</option>
                  <option value="ECE">ECE</option>
                  <option value="EEE">EEE</option>
                  <option value="MECH">MECH</option>
                  <option value="CIVIL">CIVIL</option>
                  <option value="AIDS">AIDS</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={creatingUser}
                className="w-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white py-2.5 rounded-lg font-bold transition shadow-sm shadow-purple-600/20 disabled:opacity-50 mt-1"
              >
                {creatingUser ? 'Provisioning Account...' : 'Create Account & Issue Credentials'}
              </button>
            </form>
          </PanelCard>

          <TableWrapper className="lg:col-span-2 flex flex-col">
            <div className="px-5 py-4 bg-slate-50/90 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Users className="w-4 h-4 text-[#7C3AED] dark:text-purple-400" />
                <span>Active System User Registry ({usersList.length})</span>
              </h4>
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="py-3 px-4">User Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">System Role</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {usersList.map((usr) => {
                    const isCurrentAccount = user?.id === usr._id || user?._id === usr._id || (user?.email && usr.email && user.email.toLowerCase() === usr.email.toLowerCase());
                    const isActive = usr.isActive !== false;

                    return (
                      <tr key={usr._id} className={TABLE_ROW_CLASS}>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{usr.name}</td>
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">{usr.email}</td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F5F3FF] dark:bg-purple-950/60 text-[#6D28D9] dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 whitespace-nowrap">
                            {usr.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 font-medium">{usr.department || 'All'}</td>
                        <td className="py-3 px-4">
                          {isActive ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/80 whitespace-nowrap">
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                              Inactive
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isCurrentAccount ? (
                            <span className="text-[11px] font-bold text-[#7C3AED] dark:text-purple-300 bg-[#F5F3FF] dark:bg-purple-950/40 px-2.5 py-1 rounded-full border border-purple-200 dark:border-purple-800">
                              Current Account
                            </span>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              {isActive ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleUserStatus(usr)}
                                  className="text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-xs px-2.5 py-1 rounded-lg font-semibold transition"
                                  title="Deactivate User Account"
                                >
                                  Deactivate
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleUserStatus(usr)}
                                  className="text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-xs px-2.5 py-1 rounded-lg font-semibold transition"
                                  title="Activate User Account"
                                >
                                  Activate
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setDeleteConfirmUser(usr)}
                                className="text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-xs px-2.5 py-1 rounded-lg font-semibold transition inline-flex items-center gap-1"
                                title="Delete User Account"
                              >
                                <Trash2 size={13} />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </TableWrapper>
        </div>
      )}

      {/* Tab: Level-4 Admin Escalations */}
      {activeTab === 'escalations' && (
        <PanelCard className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              <span>Level-4 Escalation Drawer (Highest Priority)</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Alumni records requiring direct intervention by Chamber Leadership / System Admin.
            </p>
          </div>

          <TableWrapper>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="py-3 px-4">Alumni Name</th>
                    <th className="py-3 px-4">Batch</th>
                    <th className="py-3 px-4">Mobile</th>
                    <th className="py-3 px-4">Escalation Stage</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {level4Escalations.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400 italic">
                        No active Level-4 Admin escalations.
                      </td>
                    </tr>
                  ) : (
                    level4Escalations.map((item) => (
                      <tr key={item._id} className={TABLE_ROW_CLASS}>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{item.name}</td>
                        <td className="py-3 px-4 text-[#7C3AED] dark:text-purple-400 font-mono font-semibold">{item.batch || '—'}</td>
                        <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">{item.mobile || item.email || '—'}</td>
                        <td className="py-3 px-4"><EscalationBadge level={item.escalationLevel} /></td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedInspectId(item._id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900 border border-sky-200 dark:border-sky-800 inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                            <span>Inspect & Intervene</span>
                          </button>
                          <button type="button" className="ml-2 rounded-full bg-[#7C3AED] px-3 py-2 text-xs text-white" onClick={() => resolveFinal(item._id)}>Resolve Final</button>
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

      {/* Tab: Cheque Validation & Incentive Payout Requests */}
      {activeTab === 'payouts' && (
        <div className="space-y-4">
          <PanelCard className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
                <Wallet className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <span>Head-Officer Forwarded Incentive Payout Requests</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Only student incentive payouts confirmed and forwarded by a Head Officer appear here for Admin cheque approval or rejection (Rate: ₹10 / Admin-approved record).
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700 tabular-nums">
              Pending Requests: {pendingPayoutCount}
            </span>
          </PanelCard>

          <TableWrapper>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="py-3.5 px-4">Student Coordinator</th>
                    <th className="py-3.5 px-4">Department / Year</th>
                    <th className="py-3.5 px-4">Forwarded By</th>
                    <th className="py-3.5 px-4">Verified Records</th>
                    <th className="py-3.5 px-4">Forwarded Amount</th>
                    <th className="py-3.5 px-4">Forwarded Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {payoutRequests.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-slate-400 italic">
                        No Head-Officer-forwarded payout requests found.
                      </td>
                    </tr>
                  ) : (
                    payoutRequests.map((req) => (
                      <tr key={req._id} className={TABLE_ROW_CLASS}>
                        <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                          {req.student?.name || 'Unknown Student'}
                          <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px] font-normal">{req.student?.email}</div>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-700 dark:text-slate-300">
                          {req.student?.department || 'N/A'} {req.student?.year ? `(${req.student.year} Year)` : ''}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                          <div>{req.forwardedByHeadOfficer?.name || 'Head Officer'}</div>
                          {req.headOfficerNotes && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 italic max-w-[180px] truncate" title={req.headOfficerNotes}>
                              &ldquo;{req.headOfficerNotes}&rdquo;
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#7C3AED] dark:text-purple-400 tabular-nums">
                          {req.verifiedRecordsCount} records
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-emerald-700 dark:text-emerald-400 text-sm tabular-nums">
                          ₹{req.requestedAmount}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                          {(req.forwardedAt || req.requestDate) ? new Date(req.forwardedAt || req.requestDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                        </td>
                        <td className="py-3.5 px-4">
                          {req.status === 'PENDING' && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700 whitespace-nowrap">
                              Pending Approval
                            </span>
                          )}
                          {req.status === 'APPROVED_CHEQUE_ISSUED' && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 whitespace-nowrap">
                              Cheque Issued
                            </span>
                          )}
                          {req.status === 'REJECTED' && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-700 whitespace-nowrap">
                              Rejected
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {req.status === 'PENDING' ? (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleProcessPayout(req._id, 'REJECT')}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900 border border-rose-200 dark:border-rose-700 transition-all"
                              >
                                <X className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                                <span>Reject</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleProcessPayout(req._id, 'APPROVE')}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Issue Cheque</span>
                              </button>
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                              Processed {req.processedAt ? new Date(req.processedAt).toLocaleDateString() : ''}
                            </div>
                          )}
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

      {/* Modals */}
      <ExcelUploadModal
        isOpen={isExcelModalOpen}
        onClose={() => setIsExcelModalOpen(false)}
        onRefresh={fetchData}
      />

      <AddStudentModal
        isOpen={isAddStudentModalOpen}
        onClose={() => setIsAddStudentModalOpen(false)}
        onUserAdded={fetchData}
        onRefresh={fetchData}
      />

      <AlumniInspectModal
        alumniId={selectedInspectId}
        userRole={user?.role}
        isOpen={!!selectedInspectId}
        onClose={() => setSelectedInspectId(null)}
        onActionComplete={fetchData}
      />

      <ConfirmModal
        isOpen={!!deleteConfirmUser}
        onClose={() => setDeleteConfirmUser(null)}
        onConfirm={handleConfirmDeleteUser}
        title="Confirm User Deletion"
        subtitle="Permanent account removal"
        icon={Trash2}
        confirmLabel="Confirm Delete"
      >
        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          Are you sure you want to permanently delete user{' '}
          <strong className="text-slate-900 dark:text-white">{deleteConfirmUser?.name}</strong> (
          <span className="font-mono text-[#7C3AED] dark:text-purple-400">{deleteConfirmUser?.email}</span>)? This action
          cannot be undone.
        </p>
      </ConfirmModal>
    </PageShell>
  );
};

export default AdminDashboard;
