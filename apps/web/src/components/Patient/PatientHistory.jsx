import { useState } from "react";
import { Alert, Button } from "react-bootstrap";
import { LuPlus, LuFileText } from "react-icons/lu";
import api, { apiErrorMessage } from "../../utils/axiosInstance";
import { useSelector } from "react-redux";
import AddRecordModal from "./AddRecordModal";
import RecordCard from "../Common/RecordCard";
import PageHeader from "../Common/PageHeader";
import EmptyState from "../Common/EmptyState";
import LoadingSpinner from "../Common/LoadingSpinner";
import ConfirmModal from "../Common/ConfirmModal";
import { usePatientHistory } from "../../hooks/usePatientHistory";

const emptyForm = { diagnosis: "", notes: "" };

const PatientHistory = () => {
  const { userId } = useSelector((state) => state.auth);
  const { history, loading, error, refetch } = usePatientHistory(userId);

  // One form for adding and for correcting: `editing` is the record being corrected, or null.
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const openAdd = () => {
    setEditing(null);
    setFormData(emptyForm);
    setSaveError(null);
    setShowModal(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    setFormData({ diagnosis: record.diagnosis, notes: record.notes });
    setSaveError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!userId) return;

    setSaving(true);
    setSaveError(null);
    const body = { diagnosis: formData.diagnosis, notes: formData.notes };
    try {
      if (editing) await api.patch(`/history/${editing.id}`, body);
      else await api.post("/history", body);
      setShowModal(false);
      refetch();
    } catch (err) {
      setSaveError(apiErrorMessage(err, "Could not save the record. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  const askDelete = (record) => {
    setDeleteError(null);
    setToDelete(record);
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/history/${toDelete.id}`);
      setToDelete(null);
      refetch();
    } catch (err) {
      setDeleteError(apiErrorMessage(err, "Could not delete the record. Please try again."));
    } finally {
      setDeleting(false);
    }
  };

  const addButton = (
    <Button onClick={openAdd}>
      <LuPlus aria-hidden="true" /> Add record
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Medical history"
        subtitle={`${history.length} ${history.length === 1 ? "record" : "records"} · newest first`}
        action={addButton}
      />

      {error && <Alert variant="danger">{error}</Alert>}

      {loading ? (
        <LoadingSpinner message="Loading your records..." />
      ) : history.length > 0 ? (
        <div className="cc-stack">
          {history.map((record) => (
            <RecordCard key={record.id} record={record} onEdit={openEdit} onDelete={askDelete} />
          ))}
        </div>
      ) : (
        <div className="cc-card">
          <EmptyState icon={LuFileText} message="No records yet">
            <Button variant="ghost" size="sm" onClick={openAdd}>
              Add your first record
            </Button>
          </EmptyState>
        </div>
      )}

      <AddRecordModal
        show={showModal}
        onHide={() => setShowModal(false)}
        formData={formData}
        setFormData={setFormData}
        handleSubmit={handleSubmit}
        saving={saving}
        error={saveError}
        title={editing ? "Edit record" : "Add record"}
        submitLabel={editing ? "Save changes" : "Save record"}
      />

      <ConfirmModal
        show={!!toDelete}
        title="Delete this record?"
        confirmLabel="Delete record"
        busy={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onHide={() => setToDelete(null)}
      >
        {toDelete && (
          <p className="mb-0">
            &ldquo;{toDelete.diagnosis}&rdquo; will be removed from your medical history. This cannot be undone.
          </p>
        )}
      </ConfirmModal>
    </>
  );
};

export default PatientHistory;
