"use client";

import { useState, useEffect } from "react";

interface DataRow {
    [key: string]: any;
    "base_explore.voucher_id": string;
    "base_explore.descr": string;
    "base_explore.count": number;
    "base_explore.total_amount"?: number;
    "base_explore.total_quantity"?: number;
    "base_explore.total_voucher_line_amount_exclude_freight"?: number;
}

export default function VoucherPage() {
    const [data, setData] = useState<DataRow[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selectedColumns, setSelectedColumns] = useState<string[]>(["base_explore.voucher_id", "base_explore.descr"]);
    const [rowLimit, setRowLimit] = useState<number>(10);
    const [selectedVoucherIds, setSelectedVoucherIds] = useState<string[]>([]);
    const [voucherPage, setVoucherPage] = useState(0);
    const [searchVoucherId, setSearchVoucherId] = useState("");
    const [sortBy, setSortBy] = useState("base_explore.count"); // Default measure

    // Available measures
    const measureOptions = [
        { label: "Count", value: "base_explore.count" },
        { label: "Total Amount", value: "base_explore.total_amount" },
        { label: "Total Quantity", value: "base_explore.total_quantity" },
        { label: "Total Voucher Amount Excl. Freight", value: "base_explore.total_voucher_line_amount_exclude_freight" },
    ];

    const fetchData = async () => {
        setLoading(true);
        setError(null);

        try {
            const response = await fetch('/api/looker/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ qid: "9mf3zc2rsJ52wDazEfGnDB" })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || "Unknown error");
            }

            const result = await response.json();
            console.log("API Response Data:", result);
            setData(result.data);
        } catch (error) {
            console.error("Error fetching data:", error);
            setError("Failed to fetch data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [rowLimit, selectedColumns, sortBy]); // Removed selectedVoucherIds to avoid re-fetching on filter change

    const toggleColumn = (column: string) => {
        setSelectedColumns(prev =>
            prev.includes(column) ? prev.filter(c => c !== column) : [...prev, column]
        );
    };

    const toggleFilter = (value: string) => {
        setSelectedVoucherIds(prev =>
            prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]
        );
    };

    const getTopVoucherIds = () => {
        if (!data) return [];
    
        // Use a Set to keep track of unique voucher IDs
        const seen = new Set();
        return data
            .filter(({ "base_explore.voucher_id": value }) => String(value).includes(searchVoucherId))
            .sort((a, b) => (b[sortBy] || 0) - (a[sortBy] || 0)) // Sort by selected measure
            .filter(({ "base_explore.voucher_id": value }) => {
                if (seen.has(value)) return false; // Skip duplicate
                seen.add(value);
                return true;
            })
            .slice(voucherPage * 5, (voucherPage + 1) * 5);
    };
    

    // **Filter Data for Table**
    const filteredTableData = () => {
        if (!data) return [];
        return data
            .filter(row =>
                selectedVoucherIds.length === 0 || selectedVoucherIds.includes(row["base_explore.voucher_id"])
            )
            .slice(0, rowLimit);
    };

    return (
        <div className="flex p-6 max-w-7xl mx-auto">
            {/* Sidebar Filters */}
            <div className="w-1/4 p-4 bg-gray-100 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Filters</h2>

                {/* Column Selection */}
                <h3 className="text-lg font-semibold mb-2">Select Columns:</h3>
                {data && Object.keys(data[0] || {}).map((column) => (
                    <label key={column} className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={selectedColumns.includes(column)}
                            onChange={() => toggleColumn(column)}
                        />
                        {column}
                    </label>
                ))}

                {/* Row Limit Input */}
                <h3 className="text-lg font-semibold mt-4 mb-2">Row Limit:</h3>
                <input
                    type="number"
                    value={rowLimit}
                    onChange={(e) => setRowLimit(Math.max(1, Number(e.target.value)))}
                    className="w-full p-2 border rounded-lg mb-4"
                    min={1}
                />

                {/* Filter by Voucher ID */}
                <h3 className="text-lg font-semibold mt-4 mb-2">Filter by Voucher ID:</h3>
                <input
                    type="text"
                    placeholder="Search ID..."
                    value={searchVoucherId}
                    onChange={(e) => setSearchVoucherId(e.target.value)}
                    className="w-full p-2 border rounded-lg mb-2"
                />

                {/* Sort By Dropdown */}
                <h3 className="text-lg font-semibold mt-4 mb-2">Sort By:</h3>
                <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-32 p-2 border rounded-lg mb-2"
                >
                    {measureOptions.map((measure) => (
                        <option key={measure.value} value={measure.value}>
                            {measure.label}
                        </option>
                    ))}
                </select>

                {/* Filter List (Top 5 by Selected Measure) */}
                {getTopVoucherIds().map(({ "base_explore.voucher_id": value, [sortBy]: measureValue }, index) => (
                    <label key={`${value}-${index}`} className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={selectedVoucherIds.includes(value)}
                            onChange={() => toggleFilter(value)}
                        />
                        {value} ({measureValue})
                    </label>
                ))}

                {/* Next & Previous Buttons for Voucher ID */}
                <div className="flex gap-2 mt-2">
                    <button
                        onClick={() => setVoucherPage(prev => Math.max(0, prev - 1))}
                        disabled={voucherPage === 0}
                        className="p-2 bg-gray-300 rounded"
                    >
                        Prev
                    </button>
                    <button
                        onClick={() => setVoucherPage(prev => prev + 1)}
                        disabled={getTopVoucherIds().length < 5}
                        className="p-2 bg-gray-300 rounded"
                    >
                        Next
                    </button>
                </div>
            </div>

            {/* Data Table */}
            <div className="w-3/4 p-4">
                <h2 className="text-xl font-bold mb-4">Results</h2>
                {loading && <p>Loading...</p>}
                {error && <p className="text-red-500">{error}</p>}
                {filteredTableData().length > 0 ? (
                    <table className="w-full border-collapse border border-gray-300">
                        <thead>
                            <tr className="bg-gray-200">
                                {selectedColumns.map((column) => (
                                    <th key={column} className="border border-gray-300 p-2">{column}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filteredTableData().map((row, rowIndex) => (
                                <tr key={rowIndex} className="border border-gray-300">
                                    {selectedColumns.map((column) => (
                                        <td key={`${column}-${rowIndex}`} className="border border-gray-300 p-2">
                                            {row[column]}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <p>No data available</p>
                )}
            </div>
        </div>
    );
}
