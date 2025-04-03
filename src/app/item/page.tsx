"use client";

import { useState } from "react";

export default function ItemPage() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [response, setResponse] = useState<any>(null);

    // Add a unique key to force iframe reload
    const [iframeKey, setIframeKey] = useState<number>(0);

    // State for dynamic controls
    const [rowLimit, setRowLimit] = useState<number>(50); // Default row limit
    const [selectedColumns, setSelectedColumns] = useState<string[]>([]); // Selected columns

    // Default columns
    const defaultColumns = [
        'base_explore.item_id',
        'base_explore.descr60',
        'base_explore.vendor_catalog',
        'base_explore.vendor_name',
        'base_explore.dept_descr',
        'base_explore.deptid',
        'base_explore.account',
        'base_explore.account_descr',
        'base_explore.business_unit_gl',
        'base_explore.category_cd',
        'base_explore.fy',
        'base_explore.period',
        'base_explore.lowest_uom',
        'base_explore.qty_in_eaches',
        'base_explore.transaction_qty',
        'base_explore.transaction_uom',
        'base_explore.spend',
        'base_explore.transaction_type',
    ];

    // Toggle column selection
    const toggleColumn = (column: string) => {
        if (selectedColumns.includes(column)) {
            setSelectedColumns(selectedColumns.filter((col) => col !== column));
        } else {
            setSelectedColumns([...selectedColumns, column]);
        }
    };

    const fetchData = async () => {
        setLoading(true);
        setError(null);

        try {
            // Ensure at least one field is selected
            if (selectedColumns.length === 0) {
                throw new Error("At least one column must be selected.");
            }

            const requestBody = {
                qid: "Eaul1USSOwzTyCHi1de3dY", // Replace with a valid QID
                title: "My New Look2", // Fixed title
                fields: selectedColumns, // Dynamic columns
                filters: {
                    "base_explore.descr60": "-NULL",
                    "base_explore.fy": ">=2024",
                },
                limit: rowLimit, // Dynamic row limit
            };

            console.log("API Request Payload:", requestBody); // Log the request payload

            const res = await fetch("/api/looker", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            console.log("API Response Status:", res.status); // Log the status code
            const result = await res.json(); // Parse the response as JSON
            console.log("Raw API Response:", result); // Log the raw response

            if (!res.ok) {
                throw new Error(result.error || "Failed to create/update Look");
            }

            // Update the response state
            setResponse(result);

            // Force iframe reload by updating the key
            setIframeKey((prevKey) => prevKey + 1);

        } catch (error) {
            console.error("Error Details:", error);
            setError(error instanceof Error ? error.message : "Unknown error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="grid grid-cols-12 gap-4">
            {/* Left Side: Controls */}
            <div className="col-span-2 p-4 bg-gray-200">
                <h2 className="text-lg font-bold mb-4">Controls</h2>

                {/* Create Look Button */}
                <button
                    className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                    onClick={fetchData}
                    disabled={loading}
                >
                    {loading ? "Updating..." : "Create/Update Look"}
                </button>

                {/* Row Limit */}
                <label className="block mb-2 mt-4">Row Limit:</label>
                <input
                    type="number"
                    value={rowLimit}
                    onChange={(e) => setRowLimit(Number(e.target.value))}
                    className="w-full p-2 border rounded-lg mb-4"
                    min={1}
                />

                {/* Column Selection */}
                <h3 className="text-lg font-semibold mb-2">Select Columns:</h3>
                {defaultColumns.map((column) => (
                    <label key={column} className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={selectedColumns.includes(column)}
                            onChange={() => toggleColumn(column)}
                        />
                        {column}
                    </label>
                ))}
            </div>

            {/* Right Side: Embedded Look */}
            <div className="col-span-10 p-4">
                {error && <p style={{ color: "red" }}>{error}</p>}
                {response && (
                    <div>
                        <p>{response.message}</p>
                        <p>ID: {response.lookId}</p>

                        {/* Embed the Look in an iframe */}
                        <iframe
                            key={iframeKey} // Force reload using a unique key
                            src={response.embedUrl}
                            width="100%"
                            height="600px"
                            title="Looker Table"
                            className="border border-gray-300 w-full"
                        ></iframe>
                    </div>
                )}
            </div>
        </div>
    );
}
