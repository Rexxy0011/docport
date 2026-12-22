import { createContext, useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  adminApi,
  notifyApiError,
  parseJwtPayload,
  setUnauthorizedHandler,
} from "../utils/apiClient";

// eslint-disable-next-line react-refresh/only-export-components
export const AdminContext = createContext();

const readIsDemoFromToken = (token) =>
  parseJwtPayload(token)?.isDemo === true;

const AdminContextProvider = (props) => {
  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const [aToken, setATokenState] = useState(
    () => localStorage.getItem("aToken") || ""
  );
  const [isDemo, setIsDemo] = useState(() =>
    readIsDemoFromToken(localStorage.getItem("aToken") || "")
  );
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [dashData, setDashData] = useState(false);

  const setAToken = useCallback((next, options = {}) => {
    if (next) {
      localStorage.setItem("aToken", next);
      setATokenState(next);
      setIsDemo(
        typeof options.isDemo === "boolean"
          ? options.isDemo
          : readIsDemoFromToken(next)
      );
    } else {
      localStorage.removeItem("aToken");
      setATokenState("");
      setIsDemo(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler("aToken", () => {
      localStorage.removeItem("aToken");
      setATokenState("");
      setIsDemo(false);
    });
  }, []);

  useEffect(() => {
    if (!aToken) return;
    let active = true;

    adminApi
      .get("/api/admin/session")
      .then(({ data }) => {
        if (active && data?.success) {
          setIsDemo(data.admin?.isDemo === true);
        }
      })
      .catch(() => {
        // 401 responses are already cleared by the axios interceptor.
      });

    return () => {
      active = false;
    };
  }, [aToken]);

  const getAllDoctors = useCallback(async () => {
    try {
      const { data } = await adminApi.get("/api/admin/all-doctors");
      if (data.success) {
        setDoctors(data.doctors);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      notifyApiError(error, toast);
    }
  }, []);

  const changeAvailability = useCallback(
    async (docId) => {
      try {
        const { data } = await adminApi.post(
          "/api/admin/change-availability",
          { docId }
        );
        if (data.success) {
          toast.success(data.message);
          getAllDoctors();
        } else {
          toast.error(data.message);
        }
      } catch (error) {
        notifyApiError(error, toast);
      }
    },
    [getAllDoctors]
  );

  const getAllAppointments = useCallback(async () => {
    try {
      const { data } = await adminApi.get("/api/admin/appointments");
      if (data.success) {
        setAppointments(data.appointments);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      notifyApiError(error, toast);
    }
  }, []);

  const cancelAppointment = useCallback(
    async (appointmentId) => {
      try {
        const { data } = await adminApi.post("/api/admin/cancel-appointment", {
          appointmentId,
        });
        if (data.success) {
          toast.success(data.message);
          getAllAppointments();
        } else {
          toast.error(data.message);
        }
      } catch (error) {
        notifyApiError(error, toast);
      }
    },
    [getAllAppointments]
  );

  const getDashData = useCallback(async () => {
    try {
      const { data } = await adminApi.get("/api/admin/dashboard");
      if (data.success) {
        setDashData(data.dashData);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      notifyApiError(error, toast);
    }
  }, []);

  const value = {
    aToken,
    setAToken,
    isDemo,
    backendUrl,
    doctors,
    getAllDoctors,
    changeAvailability,
    appointments,
    getAllAppointments,
    setAppointments,
    cancelAppointment,
    dashData,
    getDashData,
  };

  return (
    <AdminContext.Provider value={value}>
      {props.children}
    </AdminContext.Provider>
  );
};

export default AdminContextProvider;
