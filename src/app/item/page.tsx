"use client";
import { useState, useEffect } from 'react';

export default function ItemPage() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [response, setResponse] = useState<any>(null);
    const [iframeKey, setIframeKey] = useState(0);
    const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
    const [fieldFilters, setFieldFilters] = useState<Record<string, Array<{ value: string; count: number }>>>({}); // Top 5 values with counts
    const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({}); // Active filter selections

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
    const toggleColumn = async (column: string) => {
        if (selectedColumns.includes(column)) {
            setSelectedColumns(selectedColumns.filter((col) => col !== column));
        } else {
            setSelectedColumns([...selectedColumns, column]);
            // Fetch top 5 unique values for the newly selected column
            const fieldFiltersForColumn = await fetch(`/api/looker/get-top-values?columns=${encodeURIComponent(JSON.stringify([column]))}&qid=Eaul1USSOwzTyCHi1de3dY`);
            const data = await fieldFiltersForColumn.json();
            setFieldFilters(prevFilters => ({ ...prevFilters, ...data }));
        }
    };

    // Toggle filter value selection
    const toggleFilter = (column: string, value: string) => {
        setActiveFilters(prev => {
            const currentValues = prev[column] || [];
            return {
                ...prev,
                [column]: currentValues.includes(value)
                    ? currentValues.filter(v => v !== value)
                    : [...currentValues, value],
            };
        });
    };

    // Fetch data and update the Look
    const fetchData = async () => {
        setLoading(true);
        setError(null);

        try {
            if (selectedColumns.length === 0) {
                throw new Error("At least one column must be selected.");
            }

            // Prepare filters with encoded values
            const preparedFilters = Object.fromEntries(
                Object.entries(activeFilters)
                    .filter(([_, values]) => values.length > 0)
                    .map(([key, values]) => [key, values.join(',')])
            );

            const requestBody = {
                qid: "Eaul1USSOwzTyCHi1de3dY",
                title: "My New Look2",
                fields: selectedColumns,
                filters: preparedFilters,
            };

            const res = await fetch("/api/looker", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            const result = await res.json();
            if (!res.ok) throw new Error(result.error || "Failed to create/update Look");

            setResponse(result);
            setFieldFilters(result.fieldFilters || {});
            setIframeKey(prev => prev + 1);

        } catch (error) {
            setError(error instanceof Error ? error.message : "Unknown error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="grid grid-cols-12 gap-4">
            {/* Controls Panel */}
            <div className="col-span-2 p-4 bg-gray-200">
                <h2 className="text-lg font-bold mb-4">Controls</h2>

                {/* Create/Update Look Button */}
                <button
                    className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-700 w-full"
                    onClick={fetchData}
                    disabled={loading}
                >
                    {loading ? "Updating..." : "Create/Update Look"}
                </button>

                {/* Column Selection */}
                <div className="mt-4">
                    <h3 className="text-lg font-semibold mb-2">Select Columns:</h3>
                    <div className="space-y-2">
                        {defaultColumns.map(column => (
                            <label key={column} className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={selectedColumns.includes(column)}
                                    onChange={() => toggleColumn(column)}
                                />
                                {column.split('.').pop()}
                            </label>
                        ))}
                    </div>
                </div>

                {/* Filters Section */}
                {selectedColumns.length > 0 && (
                    <div className="mt-6">
                        <h3 className="text-lg font-semibold mb-2">Filters:</h3>
                        {selectedColumns.map(column => (
                            <div key={column} className="mb-4">
                                <h4 className="font-medium">{column.split('.').pop()}</h4>
                                <div className="space-y-1 mt-1">
                                    {(fieldFilters[column] || []).map(({ value, count }) => (
                                        <label key={value} className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={activeFilters[column]?.includes(value) || false}
                                                onChange={() => toggleFilter(column, value)}
                                            />
                                            {`${value} (${count})`}
                                        </label>
                                    ))}
                                </div>
                                <button
                                    className="text-sm text-blue-500 hover:underline mt-2"
                                    onClick={() => console.log("Show more")}
                                >
                                    Show more
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Results Panel */}
            <div className="col-span-10 p-4">
                {error && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                        {error}
                    </div>
                )}

                {response && (
                    <div>
                        <div className="mb-4">
                            <p className="text-green-600">{response.message}</p>
                            <p className="text-sm text-gray-600">Look ID: {response.lookId}</p>
                        </div>

                        <iframe
                            key={iframeKey}
                            src={response.embedUrl}
                            width="100%"
                            height="600px"
                            className="border border-gray-300 rounded-lg"
                            title="Looker Table"
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
