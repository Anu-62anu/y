"use client";
import Link from "next/link";
import "./styling.css";

interface HeaderProps {
  IS_EMBED: boolean;
  editMode: boolean;
  toggleEditMode: () => void;
  dashboardOptions: { id: string; title: string }[];
  currentDashboardId: string | null;
  selectedDashboardId: string | null;
  setSelectedDashboardId: (id: string) => void;
  setShowSaveAsModal: (show: boolean) => void;
  onSave: () => void;
}

export default function Header({
  IS_EMBED,
  editMode,
  toggleEditMode,
  dashboardOptions,
  currentDashboardId,
  selectedDashboardId,
  setSelectedDashboardId,
  setShowSaveAsModal,
  onSave,
}: HeaderProps) {
  return (
    <div className="header-container">
      <div className="header-left">
        <h1 className="header-title">Northwell Syntrelis</h1>
        <span className={`mode-badge ${IS_EMBED ? "embed" : "non-embed"}`}>
          {IS_EMBED ? "EMBED MODE" : "NON-EMBED MODE"}
        </span>
      </div>

      <div className="header-actions">
        {editMode && (
          <>
            <button
              onClick={onSave}
              className="button button-primary button-compact"
            >
              Save
            </button>
            <button
              onClick={() => setShowSaveAsModal(true)}
              className="button button-primary button-compact"
            >
              Save As
            </button>
          </>
        )}
        <button
          onClick={toggleEditMode}
          className={`button button-compact ${
            editMode ? "button-success" : "button-secondary"
          }`}
        >
          {editMode ? "View Mode" : "Edit Mode"}
        </button>
        <select
          id="dashboard-select"
          className="filter-input filter-input-compact"
          onChange={(e) => setSelectedDashboardId(e.target.value)}
          value={selectedDashboardId || currentDashboardId || ""}
        >
          <option value="">Choose a dashboard...</option>
          {dashboardOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.title}
            </option>
          ))}
        </select>
        <Link href="/" className="text-blue-500 hover-underline text-sm">
          Back to Home
        </Link>
      </div>
    </div>
  );
}
