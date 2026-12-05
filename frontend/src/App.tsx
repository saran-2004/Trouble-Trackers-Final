import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Landing from './pages/Landing';
import AdminLogin from './pages/AdminLogin';
import StudentLogin from './pages/StudentLogin';
import StudentDashboard from './pages/StudentDashboard';
import AdminDashboard from './pages/AdminDashboard';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import ProtectedRoute from './components/ProtectedRoutes';

function App() {
  return (
    <AppProvider>
      <Router>
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
          <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/admin-login" element={<AdminLogin />} />
          <Route path="/student-login" element={<StudentLogin />} />
          
          {/* Dashboards need a login with the right role; otherwise back to the landing page.
              (The API checks permissions too: this only stops the empty page from showing.) */}
          <Route element={<ProtectedRoute allowedRoles={['student']} />}>
            {/* Handles both hyphenated and slashed routes so you never get a blank screen */}
            <Route path="/student-dashboard" element={<StudentDashboard />} />
            <Route path="/student/dashboard" element={<StudentDashboard />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin', 'superadmin']} />}>
            <Route path="/admin-dashboard" element={<AdminDashboard />} />
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['superadmin']} />}>
            <Route path="/superadmin-dashboard" element={<SuperAdminDashboard />} />
          </Route>
        </Routes>
        </div>
      </Router>
    </AppProvider>
  );
}

export default App;