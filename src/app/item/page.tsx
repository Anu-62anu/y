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
    const [lookColumns, setLookColumns] = useState<string[]>([]); // Columns for the Look
    const [statsColumns, setStatsColumns] = useState<string[]>([]); // Columns for filter
    const [crossFilterEnabled, setCrossFilterEnabled] = useState(true); // default ON
    const [searchQueries, setSearchQueries] = useState<Record<string, string>>({});
    // Selected filter values for filters columns
    const [selectedFilterValues, setSelectedFilterValues] = useState<Record<string, string[]>>({});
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

    // Toggle column selection for Look
    const toggleLookColumn = (column: string) => {
        if (lookColumns.includes(column)) {
            setLookColumns(lookColumns.filter((col) => col !== column));
        } else {
            setLookColumns([...lookColumns, column]);
        }
    };

    // Toggle column selection for filters
    const toggleStatsColumn = (column: string) => {
        if (statsColumns.includes(column)) {
            setStatsColumns(statsColumns.filter((col) => col !== column));
        } else {
            setStatsColumns([...statsColumns, column]);
        }
    };

    // Toggle value selection for Filters Columns
    const toggleFilterValue = (columnName: string, value: string) => {
        // Ensure selectedFilterValues[columnName] is initialized as an array
        const currentValues = selectedFilterValues[columnName] || [];
        if (currentValues.includes(value)) {
            setSelectedFilterValues({
                ...selectedFilterValues,
                [columnName]: currentValues.filter(v => v !== value), // Remove the value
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
            const filters: Record<string, string> = {
                "base_explore.descr60": "-NULL",
                "base_explore.fy": ">=2024",
            };
            // Add selected filter values to the filters
            Object.entries(selectedFilterValues).forEach(([columnName, selectedValues]) => {
                if (selectedValues.length > 0) {
                    // Normalize values to strings for consistency
                    filters[columnName] = selectedValues.map(String).join(",");
                }
            });
            const requestBody = {
                qid: "Eaul1USSOwzTyCHi1de3dY", 
                title: "My New Look2",
                fields: lookColumns,
                statsFields: statsColumns,
                filters: filters,
                crossFilterEnabled: crossFilterEnabled,
            };
            const res = await fetch("/api/looker", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });
            const result = await res.json();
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
        <div className="grid grid-cols-12 gap-4 h-screen">
            {/* Left Side: Controls */}
            <div
                className="col-span-3 p-4 bg-gray-200 overflow-y-auto"
                style={{ maxHeight: "calc(100vh - 64px)" }} // Adjust for header height
            >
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
                <div className="flex items-center gap-2 mb-4">
                    <input
                        type="checkbox"
                        checked={crossFilterEnabled}
                        onChange={() => setCrossFilterEnabled(!crossFilterEnabled)}
                    />
                    <label className="font-semibold">Cross Filter Enable</label>
                </div>
                {/* Column Selection for Look */}
                <h3 className="text-lg font-semibold mb-2">Select Columns for Look:</h3>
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
                {/* Column Selection for Filters */}
                <h3 className="text-lg font-semibold mb-2 mt-4">Select Columns for Filtes:</h3>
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
                {/* Display All Values for Filters Columns */}
                {response?.columnStatistics && Object.keys(response.columnStatistics).length > 0 && (
                    <div>
                        <h3 className="text-lg font-semibold mt-4">All Values (Scroll to Select):</h3>
                        {Object.entries(response.columnStatistics).map(([column, data]) => (
                            <div key={column} className="mb-4">
                                <p><strong>{column}:</strong></p>
                                <div
                                    style={{
                                        height: "120px", 
                                        overflowY: "auto",
                                        border: "1px solid #ccc",
                                        padding: "8px",
                                        borderRadius: "4px",
                                    }}
                                >
                                    <input
                                        type="text"
                                        placeholder="Search..."
                                        value={searchQueries[column] || ""}
                                        onChange={(e) => {
                                            const newQueries = { ...searchQueries };
                                            newQueries[column] = e.target.value;
                                            setSearchQueries(newQueries);
                                        }}
                                        className="w-full p-2 mb-2 border border-gray-300 rounded"
                                    />
                                    <ul className="space-y-1">
                                        {(data as ColumnStatistics).allValues
                                            ?.filter(({ value }) =>
                                                !searchQueries[column] ||
                                                value.toLowerCase().includes(
                                                    (searchQueries[column] || "").toLowerCase()
                                                )
                                            ).map(({ value, count }, index) => (
                                                <li
                                                    key={index}
                                                    className="text-sm"
                                                    style={{ lineHeight: '24px' }} 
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
            <div className="col-span-9 p-4">
                {response && (
                    <div>
                        <p>{response.message}</p>
                        <p>ID: {response.lookId}</p>
                        {/* Embed the Look in an iframe with horizontal scrolling */}
                        <div
                            className="overflow-x-auto"
                            style={{ maxHeight: "calc(100vh - 160px)" }} // Adjust for header and other elements
                        >
                            <iframe
                                key={iframeKey} // Force reload using a unique key
                                src={response.embedUrl}
                                width="100%"
                                height="600px"
                                title="Looker Table"
                                className="border border-gray-300 w-full"
                            ></iframe>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
