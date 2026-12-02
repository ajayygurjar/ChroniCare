import { useState } from "react";
import { Alert, Button, Form, Spinner } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import { logoutUser } from "../../store/authSlice";
import api, { apiErrorMessage } from "../../utils/axiosInstance";
import AuthShell from "./AuthShell";
import PasswordField from "./PasswordField";

const POINTS = [
  "Use at least 8 characters",
  "A passphrase of a few words is easy to remember and hard to guess",
  "You will be signed out everywhere, then log in with the new password",
];

const ResetPasswordPage = () => {
  const dispatch = useDispatch();
  const { token: signedIn } = useSelector((state) => state.auth);
  const [params] = useSearchParams();
  const resetToken = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) return setFieldError("Use at least 8 characters");
    if (password !== confirm) return setFieldError("The two passwords do not match");
    setFieldError("");
    setSaving(true);
    setError(null);
    try {
      await api.post("/auth/reset-password", { token: resetToken, password });
      // The API ended every session, this one included.
      if (signedIn) await dispatch(logoutUser());
      setDone(true);
    } catch (err) {
      setError({
        message: apiErrorMessage(err),
        expired: err?.response?.data?.error?.code === "invalid_reset_token",
      });
    } finally {
      setSaving(false);
    }
  };

  let content;
  if (!resetToken) {
    content = (
      <>
        <Alert variant="warning">This link is incomplete. Open the link from the email again, or ask for a new one.</Alert>
        <Link to="/forgot-password">Ask for a new link</Link>
      </>
    );
  } else if (done) {
    content = (
      <>
        <Alert variant="success">Your password has been changed.</Alert>
        <div className="d-grid">
          <Button as={Link} to="/auth" size="lg">
            Log in
          </Button>
        </div>
      </>
    );
  } else {
    content = (
      <Form onSubmit={handleSubmit} noValidate>
        <p className="text-muted mb-3">Choose a new password for your account.</p>

        {error && (
          <Alert variant="danger">
            {error.message}
            {error.expired && (
              <>
                {" "}
                <Link to="/forgot-password">Ask for a new link</Link>
              </>
            )}
          </Alert>
        )}

        <PasswordField
          id="newPassword"
          label="New password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <PasswordField
          id="confirmPassword"
          label="Repeat the new password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={fieldError}
          required
        />

        <div className="d-grid mt-4">
          <Button size="lg" type="submit" disabled={saving}>
            {saving ? <Spinner animation="border" size="sm" /> : "Save new password"}
          </Button>
        </div>
      </Form>
    );
  }

  return (
    <AuthShell title="Choose a new password." points={POINTS}>
      <h2>New password</h2>
      {content}
    </AuthShell>
  );
};

export default ResetPasswordPage;
