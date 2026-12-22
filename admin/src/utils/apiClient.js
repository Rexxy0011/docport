import axios from "axios";

const unauthorizedHandlers = {};

export const setUnauthorizedHandler = (tokenKey, fn) => {
  unauthorizedHandlers[tokenKey] = fn;
};

export const parseJwtPayload = (token) => {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "="
    );
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
};

const createApiClient = (tokenKey) => {
  const client = axios.create({
    baseURL: import.meta.env.VITE_BACKEND_URL,
  });

  client.interceptors.request.use((config) => {
    const token = localStorage.getItem(tokenKey);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error?.response?.status === 401 && unauthorizedHandlers[tokenKey]) {
        unauthorizedHandlers[tokenKey]();
      }
      return Promise.reject(error);
    }
  );

  return client;
};

export const adminApi = createApiClient("aToken");
export const doctorApi = createApiClient("dToken");

export const apiErrorMessage = (error, fallback = "Request failed") =>
  error?.response?.data?.message || error?.message || fallback;

export const isDemoReadOnlyError = (error) =>
  error?.response?.status === 403 &&
  error?.response?.data?.code === "DEMO_READ_ONLY";

export const notifyApiError = (error, toastLib, fallback = "Request failed") => {
  if (isDemoReadOnlyError(error)) {
    toastLib(
      apiErrorMessage(
        error,
        "Demo Admin mode is read-only. Changes are disabled."
      ),
      {
        icon: "🔒",
        style: {
          background: "#EFF6FF",
          color: "#1E3A8A",
          border: "1px solid #BFDBFE",
        },
      }
    );
    return;
  }
  toastLib.error(apiErrorMessage(error, fallback));
};
