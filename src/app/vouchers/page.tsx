"use client";
import { useState } from "react";

// Define types for type safety
type TopValue = {
    value: string; // All values are normalized to strings
    count: number;
};

type ColumnStatistics = {
    allValues: TopValue[]; // Contains all unique values for a column
};

export default function ItemPage() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [response, setResponse] = useState<any>(null);

    // Add a unique key to force iframe reload
    const [iframeKey, setIframeKey] = useState<number>(0);

    // State for dynamic controls
    const [lookColumns, setLookColumns] = useState<string[]>([]); // Columns for the Look/Table
    const [statsColumns, setStatsColumns] = useState<string[]>([]); // Columns for Statistics (optional)

    // Selected filter values for statistics columns
    const [selectedFilterValues, setSelectedFilterValues] = useState<Record<string, string[]>>({});

    // Search query for filtering top values
    const [searchQuery, setSearchQuery] = useState<string>("");

    // Default columns
    const defaultColumns = [
        'base_explore.account',
        'base_explore.business_unit_gl',
        'base_explore.dept_descr',
        'base_explore.deptid',
        'base_explore.descr',
        'base_explore.distrib_line_num',
        'base_explore.entered_dt_date',
        'base_explore.invoice_dt_date',
        'base_explore.invoice_id',
        'base_explore.is_matchx',
        'base_explore.item_id',
        'base_explore.journal_date',
        'base_explore.non_po_cntrct',
        'base_explore.po_id',
        'base_explore.product',
        'base_explore.project_id',
        'base_explore.pymnt_dt_date',
        'base_explore.voucher_extended_amt',
        'base_explore.voucher_id',
        'base_explore.voucher_line_num',
        'base_explore.voucher_price',
        'vendor_info.vendor_id',
        'vendor_info.vendor_name',
        'base_explore.count',
        'base_explore.total_amount',
        'base_explore.total_quantity',
        'base_explore.total_voucher_line_amount_exclude_freight'
    ];

    // Toggle column selection for Look/Table
    const toggleLookColumn = (column: string) => {
        if (lookColumns.includes(column)) {
            setLookColumns(lookColumns.filter((col) => col !== column));
        } else {
            setLookColumns([...lookColumns, column]);
        }
    };

    // Toggle column selection for Statistics
    const toggleStatsColumn = (column: string) => {
        if (statsColumns.includes(column)) {
            setStatsColumns(statsColumns.filter((col) => col !== column));
        } else {
            setStatsColumns([...statsColumns, column]);
        }
    };

    // Toggle value selection for statistics
    const toggleFilterValue = (columnName: string, value: string) => {
        const currentValues = selectedFilterValues[columnName] || [];
        if (currentValues.includes(value)) {
            setSelectedFilterValues({
                ...selectedFilterValues,
                [columnName]: currentValues.filter((v) => v !== value), // Remove the value
            });
        } else {
            setSelectedFilterValues({
                ...selectedFilterValues,
                [columnName]: [...currentValues, value], // Add the value
            });
        }
    };

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            // Validate column selections
            if (lookColumns.length === 0) {
                throw new Error("At least one column must be selected for the Look/Table.");
            }

            // Prepare filters based on selected filter values
            const filters: Record<string, string> = {};

            Object.entries(selectedFilterValues).forEach(([columnName, selectedValues]) => {
                if (selectedValues.length > 0) {
                    // Normalize values to strings for consistency
                    filters[columnName] = selectedValues.map(String).join(",");
                }
            });

            const requestBody = {
                qid: "9mf3zc2rsJ52wDazEfGnDB", 
                title: "My New Look2", 
                fields: lookColumns, 
                statsFields: statsColumns, 
                filters: filters,
            };

            console.log("API Request Payload:", requestBody); // Log the request payload

            const res = await fetch("/api/looker/vouchers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            console.log("API Response Status:", res.status); // Log the status code
            const result = await res.json(); // Parse the response as JSON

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

                {/* Error Message */}
                {error && <p style={{ color: "red" }}>{error}</p>}

                {/* Create Look Button */}
                <button
                    className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                    onClick={fetchData}
                    disabled={loading}
                >
                    {loading ? "Updating..." : "Create/Update Look"}
                </button>

                {/* Column Selection for Look/Table */}
                <h3 className="text-lg font-semibold mb-2">Select Columns for Look/Table:</h3>
                {defaultColumns.map((column) => (
                    <label key={column} className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={lookColumns.includes(column)}
                            onChange={() => toggleLookColumn(column)}
                        />
                        {column}
                    </label>
                ))}

                {/* Column Selection for Statistics */}
                <h3 className="text-lg font-semibold mb-2 mt-4">Select Columns for Statistics (Optional):</h3>
                {defaultColumns.map((column) => (
                    <label key={column} className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={statsColumns.includes(column)}
                            onChange={() => toggleStatsColumn(column)}
                        />
                        {column}
                    </label>
                ))}

                {/* Display All Values for Statistics Columns */}
                {response?.columnStatistics && Object.keys(response.columnStatistics).length > 0 && (
                    <div>
                        <h3 className="text-lg font-semibold mt-4">All Values (Scroll to Select):</h3>
                        {Object.entries(response.columnStatistics).map(([column, data]) => (
                            <div key={column} className="mb-4">
                                <p><strong>{column}:</strong></p>
                                <div
                                    style={{
                                        height: "120px", // Fixed height for exactly 5 items (24px per item)
                                        overflowY: "auto",
                                        border: "1px solid #ccc",
                                        padding: "8px",
                                        borderRadius: "4px",
                                    }}
                                >
                                    {/* Search Input */}
                                    <input
                                        type="text"
                                        placeholder="Search..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full p-2 mb-2 border border-gray-300 rounded"
                                    />

                                    <ul className="space-y-1">
                                        {(data as ColumnStatistics).allValues
                                            ?.filter(({ value }) =>
                                                value.toLowerCase().includes(searchQuery.toLowerCase())
                                            )
                                            .map(({ value, count }, index) => (
                                                <li
                                                    key={index}
                                                    className="text-sm"
                                                    style={{ lineHeight: '24px' }} // Consistent item height
                                                >
                                                    <label className="flex items-center gap-2">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedFilterValues[column]?.includes(value) || false}
                                                            onChange={() => toggleFilterValue(column, value)}
                                                        />
                                                        <span className="truncate">{value}</span>
                                                        <span>({count})</span>
                                                    </label>
                                                </li>
                                            ))}
                                    </ul>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Right Side: Embedded Look */}
            <div className="col-span-10 p-4">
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
