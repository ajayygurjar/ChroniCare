import React, { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import AuthShell from "./AuthShell";
import LoginForm from "./LoginForm";
import SignupForm from "./SignupForm";

const COPY = {
  login: {
    title: "Welcome back.",
    points: [
      "See your next appointment and latest prescriptions",
      "Add to your medical history any time",
      "Doctors: confirm requests and prescribe in one place",
    ],
  },
  signup: {
    title: "Create your account.",
    points: [
      "Patients: book visits and keep your history in one place",
      "Doctors: review requests and write prescriptions",
      "It takes two short steps",
    ],
  },
};

const AuthPage = () => {
  const { token } = useSelector((state) => state.auth);
  const location = useLocation();
  const [mode, setMode] = useState(location.state?.mode === "signup" ? "signup" : "login");

  if (token) return <Navigate to="/dashboard" replace />;

  const copy = COPY[mode];

  return (
    <AuthShell title={copy.title} points={copy.points}>
      {mode === "login" ? (
        <LoginForm onSwitch={() => setMode("signup")} />
      ) : (
        <SignupForm onSwitch={() => setMode("login")} />
      )}
    </AuthShell>
  );
};

export default AuthPage;
