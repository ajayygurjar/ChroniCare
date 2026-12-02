import { useState } from "react";
import { Alert, Button, Col, Form, Row, Spinner } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import PageHeader from "../components/Common/PageHeader";
import { useFormValidation } from "../hooks/useFormValidation";
import { profileUpdated } from "../store/authSlice";
import api, { apiErrorMessage } from "../utils/axiosInstance";
import { toLocalISODate } from "../utils/format";
import { aboutYouRules, addressAndWorkRules } from "../utils/profileRules";

// The form starts from the profile that came with the session; empty values become "".
const formFrom = (profile) => ({
  firstName: profile?.firstName ?? "",
  lastName: profile?.lastName ?? "",
  gender: profile?.gender ?? "",
  dateOfBirth: profile?.dateOfBirth ?? "",
  phone: profile?.phone ?? "",
  address: profile?.address ?? "",
  speciality: profile?.speciality ?? "",
  experience: profile?.experience != null ? String(profile.experience) : "",
});

const ProfilePage = () => {
  const dispatch = useDispatch();
  const { role, profile } = useSelector((state) => state.auth);
  const isDoctor = role === "doctor";

  const [rules] = useState(() => ({ ...aboutYouRules, ...addressAndWorkRules(role) }));
  const { formData, errors, handleChange, validate } = useFormValidation(formFrom(profile), rules);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  const onChange = (e) => {
    setSaved(false);
    handleChange(e);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setSaved(false);
    setError(null);

    const { speciality, experience, ...details } = formData;
    try {
      const { data } = await api.patch("/auth/me", {
        ...details,
        ...(isDoctor && { speciality, experience: Number(experience) }),
      });
      dispatch(profileUpdated(data.user));
      setSaved(true);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save your details. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  const field = (name, label, props = {}) => (
    <Form.Group className="mb-3" controlId={`profile-${name}`}>
      <Form.Label>{label}</Form.Label>
      <Form.Control
        name={name}
        value={formData[name]}
        onChange={onChange}
        isInvalid={!!errors[name]}
        {...props}
      />
      <Form.Control.Feedback type="invalid">{errors[name]}</Form.Control.Feedback>
    </Form.Group>
  );

  return (
    <div className="cc-narrow">
      <PageHeader
        title="Your profile"
        subtitle={
          isDoctor
            ? "Patients see your name, speciality and experience when they book."
            : "Your doctors see these details when you book a visit."
        }
      />

      <div className="cc-card" style={{ maxWidth: 640 }}>
        <Form onSubmit={handleSubmit} noValidate>
          {saved && <Alert variant="success">Your details are saved.</Alert>}
          {error && <Alert variant="danger">{error}</Alert>}

          <Form.Group className="mb-3" controlId="profile-email">
            <Form.Label>Email</Form.Label>
            <Form.Control type="email" value={profile?.email ?? ""} readOnly plaintext />
            <Form.Text>You sign in with this email. It cannot be changed here.</Form.Text>
          </Form.Group>

          <Row>
            <Col sm={6}>{field("firstName", "First name", { type: "text", autoComplete: "given-name" })}</Col>
            <Col sm={6}>{field("lastName", "Last name", { type: "text", autoComplete: "family-name" })}</Col>
          </Row>
          <Row>
            <Col sm={6}>
              <Form.Group className="mb-3" controlId="profile-gender">
                <Form.Label>Gender</Form.Label>
                <Form.Select name="gender" value={formData.gender} onChange={onChange} isInvalid={!!errors.gender}>
                  <option value="">Select</option>
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </Form.Select>
                <Form.Control.Feedback type="invalid">{errors.gender}</Form.Control.Feedback>
              </Form.Group>
            </Col>
            <Col sm={6}>
              {field("dateOfBirth", "Date of birth", { type: "date", max: toLocalISODate(), autoComplete: "bday" })}
            </Col>
          </Row>
          {field("phone", "Phone", { type: "tel", autoComplete: "tel" })}
          {field("address", "Address", { type: "text", autoComplete: "street-address" })}

          {isDoctor && (
            <Row>
              <Col sm={7}>{field("speciality", "Speciality", { type: "text", placeholder: "e.g., Cardiologist" })}</Col>
              <Col sm={5}>{field("experience", "Experience (years)", { type: "number", min: 0, max: 70 })}</Col>
            </Row>
          )}

          <div className="d-flex justify-content-end mt-2">
            <Button type="submit" disabled={saving}>
              {saving ? <Spinner animation="border" size="sm" /> : "Save changes"}
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
};

export default ProfilePage;
