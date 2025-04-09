"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function PurchaseOrderDashboard() {
  const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<{ [key: string]: string }>({
    "Req+ID": "",
    "PO+ID": "",
    "Po+Dt+Date": "",
    "Item+ID%2FDecription": "",
    "Vendor+ID%2FName": "",
    "Business+Unit+GL": "",
    "Shipto+ID": "",
    "Dept+ID%2FDescr": "",
    "Vendor+Catalog": "",
    "Mfg+Catalog": "",
  });

  // Function to update the dashboard URL with selected filters
  const updateDashboard = async () => {
    try {
      setLoading(true);
      setError(null);

      // Construct the query string from the filters
      const queryString = new URLSearchParams(filters).toString();

      // Append the query string to the API endpoint
      const apiUrl = `/api/looker/purchase_order${queryString ? `?${queryString}` : ""}`;

      // Fetch the dashboard URL with the selected filters
      const response = await fetch(apiUrl, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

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

  // Initial fetch of the dashboard URL without filters
  useEffect(() => {
    updateDashboard();
  }, []);

  // Handle filter selection
  const handleFilterChange = (filterKey: string, value: string) => {
    setFilters((prevFilters) => ({
      ...prevFilters,
      [filterKey]: value,
    }));
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-blue-700">Purchase Order Dashboard</h1>
        <Link href="/" className="text-blue-500 hover:underline">
          Back to Home
        </Link>
      </div>

      {/* Split layout */}
      <div className="flex">
        {/* Filters section (20%) */}
        <div className="w-1/5 bg-white shadow-md rounded-lg border border-gray-200 p-4">
          <h2 className="text-lg font-semibold mb-4">Filters</h2>
          {/* List of filters */}
          <div>
            <label className="block mb-2">
              <span>Req ID</span>
              <input
                type="text"
                placeholder="Enter Req ID"
                onChange={(e) => handleFilterChange("Req+ID", e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
              />
            </label>
            <label className="block mb-2 mt-4">
              <span>PO ID</span>
              <input
                type="text"
                placeholder="Enter PO ID"
                onChange={(e) => handleFilterChange("PO+ID", e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
              />
            </label>
            <label className="block mb-2 mt-4">
              <span>Po Dt Date</span>
              <input
                type="date"
                onChange={(e) => handleFilterChange("Po+Dt+Date", e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
              />
            </label>
            {/* Add more filters as needed */}
          </div>

          {/* Update Dashboard button */}
          <button
            onClick={updateDashboard}
            className="mt-4 w-full bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:bg-blue-600"
          >
            Update Dashboard
          </button>
        </div>

        {/* Dashboard section (80%) */}
        <div className="w-4/5 ml-4 bg-white shadow-md rounded-lg border border-gray-200 p-4">
          <h2 className="text-lg font-semibold mb-4">Purchase Orders Dashboard</h2>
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
    </div>
  );
}
