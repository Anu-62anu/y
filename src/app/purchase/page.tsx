"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function PurchaseOrderDashboard() {
  const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboardUrl = async () => {
      try {
        const response = await fetch("/api/looker/purchase_order");
        const data = await response.json();

        if (response.ok) {
          setLookerDashboardUrl(data.embedUrl);
        } else {
          setError(data.error || "Failed to fetch dashboard URL");
        }
      } catch (err) {
        setError("An unexpected error occurred while fetching the dashboard.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardUrl();
  }, []);

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-blue-700">Purchase Order Dashboard</h1>
        <Link href="/" className="text-blue-500 hover:underline">
          Back to Home
        </Link>
      </div>

      {/* Embedded Looker Dashboard */}
      <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200">
        <h2 className="text-lg font-semibold">Purchase Orders Dashboard</h2>
        <p>Embedded dashboard from Looker.</p>

        {/* Loading State */}
        {loading && <p>Loading dashboard...</p>}

        {/* Error State */}
        {error && <p style={{ color: "red" }}>{error}</p>}

        {/* Embed the Looker dashboard using an iframe */}
        {lookerDashboardUrl && (
          <div className="mt-4">
            <iframe
              src={lookerDashboardUrl}
              title="Looker Dashboard"
              width="100%"
              height="800px" // Adjust height as needed
              frameBorder="0"
              allowFullScreen
            />
          </div>
        )}
      </div>
    </div>
  );
}
