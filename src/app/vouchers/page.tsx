"use client";

import { useState, useEffect } from "react";

interface DataRow {
    [key: string]: any;
    "base_explore.voucher_id": string;
    "base_explore.descr": string;
}

export default function VoucherPage() {
    const [data, setData] = useState<DataRow[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
    const [rowLimit, setRowLimit] = useState<number>(10);
    const [selectedVoucherIds, setSelectedVoucherIds] = useState<string[]>([]);
    const [selectedDescr, setSelectedDescr] = useState<string[]>([]);
    const [showMoreVoucherIds, setShowMoreVoucherIds] = useState(false);
    const [showMoreDescr, setShowMoreDescr] = useState(false);
    const [searchVoucherId, setSearchVoucherId] = useState("");
    const [searchDescr, setSearchDescr] = useState("");

    const fetchData = async () => {
        setLoading(true);
        setError(null);

        try {
            // const qid_item = "Eaul1USSOwzTyCHi1de3dY"
            const qid_voucher = "9mf3zc2rsJ52wDazEfGnDB"
            const response = await fetch('/api/looker/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ qid: qid_voucher })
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
    }, [rowLimit, selectedColumns, selectedVoucherIds, selectedDescr]);

    const toggleColumn = (column: string) => {
        setSelectedColumns(prev =>
            prev.includes(column) ? prev.filter(c => c !== column) : [...prev, column]
        );
    };

    const toggleFilter = (value: string, filterSetter: React.Dispatch<React.SetStateAction<string[]>>, selectedValues: string[]) => {
        filterSetter(prev =>
            prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]
        );
    };

    const getUniqueCounts = (key: keyof DataRow) => {
        if (!data) return [];
        const countMap = new Map<string, number>();

        data.forEach((item) => {
            const value = item[key];
            if (value) {
                countMap.set(value, (countMap.get(value) || 0) + 1);
            }
        });

        return Array.from(countMap.entries())
            .map(([value, count]) => ({ value, count }))
            .sort((a, b) => b.count - a.count); // Sort by frequency
    };

    return (
        <div className="flex p-6 max-w-7xl mx-auto">
            {/* Sidebar Filters */}
            <div className="w-1/4 p-4 bg-gray-100 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Filters</h2>
                
                {/* Row Limit */}
                <label className="block mb-2">Row Limit:</label>
                <input
                    type="number"
                    value={rowLimit}
                    onChange={(e) => setRowLimit(Number(e.target.value))}
                    className="w-full p-2 border rounded-lg mb-4"
                    min={1}
                />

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

                {/* Filter by Item ID */}
                <h3 className="text-lg font-semibold mt-4 mb-2">Filter by Voucher ID:</h3>
                <input
                    type="text"
                    placeholder="Search ID..."
                    value={searchVoucherId}
                    onChange={(e) => setSearchVoucherId(e.target.value)}
                    className="w-full p-2 border rounded-lg mb-2"
                />
                {getUniqueCounts("base_explore.voucher_id")
                    .filter(({ value }) => String(value).includes(searchVoucherId))
                    .slice(0, showMoreVoucherIds ? undefined : 5) // Toggle based on state
                    .map(({ value, count }) => (
                        <label key={value} className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={selectedVoucherIds.includes(value)}
                                onChange={() => toggleFilter(value, setSelectedVoucherIds, selectedVoucherIds)}
                            />
                            {value} ({count})
                        </label>
                    ))}

                {/* Show More / Show Less Button */}
                {getUniqueCounts("base_explore.voucher_id").length > 5 && (
                    <button
                        onClick={() => setShowMoreVoucherIds(!showMoreVoucherIds)}
                        className="text-blue-500 underline mt-2"
                    >
                        {showMoreVoucherIds ? "Show Less" : "Show More"}
                    </button>
                )}



                {/* Filter by Desc60 */}
                <h3 className="text-lg font-semibold mt-4 mb-2">Filter by Descr:</h3>
                <input
                    type="text"
                    placeholder="Search Desc60..."
                    value={searchDescr}
                    onChange={(e) => setSearchDescr(e.target.value)}
                    className="w-full p-2 border rounded-lg mb-2"
                />
                {getUniqueCounts("base_explore.descr")
                    .filter(({ value }) => value.includes(searchDescr))
                    .slice(0, showMoreDescr ? undefined : 5)
                    .map(({ value, count }) => (
                        <label key={value} className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={selectedDescr.includes(value)}
                                onChange={() => toggleFilter(value, setSelectedDescr, selectedDescr)}
                            />
                            {value} ({count})
                        </label>
                    ))}

                {/* Show More / Show Less Button */}
                {getUniqueCounts("base_explore.descr").length > 5 && (
                    <button
                        onClick={() => setShowMoreDescr(!showMoreDescr)}
                        className="text-blue-500 underline mt-2"
                    >
                        {showMoreDescr ? "Show Less" : "Show More"}
                    </button>
                )}

            </div>

            {/* Table Display */}
            <div className="w-3/4 p-4">
                <h2 className="text-xl font-bold mb-4">Results</h2>

                {loading && <p>Loading...</p>}
                {error && <p className="text-red-500">{error}</p>}

                {data && data.length > 0 ? (
                    <table className="w-full border-collapse border border-gray-300">
                        <thead>
                            <tr className="bg-gray-200">
                                {selectedColumns.map((col) => (
                                    <th key={col} className="border border-gray-300 p-2">{col}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {data
                                .filter((row) =>
                                    (selectedVoucherIds.length === 0 || selectedVoucherIds.includes(row["base_explore.voucher_id"])) &&
                                    (selectedDescr.length === 0 || selectedDescr.includes(row["base_explore.descr60"]))
                                )
                                .slice(0, rowLimit)
                                .map((row, index) => (
                                    <tr key={index} className="border border-gray-300">
                                        {selectedColumns.map((col) => (
                                            <td key={col} className="border border-gray-300 p-2">{row[col]}</td>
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
