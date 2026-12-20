import axios from "axios";
import httpStatus from "http-status";
import { createContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import server from "../environment";

export const AuthContext = createContext({});

const client = axios.create({
  baseURL: `${server}/api/v1/users`,
});

function readStoredUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const [userData, setUserData] = useState(readStoredUser);
  const navigate = useNavigate();

  // Verify stored token against the backend on mount
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    client
      .get("/me", { params: { token } })
      .then((res) => {
        if (res.data?.user) {
          setUserData(res.data.user);
          localStorage.setItem("user", JSON.stringify(res.data.user));
        }
      })
      .catch((err) => {
        // Clear invalid/expired token if backend explicitly rejects it
        if (err?.response?.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          setUserData(null);
        }
      });
  }, []);

  const handleRegister = async (name, username, password) => {
    const response = await client.post("/register", {
      name,
      username,
      password,
    });

    if (response.status === httpStatus.CREATED) {
      if (response.data?.token) {
        localStorage.setItem("token", response.data.token);
      }
      if (response.data?.user) {
        localStorage.setItem("user", JSON.stringify(response.data.user));
        setUserData(response.data.user);
      }
      navigate("/home");
      return response.data.message;
    }
    return response.data?.message;
  };

  const handleLogin = async (username, password) => {
    const response = await client.post("/login", {
      username,
      password,
    });

    if (response.status === httpStatus.OK) {
      localStorage.setItem("token", response.data.token);
      if (response.data?.user) {
        localStorage.setItem("user", JSON.stringify(response.data.user));
        setUserData(response.data.user);
      }
      navigate("/home");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUserData(null);
    navigate("/auth");
  };

  const getHistoryOfUser = async () => {
    const response = await client.get("/get_all_activity", {
      params: {
        token: localStorage.getItem("token"),
      },
    });
    return response.data;
  };

  const addToUserHistory = async (meetingCode) => {
    const response = await client.post("/add_to_activity", {
      token: localStorage.getItem("token"),
      meeting_code: meetingCode,
    });
    return response;
  };

  const data = {
    userData,
    setUserData,
    addToUserHistory,
    getHistoryOfUser,
    handleRegister,
    handleLogin,
    handleLogout,
  };

  return <AuthContext.Provider value={data}>{children}</AuthContext.Provider>;
};
