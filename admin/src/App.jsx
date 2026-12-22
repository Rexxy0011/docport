import React, { useContext } from "react";
import Login from "./pages/Login";
import { AdminContext } from "./context/AdminContext";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import { Navigate, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Admin/Dashboard";
import AllApointments from "./pages/Admin/AllApointments";
import AddDoctor from "./pages/Admin/AddDoctor";
import DoctorsList from "./pages/Admin/DoctorsList";
import { DoctorContext } from "./context/DoctorContext";
import { Toaster } from "react-hot-toast";
import DoctorDashboard from "./pages/Doctor/DoctorDashboard";
import DoctorAppointment from "./pages/Doctor/DoctorAppointment";
import DoctorProfile from "./pages/Doctor/DoctorProfile";

const App = () => {
  const { aToken, isDemo } = useContext(AdminContext);
  const { dToken, isDemoDoctor } = useContext(DoctorContext);

  if (!aToken && !dToken) {
    return (
      <>
        <Login />
        <Toaster position="top-center" />
      </>
    );
  }

  const homeRedirect = aToken ? "/admin-dashboard" : "/doctor-dashboard";
  const isDemoAdminSession = Boolean(aToken && isDemo);
  const isDemoDoctorSession = Boolean(!aToken && dToken && isDemoDoctor);

  return (
    <div className="bg-[#f8f9fd]">
      <Toaster position="top-center" />
      <Navbar />
      {(isDemoAdminSession || isDemoDoctorSession) && (
        <div
          role="status"
          className="bg-blue-50 border-b border-blue-200 text-blue-900 px-4 sm:px-10 py-2.5 text-xs sm:text-sm flex items-center justify-center gap-2"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-blue-500 shrink-0" />
          <p className="text-center">
            {isDemoAdminSession
              ? "Demo Admin Mode (Read-Only) — Explore all dashboards and data freely. Edits, uploads, and deletions are disabled."
              : "Demo Doctor Mode (Read-Only) — Explore the doctor dashboard, appointments, and profile freely. Edits and status changes are disabled."}
          </p>
        </div>
      )}

      <div className="flex items-start">
        <Sidebar />
        <Routes>
          <Route path="/" element={<Navigate to={homeRedirect} replace />} />

          {aToken && (
            <>
              <Route path="/admin-dashboard" element={<Dashboard />} />
              <Route path="/all-appointments" element={<AllApointments />} />
              <Route path="/add-doctor" element={<AddDoctor />} />
              <Route path="/doctor-list" element={<DoctorsList />} />
            </>
          )}

          {dToken && (
            <>
              <Route path="/doctor-dashboard" element={<DoctorDashboard />} />
              <Route
                path="/doctor-appointments"
                element={<DoctorAppointment />}
              />
              <Route path="/doctor-profile" element={<DoctorProfile />} />
            </>
          )}

          <Route path="*" element={<Navigate to={homeRedirect} replace />} />
        </Routes>
      </div>
    </div>
  );
};

export default App;
