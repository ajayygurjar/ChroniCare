import { Button } from 'react-bootstrap';
import { LuPill, LuHourglass, LuPencil, LuTrash2 } from 'react-icons/lu';

// One medical-history entry. Pass onAddPrescription (doctor view) to offer the action
// when the record has no prescription yet. Pass onEdit and onDelete (patient view) to let
// the patient change the record; the API allows that only until a doctor prescribes on it.
const RecordCard = ({ record, onAddPrescription, onEdit, onDelete }) => {
  const date = record.date ? new Date(record.date) : null;
  const rx = record.prescription;
  const dosing = rx ? [rx.time, rx.meal].filter(Boolean).join(' · ') : '';

  return (
    <article className="cc-card cc-rec">
      <div className="cc-rec-date">
        <b>{date ? String(date.getDate()).padStart(2, '0') : '--'}</b>
        <span>
          {date ? date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'No date'}
        </span>
      </div>

      <div style={{ minWidth: 0 }}>
        <div className="cc-rec-head">
          <h3>{record.diagnosis}</h3>
          {rx && <span className="cc-chip">Prescription</span>}
          {!rx && (onEdit || onDelete) && (
            <div className="cc-rec-actions">
              {onEdit && (
                <Button size="sm" variant="ghost" onClick={() => onEdit(record)} aria-label={`Edit ${record.diagnosis}`}>
                  <LuPencil aria-hidden="true" /> Edit
                </Button>
              )}
              {onDelete && (
                <Button size="sm" variant="ghost-danger" onClick={() => onDelete(record)} aria-label={`Delete ${record.diagnosis}`}>
                  <LuTrash2 aria-hidden="true" /> Delete
                </Button>
              )}
            </div>
          )}
        </div>
        {record.notes && <p className="cc-rec-notes">{record.notes}</p>}

        {rx ? (
          <div className="cc-rxbox">
            <LuPill aria-hidden="true" />
            <div className="grow">
              <b>{rx.drug}</b>
              {dosing && ` · ${dosing}`}
              <div className="cc-sub">
                {rx.prescribedBy && `Prescribed by Dr. ${rx.prescribedBy}`}
                {rx.addedAt && ` · ${new Date(rx.addedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}`}
              </div>
            </div>
          </div>
        ) : (
          <div className="cc-rxbox empty">
            <LuHourglass aria-hidden="true" />
            <div className="grow">No prescription for this visit</div>
            {onAddPrescription && (
              <Button size="sm" onClick={() => onAddPrescription(record.id)}>
                Add prescription
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

export default RecordCard;
