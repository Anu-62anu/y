"use client";

import { useState } from "react";

export default function ItemPage() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [response, setResponse] = useState<any>(null);

    // State for dynamic controls
    const [rowLimit, setRowLimit] = useState<number>(50); // Default row limit
    const [selectedColumns, setSelectedColumns] = useState<string[]>([]); // Selected columns

    // Default columns
    const defaultColumns = [
        'base_explore.item_id',
        'base_explore.descr60',
        'base_explore.vendor_catalog',
        'base_explore.vendor_name',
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
                qid: "Eaul1USSOwzTyCHi1de3dY", 
                title: `My New Look1 - ${new Date().toISOString()}`,
                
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
                throw new Error(result.error || "Failed to create Look");
            }

            setResponse(result);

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
                    {loading ? "Creating..." : "Create Look"}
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
                        <p>Look created successfully!</p>
                        <p>ID: {response.lookId}</p>

                        {/* Embed the Look in an iframe */}
                        <iframe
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
