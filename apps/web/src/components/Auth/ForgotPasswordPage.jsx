import { useState } from "react";
import { Alert, Button, Form, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import api, { apiErrorMessage } from "../../utils/axiosInstance";
import AuthShell from "./AuthShell";

const POINTS = [
  "We email you a link to choose a new password",
  "The link works once and expires in 30 minutes",
  "Resetting signs you out on every device",
];

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      setSent(data.message);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthShell title="Forgot your password?" points={POINTS}>
      <h2>Reset your password</h2>

      {sent ? (
        <>
          <Alert variant="success">{sent}</Alert>
          <p className="text-muted">
            Check your inbox, and your spam folder too. The link expires in 30 minutes.
          </p>
          <Link to="/auth">Back to log in</Link>
        </>
      ) : (
        <Form onSubmit={handleSubmit}>
          <p className="text-muted mb-3">
            Enter the email you signed up with and we will send you a link to choose a new password.
          </p>

          {error && <Alert variant="danger">{error}</Alert>}

          <Form.Group className="mb-3" controlId="forgotEmail">
            <Form.Label>Email</Form.Label>
            <Form.Control
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Form.Group>

          <div className="d-grid mt-4">
            <Button size="lg" type="submit" disabled={sending}>
              {sending ? <Spinner animation="border" size="sm" /> : "Send reset link"}
            </Button>
          </div>

          <p className="text-center text-muted mt-4 mb-0" style={{ fontSize: 14 }}>
            Remembered it? <Link to="/auth">Log in</Link>
          </p>
        </Form>
      )}
    </AuthShell>
  );
};

export default ForgotPasswordPage;
