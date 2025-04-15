"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function PurchaseOrderDashboard() {
  const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<{ [key: string]: string }>({});
  const [defaultFilters, setDefaultFilters] = useState<any[]>([]);

  // Function to fetch the dashboard URL and default filters
  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch the dashboard URL and default filters
      const response = await fetch("/api/looker/purchase_order", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (response.ok) {
        setLookerDashboardUrl(data.embedUrl);
        setDefaultFilters(data.defaultFilters); // Set default filters
        // Initialize filters state with default filter names
        const initialFilters = data.defaultFilters.reduce((acc: { [key: string]: string }, filter: any) => {
          acc[filter.name] = "";
          return acc;
        }, {});
        setFilters(initialFilters);
      } else {
        setError(data.error || "Failed to fetch dashboard URL");
      }
    } catch (err) {
      setError("An unexpected error occurred while fetching the dashboard.");
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch of the dashboard URL and default filters
  useEffect(() => {
    fetchDashboard();
  }, []);

  // Handle filter selection
  const handleFilterChange = (filterKey: string, value: string) => {
    setFilters((prevFilters) => ({
      ...prevFilters,
      [filterKey]: value,
    }));
  };

  // Function to update the dashboard URL with selected filters
  const updateDashboard = async () => {
    try {
      setLoading(true);
      setError(null);

      // Construct the query string from the filters
      const queryString = new URLSearchParams(filters).toString();

      // Append the query string to the API endpoint
      const apiUrl = `/api/looker/purchase_order${queryString ? `?${queryString}` : ""}`;

      // Fetch the updated dashboard URL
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
      <div className="flex gap-4">
        {/* Filters section (20%) */}
        <div className="w-[300px] bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-y-auto max-h-[calc(100vh-100px)]">
          {/* Summary Section */}
          <div className="mb-4">
            <h2 className="text-lg font-bold mb-2">Summary</h2>
            <p className="text-sm">
              Filters applied:
              {Object.keys(filters).length > 0 ? (
                Object.entries(filters)
                  .filter(([_, value]) => value.trim() !== "") // Only include non-empty filters
                  .map(([filterName, filterValue]) => {
                    const filterTitle =
                      defaultFilters.find((f) => f.name === filterName)?.title || filterName;
                    return `${filterTitle}: ${filterValue}, `;
                  })
                  .join("")
                  .slice(0, -2) // Remove the trailing comma and space
              ) : (
                <span> None</span>
              )}
            </p>
          </div>

          {/* Filters Section */}
          <div>
            <h2 className="text-lg font-semibold mb-4">Filters</h2>
            {/* Dynamically render filters */}
            <div>
              {defaultFilters.map((filter) => (
                <label key={filter.name} className="block mb-2">
                  <span>{filter.title}</span>
                  <input
                    type={filter.type === "field_filter" ? "text" : "date"}
                    placeholder={`Enter ${filter.title}`}
                    onChange={(e) => handleFilterChange(filter.name, e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
                  />
                </label>
              ))}
            </div>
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
        <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-y-auto max-h-[calc(100vh-100px)] flex-grow">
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
