import React, { useContext } from "react";
import { assets } from "../assets/assets";
import { AdminContext } from "../context/AdminContext";
import { useNavigate } from "react-router-dom";
import { DoctorContext } from "../context/DoctorContext";
import { adminApi, doctorApi } from "../utils/apiClient";

const Navbar = () => {
  const { aToken, setAToken, isDemo } = useContext(AdminContext);
  const { dToken, setDToken, isDemoDoctor } = useContext(DoctorContext);
  const navigate = useNavigate();

  const logout = () => {
    if (aToken) {
      adminApi.post("/api/admin/logout").catch(() => {});
      setAToken("");
    }
    if (dToken) {
      doctorApi.post("/api/doctor/logout").catch(() => {});
      setDToken("");
    }
    navigate("/");
  };

  const isDemoSession = (aToken && isDemo) || (dToken && isDemoDoctor);
  const roleLabel = aToken
    ? isDemo
      ? "Demo Admin (Read-Only)"
      : "Admin"
    : isDemoDoctor
      ? "Demo Doctor (Read-Only)"
      : "Doctor";

  return (
    <div className="flex justify-between items-center px-4 sm:px-10 py-3 border-b bg-white">
      <div className="flex items-center gap-2 text-xs">
        <img
          className="w-36 sm:w-40 cursor-pointer"
          src={assets.admin_logo}
          alt=""
        />
        <p
          className={`border px-2.5 py-0.5 rounded-full ${
            isDemoSession
              ? "border-blue-300 bg-blue-50 text-blue-800 font-medium"
              : "border-gray-500 text-gray-600"
          }`}
        >
          {roleLabel}
        </p>
      </div>
      <button
        onClick={logout}
        className="bg-primary text-white text-sm px-10 py-2 rounded-full"
      >
        Logout
      </button>
    </div>
  );
};

export default Navbar;
