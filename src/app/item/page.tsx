"use client";
import { useState } from "react";

type TopValue = {
    value: string;
    count: number;
};
type ColumnStatistics = {
    allValues: TopValue[];
};

export default function ItemPage() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [response, setResponse] = useState<any>(null);
    const [iframeKey, setIframeKey] = useState<number>(0);
    const [lookColumns, setLookColumns] = useState<string[]>([]);
    const [statsColumns, setStatsColumns] = useState<string[]>([]);
    const [searchQueries, setSearchQueries] = useState<Record<string, string>>({});
    const [selectedFilterValues, setSelectedFilterValues] = useState<Record<string, string[]>>({});
    const [crossFilterEnabled, setCrossFilterEnabled] = useState(true);
    const [isLookExpanded, setIsLookExpanded] = useState(false);
    const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);

    // State for dynamically loaded columns
    const [dynamicColumns, setDynamicColumns] = useState<string[]>([]);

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
            const filters: Record<string, string> = {
                "base_explore.descr60": "-NULL",
                "base_explore.fy": ">=2024",
            };
            Object.entries(selectedFilterValues).forEach(([columnName, selectedValues]) => {
                if (selectedValues.length > 0) {
                    filters[columnName] = selectedValues.map(String).join(",");
                }
            });

            const requestBody = {
                qid: "Eaul1USSOwzTyCHi1de3dY",
                title: "My New Look2",
                fields: lookColumns, // This can be empty initially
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

            // Dynamically fetch columns from the backend response
            setDynamicColumns(result.originalFields || []);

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
        <div className="grid grid-cols-12 gap-4 h-screen">
            {/* Left Side: Controls */}
            <div
                className="col-span-3 p-4 bg-gray-200 overflow-y-auto"
                style={{ maxHeight: "calc(100vh - 64px)" }}
            >
                {/* Summary Section */}
                <div className="mb-4">
                    <h2 className="text-lg font-bold mb-2">Summary</h2>
                    <p className="text-sm">
                        Columns selected for Look:{" "}
                        {lookColumns.length > 0 ? lookColumns.join(", ") : "None"}
                    </p>
                    <p className="text-sm">
                        Columns selected for Filters:{" "}
                        {statsColumns.length > 0 ? statsColumns.join(", ") : "None"}
                    </p>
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
