"use client";
import { useState, useEffect } from "react";

// Define types for type safety
type TopValue = {
    value: string; // All values are normalized to strings
    count: number;
};
type ColumnStatistics = {
    allValues: TopValue[]; // Contains all unique values for a column
};

export default function VoucherPage() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [response, setResponse] = useState<any>(null);
    const [iframeKey, setIframeKey] = useState<number>(0);
    const [lookColumns, setLookColumns] = useState<string[]>([]);
    const [statsColumns, setStatsColumns] = useState<string[]>([]);
    const [selectedFilterValues, setSelectedFilterValues] = useState<Record<string, string[]>>({});
    const [searchQueries, setSearchQueries] = useState<Record<string, string>>({});
    const [selectedMeasure, setSelectedMeasure] = useState<string>('base_explore.count'); // Default measure
    const [crossFilterEnabled, setCrossFilterEnabled] = useState(true); // default ON
    const [isLookExpanded, setIsLookExpanded] = useState(false);
    const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);

    // State for dynamically loaded columns
    const [dynamicColumns, setDynamicColumns] = useState<string[]>([]);

    // Fetch dynamic columns when the component mounts
    useEffect(() => {
        const fetchDynamicColumns = async () => {
            try {
                const res = await fetch("/api/looker/vouchers", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ qid: "9mf3zc2rsJ52wDazEfGnDB", title: "Dummy Title",measure: "base_explore.count", }), // Use dummy data to fetch original fields
                });
                const result = await res.json();
                if (res.ok) {
                    setDynamicColumns(result.originalFields || []); // Populate dynamicColumns with original fields
                } else {
                    throw new Error(result.error || "Failed to fetch dynamic columns");
                }
            } catch (error) {
                console.error("Error fetching dynamic columns:", error);
                setError(error instanceof Error ? error.message : "Unknown error");
            }
        };

        fetchDynamicColumns();
    }, []);

    const toggleLookColumn = (column: string) => {
        if (lookColumns.includes(column)) {
            setLookColumns(lookColumns.filter((col) => col !== column));
        } else {
            setLookColumns([...lookColumns, column]);
        }
    };

    const toggleStatsColumn = (column: string) => {
        if (statsColumns.includes(column)) {
            setStatsColumns(statsColumns.filter((col) => col !== column));
        } else {
            setStatsColumns([...statsColumns, column]);
        }
    };

    const toggleFilterValue = (columnName: string, value: string) => {
        const currentValues = selectedFilterValues[columnName] || [];
        if (currentValues.includes(value)) {
            setSelectedFilterValues({
                ...selectedFilterValues,
                [columnName]: currentValues.filter((v) => v !== value),
            });
        } else {
            setSelectedFilterValues({
                ...selectedFilterValues,
                [columnName]: [...currentValues, value],
            });
        }
    };

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const filters: Record<string, string> = {};
            Object.entries(selectedFilterValues).forEach(([columnName, selectedValues]) => {
                if (selectedValues.length > 0) {
                    filters[columnName] = selectedValues.map(String).join(",");
                }
            });

            const requestBody = {
                qid: "qTkBug54wtv5Wqpfa5ihHu",
                title: "My New Look2",
                fields: lookColumns,
                statsFields: statsColumns,
                filters: filters,
                measure: selectedMeasure, // Send the selected measure to the backend
                crossFilterEnabled: crossFilterEnabled,
            };

            console.log("API Request Payload:", requestBody);
            const res = await fetch("/api/looker/vouchers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            console.log("API Response Status:", res.status);
            const result = await res.json();
            if (!res.ok) {
                throw new Error(result.error || "Failed to create/update Look");
            }

            setResponse(result);
            setIframeKey((prevKey) => prevKey + 1);
        } catch (error) {
            console.error("Error Details:", error);
            setError(error instanceof Error ? error.message : "Unknown error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="grid grid-cols-12 gap-4 h-screen" style={{ width: '100%', minWidth: '100%' }}>
            {/* Left Side: Controls */}
            <div
                className="col-span-3 p-4 bg-gray-200 overflow-y-auto"
                style={{ maxHeight: "calc(100vh - 64px)" }}
            >
                {/* Summary Section */}
                <div className="mb-4">
                    <h2 className="text-lg font-bold mb-2">Summary</h2>
                    <p className="text-sm">
                        Filter values selected:
                        {Object.keys(selectedFilterValues).length > 0 ? (
                            Object.entries(selectedFilterValues).map(([column, values]) => (
                                <span key={column}>
                                    {" "}
                                    {values.length > 0 && `${values.join(", ")} for ${column}`}
                                </span>
                            ))
                        ) : (
                            <span> None</span>
                        )}
                    </p>
                </div>

                {/* Controls */}
                <h2 className="text-lg font-bold mb-4">Controls</h2>
                {error && <p style={{ color: "red" }}>{error}</p>}
                <button
                    className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-700 mb-4"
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

                {/* Measure Selection Radio Buttons */}
                <h3 className="text-lg font-semibold mb-2 mt-4">Select Measure:</h3>
                {[
                    'base_explore.count',
                    'base_explore.total_amount',
                    'base_explore.total_quantity',
                    'base_explore.total_voucher_line_amount_exclude_freight'
                ].map((measure) => (
                    <label key={measure} className="flex items-center gap-2">
                        <input
                            type="radio"
                            name="measure"
                            value={measure}
                            checked={selectedMeasure === measure}
                            onChange={() => setSelectedMeasure(measure)}
                        />
                        {measure}
                    </label>
                ))}

                {/* Column Selection for Look */}
                <div className="mb-4">
                    <button
                        className="bg-gray-400 text-white px-4 py-2 rounded-md hover:bg-gray-600 w-full"
                        onClick={() => setIsLookExpanded(!isLookExpanded)}
                    >
                        {isLookExpanded ? "Collapse Look Columns" : "Expand Look Columns"}
                    </button>
                    {isLookExpanded && (
                        <div>
                            <h3 className="text-lg font-semibold mt-2">Select Columns for Look:</h3>
                            {dynamicColumns.map((column) => (
                                <label key={column} className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={lookColumns.includes(column)}
                                        onChange={() => toggleLookColumn(column)}
                                    />
                                    {column}
                                </label>
                            ))}
                        </div>
                    )}
                </div>

                {/* Column Selection for Filters */}
                <div className="mb-4">
                    <button
                        className="bg-gray-400 text-white px-4 py-2 rounded-md hover:bg-gray-600 w-full"
                        onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
                    >
                        {isFiltersExpanded ? "Collapse Filter Columns" : "Expand Filter Columns"}
                    </button>
                    {isFiltersExpanded && (
                        <div>
                            <h3 className="text-lg font-semibold mt-2">Select Columns for Filters:</h3>
                            {dynamicColumns.map((column) => (
                                <label key={column} className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={statsColumns.includes(column)}
                                        onChange={() => toggleStatsColumn(column)}
                                    />
                                    {column}
                                </label>
                            ))}
                        </div>
                    )}
                </div>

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
                                            )
                                            .map(({ value, count }, index) => (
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
                            style={{ maxHeight: "calc(100vh - 160px)" }}
                        >
                            <iframe
                                key={iframeKey}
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
