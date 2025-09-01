"use client";
import { useEffect, useRef } from "react";
import "./styling.css";

interface RightPanelProps {
  IS_EMBED: boolean;
  rightPanelLoading: boolean;
  loadingMessage: string | null;
  error: string | null;
  lookerDashboardUrl: string | null;
  dashboardRef: React.RefObject<HTMLDivElement | null>;
}

export default function RightPanel({
  IS_EMBED,
  rightPanelLoading,
  loadingMessage,
  error,
  lookerDashboardUrl,
  dashboardRef,
}: RightPanelProps) {
  return (
    <div className="right-panel">
      {rightPanelLoading && (
        <div className="loading-overlay1">
          <div className="loading-content">
            <p className="loading-message">
              {loadingMessage || "Loading dashboard..."}
            </p>
          </div>
        </div>
      )}
      {error && <p style={{ color: "red" }}>{error}</p>}
      {IS_EMBED ? (
        <div
          id="dashboard"
          ref={dashboardRef}
          className="w-full border border-gray-300 rounded-md"
          style={{ height: "100%", minHeight: "600px" }}
        />
      ) : (
        lookerDashboardUrl && (
          <iframe
            src={lookerDashboardUrl}
            title="Looker Dashboard"
            className="dashboard-iframe"
            frameBorder="0"
            allowFullScreen
          />
        )
      )}
    </div>
  );
}
