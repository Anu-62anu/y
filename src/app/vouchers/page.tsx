"use client";

import { useState, useEffect } from "react";

interface DataRow {
    [key: string]: any;
    id: string;
    desc60: string;
}

export default function VoucherPage() {
    const [data, setData] = useState<DataRow[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
    const [rowLimit, setRowLimit] = useState<number>(10);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [selectedDesc60, setSelectedDesc60] = useState<string[]>([]);

    const fetchData = async () => {
        setLoading(true);
        setError(null);

        try {
            const response = await fetch('/api/looker/createLook', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ qid: "Eaul1USSOwzTyCHi1de3dY" })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || "Unknown error");
            }

            const result = await response.json();
            setData(result.data);
        } catch (error) {
            console.error("❌ Error fetching data:", error);
            setError("Failed to fetch data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [rowLimit, selectedColumns, selectedIds, selectedDesc60]);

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

        return Array.from(countMap.entries()).map(([value, count]) => ({ value, count }));
    };

    return (
        <div className="flex p-6 max-w-7xl mx-auto">
            {/* Sidebar for Filters */}
            <div className="w-1/5 p-4 bg-gray-100 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Filters</h2>
                <label className="block mb-2">Row Limit:</label>
                <input
                    type="number"
                    value={rowLimit}
                    onChange={(e) => setRowLimit(Number(e.target.value))}
                    className="w-full p-2 border rounded-lg mb-4"
                    min={1}
                />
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

                {/* ID Filter */}
                <h3 className="text-lg font-semibold mt-4 mb-2">Filter by ID:</h3>
                {getUniqueCounts("id").map(({ value, count }) => (
                    <label key={value} className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={selectedIds.includes(value)}
                            onChange={() => toggleFilter(value, setSelectedIds, selectedIds)}
                        />
                        {value} ({count})
                    </label>
                ))}

                {/* desc60 Filter */}
                <h3 className="text-lg font-semibold mt-4 mb-2">Filter by Desc60:</h3>
                {getUniqueCounts("desc60").map(({ value, count }) => (
                    <label key={value} className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={selectedDesc60.includes(value)}
                            onChange={() => toggleFilter(value, setSelectedDesc60, selectedDesc60)}
                        />
                        {value} ({count})
                    </label>
                ))}
            </div>

            {/* Table */}
            <div className="w-4/5 pl-6">
                <h1 className="text-3xl font-bold mb-6">Vendor Analysis Data</h1>
                {error && (
                    <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-lg">
                        Error: {error}
                    </div>
                )}
                {data && (
                    <div className="mt-8 overflow-x-auto">
                        <table className="w-full border-collapse border border-gray-300">
                            <thead>
                                <tr className="bg-gray-200">
                                    <th className="border border-gray-300 px-4 py-2">#</th>
                                    {selectedColumns.map((key) => (
                                        <th key={key} className="border border-gray-300 px-4 py-2">{key}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {data.filter(row =>
                                    (selectedIds.length === 0 || selectedIds.includes(row.id)) &&
                                    (selectedDesc60.length === 0 || selectedDesc60.includes(row.desc60))
                                ).slice(0, rowLimit).map((row, rowIndex) => (
                                    <tr key={rowIndex} className="border border-gray-300">
                                        <td className="border border-gray-300 px-4 py-2">{rowIndex + 1}</td>
                                        {selectedColumns.map((col, colIndex) => (
                                            <td key={colIndex} className="border border-gray-300 px-4 py-2">{String(row[col])}</td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
