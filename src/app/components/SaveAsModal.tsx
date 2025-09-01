"use client";
import "./styling.css";

interface SaveAsModalProps {
  show: boolean;
  newDashboardTitle: string;
  setNewDashboardTitle: (title: string) => void;
  onCancel: () => void;
  onSave: () => void;
}

export default function SaveAsModal({
  show,
  newDashboardTitle,
  setNewDashboardTitle,
  onCancel,
  onSave,
}: SaveAsModalProps) {
  if (!show) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <h2 className="modal-header">Save Dashboard As</h2>
        <input
          type="text"
          placeholder="Enter dashboard title"
          value={newDashboardTitle}
          onChange={(e) => setNewDashboardTitle(e.target.value)}
          className="filter-input"
        />
        <div className="modal-footer">
          <button onClick={onCancel} className="button button-secondary">
            Cancel
          </button>
          <button
            onClick={onSave}
            className="button button-primary"
            disabled={!newDashboardTitle.trim()}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
