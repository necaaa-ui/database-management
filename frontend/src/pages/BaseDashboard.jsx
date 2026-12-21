import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { redirectToPortalLogin } from '../services/api';
import StudentDashboard from './StudentDashboard';
import StaffDashboard from './StaffDashboard';
import BackOfficeDashboard from './BackOfficeDashboard';
import HeadOfficerDashboard from './HeadOfficerDashboard';
import AdminDashboard from './AdminDashboard';

const BaseDashboard = () => {
  const { user } = useAuth();

  if (!user) {
    redirectToPortalLogin();
    return null;
  }

  switch (user.role) {
    case 'STUDENT_COORDINATOR':
      return <StudentDashboard />;
    case 'STAFF_COORDINATOR':
      return <StaffDashboard />;
    case 'CHAMBER_BACK_OFFICER':
    case 'BACK_OFFICER':
      return <BackOfficeDashboard />;
    case 'HEAD_OFFICER':
      return <HeadOfficerDashboard />;
    case 'ADMIN':
      return <AdminDashboard />;
    default:
      return <Navigate to="/unauthorized" replace />;
  }
};

export default BaseDashboard;
