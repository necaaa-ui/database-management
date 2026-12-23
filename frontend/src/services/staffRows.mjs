export function staffRows(rows, assignedView, department, batch) {
  const unique = key => [...new Set(rows.map(row => String(row[key] ?? '').trim()).filter(Boolean))];
  const editable = rows.filter(row => row.verificationStage !== 'ADMIN_APPROVED');
  const assigned = rows.filter(row => row.assignedTo);
  const available = editable.filter(row => !row.assignedTo);
  return {
    assigned, available,
    visible: (assignedView ? assigned : available).filter(row =>
      (!department || String(row.department).trim() === department) &&
      (!batch || String(row.batch).trim() === batch)),
    departments: unique('department').sort(),
    batches: unique('batch').sort((a, b) => Number(b) - Number(a)),
    level2EscalationQueue: editable.filter(row => row.escalationLevel === 'LEVEL_2_STAFF')
  };
}
