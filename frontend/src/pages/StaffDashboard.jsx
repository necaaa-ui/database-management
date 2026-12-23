import React, { useState, useEffect } from 'react';
import { StageBadge, ContactBadge } from '../components/StatusBadge';
import {
  PageShell,
  PageBanner,
  PanelCard,
  FilterBar,
  TableWrapper,
  TabBar,
  AlertBanner,
  SELECT_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS
} from '../components/ui/Primitives';
import { staffRows } from '../services/staffRows.mjs';
import { allAlumni } from '../services/allAlumni';
import api from '../services/api';
import {
  Users, UserPlus, AlertTriangle, RefreshCw, CheckCircle2,
  ShieldAlert, Mail, Clock
} from 'lucide-react';

const StaffDashboard = () => {
  const [alumniList, setAlumniList] = useState([]);
  const [students, setStudents] = useState([]);
  const [coordinatorActivity, setCoordinatorActivity] = useState([]);
  const [selectedAlumniIds, setSelectedAlumniIds] = useState([]);
  const [targetStudentId, setTargetStudentId] = useState('');
  const [loading, setLoading] = useState(true);
  const [allocating, setAllocating] = useState(false);
  const [sendingEmailId, setSendingEmailId] = useState(null);
  const [sendingReminderId, setSendingReminderId] = useState(null);
  const [remindedStudentIds, setRemindedStudentIds] = useState([]);
  const [message, setMessage] = useState(null);
  const [activeTab, setActiveTab] = useState('allocation');

  const fetchData = async () => {
    setLoading(true);
    setSelectedAlumniIds([]);
    try {
      const [alumniRes, studentsRes, activityRes] = await Promise.allSettled([
        allAlumni(),
        api.get('/staff/students'),
        api.get('/staff/coordinators/activity')
      ]);

      if (alumniRes.status === 'fulfilled') {
        setAlumniList(alumniRes.value?.data?.data || []);
      }
      if (studentsRes.status === 'fulfilled') {
        setStudents(studentsRes.value?.data?.data || []);
      }
      if (activityRes.status === 'fulfilled') {
        setCoordinatorActivity(activityRes.value?.data?.data || []);
      }
      const firstRejected = [alumniRes, studentsRes, activityRes].find((r) => r.status === 'rejected');
      if (firstRejected) {
        setMessage({
          type: 'error',
          text: firstRejected.reason?.response?.data?.message || 'Some coordinator metrics failed to load.'
        });
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching staff dashboard data:', error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const [department, setDepartment] = useState('');
  const [batch, setBatch] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const mailBusy = Boolean(sendingEmailId || sendingReminderId || cooldown);
  const finishMail = () => {
    setCooldown(true);
    setTimeout(() => setCooldown(false), 10000);
  };
  const assignedView = activeTab === 'assigned';
  const { assigned, available, visible, departments, batches, level2EscalationQueue } =
    staffRows(alumniList, assignedView, department, batch);
  const resetFilters = (tab = activeTab) => {
    setSelectedAlumniIds([]);
    setDepartment('');
    setBatch('');
    setActiveTab(tab);
  };
  const reassign = async (record) => {
    setBusy(true);
    try {
      const result = await api.post('/staff/alumni/' + record._id + '/reassign', {
        assignedTo: record.assignedTo._id || record.assignedTo
      });
      setMessage({ type: 'success', text: result.data.message });
      resetFilters('allocation');
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Reassignment failed' });
    } finally {
      await fetchData();
      setBusy(false);
    }
  };
  const inactiveCount = coordinatorActivity.filter(s => s.isInactive).length;

  const handleToggleSelectAll = () => {
    if (selectedAlumniIds.length === visible.length) {
      setSelectedAlumniIds([]);
    } else {
      setSelectedAlumniIds(visible.map(a => a._id));
    }
  };

  const handleToggleSelect = (id) => {
    if (selectedAlumniIds.includes(id)) {
      setSelectedAlumniIds(selectedAlumniIds.filter(i => i !== id));
    } else {
      setSelectedAlumniIds([...selectedAlumniIds, id]);
    }
  };

  const handleAllocateSubmit = async (e) => {
    e.preventDefault();
    if (selectedAlumniIds.length === 0 || !targetStudentId) return;

    setAllocating(true);
    setMessage(null);

    try {
      const response = await api.post('/staff/allocate', {
        alumniIds: selectedAlumniIds,
        studentId: targetStudentId
      });

      const allocatedStudent = students.find(s => s._id === targetStudentId);
      setMessage({
        type: 'success',
        text: `${response.data.message}. You can now dispatch the initiative email to ${allocatedStudent ? allocatedStudent.name : 'the coordinator'}.`
      });
      setSelectedAlumniIds([]);
      setTargetStudentId('');
      setAllocating(false);
      fetchData();
    } catch (error) {
      setAllocating(false);
      setMessage({ type: 'error', text: error.response?.data?.message || 'Allocation failed' });
    }
  };

  const handleSendInitiativeEmail = async (studentId) => {
    setSendingEmailId(studentId);
    setMessage(null);
    try {
      const response = await api.post(`/staff/student-coordinators/${studentId}/send-initiative-mail`);
      if (!response.data?.success) throw new Error('Dispatch not confirmed');
      setMessage({ type: 'success', text: response.data.message });
      finishMail();
    } catch (error) {
      setSendingEmailId(null);
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to dispatch initiative email'
      });
    } finally {
      setSendingEmailId(null);
    }
  };

  const handleSendInitiativeReminder = async (student) => {
    setSendingReminderId(student._id);
    setMessage(null);
    try {
      const response = await api.post(`/staff/coordinators/${student._id}/remind-initiative`);
      if (!response.data?.success) throw new Error('Dispatch not confirmed');
      setMessage({
        type: 'success',
        text: response.data.message || `Initiative reminder dispatched to ${student.name} (${student.email}) successfully.`
      });
      setRemindedStudentIds(prev => [...prev, student._id]);
      finishMail();
      await fetchData();
    } catch (error) {
      setSendingReminderId(null);
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to dispatch initiative reminder email'
      });
    } finally {
      setSendingReminderId(null);
    }
  };

  const handleEscalationUpdate = async (alumniId, newLevel) => {
    setMessage(null);
    try {
      const res = await api.put(`/alumni/${alumniId}/escalation`, {
        escalationLevel: newLevel,
        remark: 'Updated by Staff Coordinator'
      });
      setMessage({ type: 'success', text: res.data?.message || 'Escalation status updated successfully.' });
      fetchData();
    } catch (error) {
      console.error('Error updating escalation:', error);
      setMessage({ type: 'error', text: error.response?.data?.message || 'Failed to update escalation level.' });
    }
  };

  const tabs = [
    { id: 'allocation', label: 'Quota Allocation Manager', icon: UserPlus, count: available.length },
    { id: 'assigned', label: 'Assigned Alumni', icon: Users, count: assigned.length },
    {
      id: 'escalations',
      label: 'Level-2 Escalation Queue',
      icon: AlertTriangle,
      count: level2EscalationQueue.length,
      badgeTone: level2EscalationQueue.length > 0 ? 'danger' : undefined
    },
    {
      id: 'activity',
      label: 'Coordinator Activity & Reminders',
      icon: Clock,
      count: inactiveCount > 0 ? inactiveCount : undefined,
      badgeTone: inactiveCount > 0 ? 'danger' : undefined
    }
  ];

  return (
    <PageShell>
      {/* Hero Banner */}
      <PageBanner
        title="Staff Coordinator Operations Hub"
        subtitle="Manage student outreach quotas, allocate alumni records, dispatch initiative emails, and review Level-2 escalations."
        icon={Users}
        iconTint="violet"
        actions={
          <button
            type="button"
            onClick={fetchData}
            className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 transition-all shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#7C3AED] dark:text-purple-400 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Dashboard</span>
          </button>
        }
      />

      {/* Student Coordinators Workload Cards */}
      <div>
        <h3 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <Users className="w-4 h-4 text-[#7C3AED] dark:text-purple-400" />
          <span>Active Student Coordinators Workload ({students.length})</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {students.map((st) => (
            <PanelCard key={st._id} className="p-5 space-y-3 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white text-sm truncate">{st.name}</span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5F3FF] dark:bg-purple-950/60 text-[#6D28D9] dark:text-purple-300 border border-purple-200 dark:border-purple-800 whitespace-nowrap">
                  {st.department || 'General'}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">{st.email}</div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-800 text-center text-xs">
                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div className="font-extrabold text-slate-900 dark:text-white tabular-nums">{st.totalAssigned}</div>
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Assigned</div>
                </div>
                <div className="p-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30">
                  <div className="font-extrabold text-amber-700 dark:text-amber-400 tabular-nums">{st.pendingSubmission}</div>
                  <div className="text-[10px] font-semibold text-amber-700/80 dark:text-amber-400/80">Pending</div>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30">
                  <div className="font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">{st.submitted}</div>
                  <div className="text-[10px] font-semibold text-emerald-700/80 dark:text-emerald-400/80">Verified</div>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleSendInitiativeEmail(st._id)}
                  disabled={mailBusy}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition disabled:opacity-50 shadow-sm"
                  title="Dispatch assignment & outreach initiative email to this student coordinator"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{sendingEmailId === st._id ? 'Sending...' : 'Dispatch Assignment & Initiative Mail'}</span>
                </button>
              </div>
            </PanelCard>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <TabBar tabs={tabs} activeTab={activeTab} onChange={resetFilters} />

      {/* Notification Message */}
      <div role="status" className="fixed top-5 right-5 z-50 max-w-sm"><AlertBanner
        type={message?.type}
        message={message?.text}
        onClose={() => setMessage(null)}
      /></div>

      {/* Tab 1: Quota Allocation Manager */}
      {(activeTab === 'allocation' || assignedView) && (
        <div className="space-y-4">
          <form onSubmit={handleAllocateSubmit}>
            <FilterBar>
              <div className="flex flex-wrap gap-2 items-center">
                <select aria-label="Department" className={SELECT_CLASS} value={department}
                  onChange={e => { setDepartment(e.target.value); setSelectedAlumniIds([]); }}>
                  <option value="">All Departments</option>
                  {departments.map(d => <option key={d}>{d}</option>)}
                </select>
                <select aria-label="Batch" className={SELECT_CLASS} value={batch}
                  onChange={e => { setBatch(e.target.value); setSelectedAlumniIds([]); }}>
                  <option value="">All Batches</option>
                  {batches.map(b => <option key={b}>{b}</option>)}
                </select>
                {(department || batch) && <button type="button" onClick={() => resetFilters()}
                  className="rounded-full px-3 py-2 text-xs font-semibold text-[#7C3AED] dark:text-violet-300">Clear Filters</button>}
              </div>
              {!assignedView && <>
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Selected:{' '}
                  <strong className="text-[#7C3AED] dark:text-purple-400 text-sm tabular-nums">
                    {selectedAlumniIds.length}
                  </strong>{' '}
                  records
                </span>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <select
                  required
                  value={targetStudentId}
                  onChange={(e) => setTargetStudentId(e.target.value)}
                  className={`${SELECT_CLASS} w-full sm:w-72`}
                >
                  <option value="">-- Select Student Coordinator --</option>
                  {students.map((st) => (
                    <option key={st._id} value={st._id}>
                      {st.name} ({st.totalAssigned} assigned)
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={selectedAlumniIds.length === 0 || !targetStudentId || allocating}
                  className="flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm shadow-purple-600/20 disabled:opacity-50 shrink-0 transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{allocating ? 'Allocating...' : 'Assign Selected'}</span>
                </button>
              </div>
              </>}
            </FilterBar>
          </form>

          <TableWrapper>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    {!assignedView && <th className="px-4 py-3"><span className="sr-only">Selection</span>
                      <input
                        type="checkbox" aria-label="Select all visible unassigned alumni" disabled={!visible.length || loading}
                        checked={selectedAlumniIds.length > 0 && selectedAlumniIds.length === visible.length}
                        onChange={handleToggleSelectAll}
                        className="rounded border-slate-300 dark:border-slate-600 text-[#7C3AED] focus:ring-[#7C3AED]"
                      />
                    </th>}
                    <th className="py-3.5 px-4">Alumni Name</th>
                    <th className="py-3.5 px-4">Batch & Dept</th>
                    <th className="py-3.5 px-4">Assigned Coordinator</th>
                    <th className="py-3.5 px-4">Contact Status</th>
                    <th className="py-3.5 px-4">Verification Stage</th>
                    {assignedView && <th className="px-4 py-3">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {visible.map((record) => (
                    <tr key={record._id} className={TABLE_ROW_CLASS}>
                      {!assignedView && <td className="px-4 py-3">
                        <input
                          type="checkbox" aria-label={record.name} disabled={Boolean(record.assignedTo) || loading}
                          checked={selectedAlumniIds.includes(record._id)}
                          onChange={() => handleToggleSelect(record._id)}
                          className="rounded border-slate-300 dark:border-slate-600 text-[#7C3AED] focus:ring-[#7C3AED]"
                        />
                      </td>}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{record.name}</div>
                        <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                          {record.mobile || record.email || '—'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#7C3AED] dark:text-purple-400 font-mono font-semibold">
                        <span>{record.batch || '—'}</span>
                        {record.department && (
                          <span className="ml-1.5 text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {record.department}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-800 dark:text-slate-200 font-medium">
                        {record.assignedTo ? record.assignedTo.name : <span className="text-amber-700 dark:text-amber-400 italic font-semibold">Unassigned</span>}
                      </td>
                      <td className="py-3.5 px-4"><ContactBadge status={record.contactStatus} /></td>
                      <td className="py-3.5 px-4"><StageBadge stage={record.verificationStage} /></td>
                      {assignedView && <td className="px-4 py-3">
                        <button type="button" disabled={busy || loading || record.verificationStage === 'ADMIN_APPROVED'}
                          onClick={() => reassign(record)}
                          className="rounded-full bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Reassign</button>
                      </td>}
                    </tr>
                  ))}
                  {!visible.length && <tr><td colSpan={6} className="p-6 text-center">{loading ? 'Loading...' : 'No matching alumni'}</td></tr>}
                  </tbody>
              </table>
            </div>
          </TableWrapper>
        </div>
      )}

      {/* Tab 2: Level-2 Escalation Queue */}
      {activeTab === 'escalations' && (
        <TableWrapper>
          <div className="p-4 bg-amber-50/90 dark:bg-amber-950/50 border-b border-amber-200/80 dark:border-amber-800 text-amber-900 dark:text-amber-300 text-xs flex items-center gap-2 font-semibold">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Issues referred by student coordinators for staff review.</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="py-3.5 px-4">Alumni Name</th>
                  <th className="py-3.5 px-4">Contact Info</th>
                  <th className="py-3.5 px-4">Assigned Student</th>
                  <th className="py-3.5 px-4">Recent Outreach Remarks</th>
                  <th className="py-3.5 px-4 text-right">Escalation Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {level2EscalationQueue.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500 dark:text-slate-400 italic">
                      No Level-2 escalations currently active.
                    </td>
                  </tr>
                ) : (
                  level2EscalationQueue.map((record) => (
                    <tr key={record._id} className={TABLE_ROW_CLASS}>
                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                        {record.name}
                        <div className="text-[#7C3AED] dark:text-purple-400 font-mono text-[11px] font-normal">Batch {record.batch || '—'}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800 dark:text-slate-200 font-mono">{record.mobile || '—'}</div>
                        <div className="text-slate-500 dark:text-slate-400">{record.email || '—'}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-800 dark:text-slate-200 font-medium">
                        {record.assignedTo?.name || 'Unassigned'}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs truncate text-slate-600 dark:text-slate-400 italic">
                          {record.adminRemarks?.slice().reverse().find(r => r.message?.startsWith('[Escalation Status'))?.message || record.callLogs?.at(-1)?.remarks || 'No remarks'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleEscalationUpdate(record._id, 'NONE')}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 hover:bg-emerald-100 transition-colors"
                          >
                            Resolve Level-2
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEscalationUpdate(record._id, 'LEVEL_3_HOD')}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F5F3FF] dark:bg-purple-950/60 text-[#6D28D9] dark:text-purple-300 border border-purple-200 dark:border-purple-700 hover:bg-[#EDE9FE] transition-colors"
                          >
                            Escalate to Head (L-3)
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
      )}

      {/* Tab 3: Student Coordinator Activity Monitor & Actionable Reminders */}
      {activeTab === 'activity' && (
        <PanelCard className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#7C3AED] dark:text-purple-400" />
                <span>Student Coordinator Activity Monitor</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Monitors Student Coordinators with pending outreach assignments and triggers official initiative & reminder emails to coordinators inactive for 3+ days.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 tabular-nums">
                Total: <strong className="text-slate-900 dark:text-white">{coordinatorActivity.length}</strong>
              </span>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 tabular-nums">
                Inactive (3+ Days): <strong className="text-rose-800 dark:text-rose-200">{inactiveCount}</strong>
              </span>
            </div>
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
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {coordinatorActivity.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400 italic">
                        No Student Coordinators currently registered.
                      </td>
                    </tr>
                  ) : (
                    coordinatorActivity.map((student) => {
                      const isSentToday = student.remindedToday || remindedStudentIds.includes(student._id);
                      return (
                        <tr key={student._id} className={TABLE_ROW_CLASS}>
                          <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                            <div>{student.name}</div>
                            <div className="text-[10px] text-slate-500 font-normal">Student Coordinator</div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                            {student.department || 'CSE'} ({student.year || '3rd Year'})
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-400">
                            {student.email}
                          </td>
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
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {!student.isInactive ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                <CheckCircle2 className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
                                <span>On Track</span>
                              </span>
                            ) : isSentToday ? (
                              <button
                                type="button"
                                disabled
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 opacity-90 cursor-not-allowed"
                                title="Reminder email has already been dispatched today"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Mail Sent (Today)</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSendInitiativeReminder(student)}
                                disabled={mailBusy}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm transition disabled:opacity-50"
                                title="Dispatch initiative reminder email to this inactive coordinator"
                              >
                                {sendingReminderId === student._id ? (
                                  <>
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                    <span>Sending...</span>
                                  </>
                                ) : (
                                  <>
                                    <Mail className="w-3.5 h-3.5" />
                                    <span>Send Initiative / Reminder Mail</span>
                                  </>
                                )}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </TableWrapper>
        </PanelCard>
      )}
    </PageShell>
  );
};

export default StaffDashboard;
