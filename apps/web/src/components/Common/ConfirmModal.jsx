import { Alert, Button, Modal, Spinner } from "react-bootstrap";

// Asks before something that cannot be undone, such as cancelling a visit or deleting a record.
const ConfirmModal = ({
  show,
  title,
  children,
  confirmLabel,
  keepLabel = "Keep it",
  busy = false,
  error = null,
  onConfirm,
  onHide,
}) => (
  <Modal show={show} onHide={onHide} centered>
    <Modal.Header closeButton>
      <Modal.Title as="h2" style={{ fontSize: "1.3125rem" }}>
        {title}
      </Modal.Title>
    </Modal.Header>
    <Modal.Body>
      {error && <Alert variant="danger">{error}</Alert>}
      {children}
    </Modal.Body>
    <Modal.Footer>
      <Button variant="ghost" onClick={onHide}>
        {keepLabel}
      </Button>
      <Button variant="danger" onClick={onConfirm} disabled={busy}>
        {busy ? <Spinner animation="border" size="sm" /> : confirmLabel}
      </Button>
    </Modal.Footer>
  </Modal>
);

export default ConfirmModal;
