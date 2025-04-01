"use client";

import { useState, useEffect } from "react";

interface DataRow {
    [key: string]: any;
    "base_explore.item_id": string;
    "base_explore.descr60": string;
}

export default function ItemPage() {
    const [data, setData] = useState<DataRow[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
    const [rowLimit, setRowLimit] = useState<number>(10);
    const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
    const [selectedDesc60, setSelectedDesc60] = useState<string[]>([]);
    const [searchItemId, setSearchItemId] = useState("");
    const [searchDesc60, setSearchDesc60] = useState("");
    // const [pendingFilters, setPendingFilters] = useState({ itemIds: [], descrs60s: [] });
    const [shouldFetchData, setShouldFetchData] = useState(false);
    const [allData, setAllData] = useState<DataRow[] | null>(null);
    

    // Pagination for filters
    const [itemIdPage, setItemIdPage] = useState(0);
    const [desc60Page, setDesc60Page] = useState(0);
    const pageSize = 5;

    // Cross filter toggle
    const [crossFilterEnabled, setCrossFilterEnabled] = useState(false);

    // useEffect(() => {
    //     fetchAllData();
    // }, []);

    // Runs fetchData() only when "Run Query" is clicked
    useEffect(() => {
        if (shouldFetchData) {
            fetchData();
            setShouldFetchData(false); // Reset fetch trigger after running the query
        }
    }, [shouldFetchData]);

    // const fetchAllData = async () => {
    //     setLoading(true);
    //     setError(null);
    //     try {
    //         const response = await fetch("/api/looker/", {
    //             method: "POST",
    //             headers: { "Content-Type": "application/json" },
    //             body: JSON.stringify({ qid: "Eaul1USSOwzTyCHi1de3dY",  }),
    //         });

    //         if (!response.ok) throw new Error("Failed to fetch all data");

    //         const result = await response.json();
    //         console.log('fetched all data')
    //         setAllData(result.data);
    //     } catch (error) {
    //         console.error("Error fetching all data:", error);
    //         setError("Failed to fetch initial data");
    //     } finally {
    //         setLoading(false);
    //     }
    // };

    const fetchData = async () => {
        setLoading(true);
        setError(null);

        try {
            const qid_item = "****"; // please add qid_item
            const filters: { [key: string]: string } = {};
            if (selectedItemIds.length > 0) {
                filters["base_explore.item_id"] = selectedItemIds.join(",");
            }
            if (selectedDesc60.length > 0) {
                filters["base_explore.descr60"] = selectedDesc60.join(",");
            }
            const response = await fetch("/api/looker/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                qid: qid_item,
                fields: selectedColumns.length ? selectedColumns : undefined,
                limit: rowLimit,
                filters: Object.keys(filters).length ? filters : undefined,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || "Unknown error");
            }

            const result = await response.json();
            console.log("_____________________________________________________________________________________________________________")
            console.log("Filtered API Response:", result.data);
            setData(result.data);

        } catch (error) {
            console.error("Error fetching data:", error);
            setError("Failed to apply filters");
        } finally {
            setLoading(false);
        }
    };

    const toggleColumn = (column: string) => {
        setSelectedColumns(prev =>
            prev.includes(column) ? prev.filter(c => c !== column) : [...prev, column]
        );
    };

    const toggleFilter = (value: string, filterSetter: React.Dispatch<React.SetStateAction<string[]>>) => {
        filterSetter(prev => {
            const newValues = prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value];

            // Reset pagination when updating filters
            if (filterSetter === setSelectedItemIds) {
                setItemIdPage(0); // Reset pagination for Item ID filter
            } else if (filterSetter === setSelectedDesc60) {
                setDesc60Page(0); // Reset pagination for Desc60 filter
            }

            return newValues;
        });
    };

    const getUniqueCounts = (key: keyof DataRow, useFilteredData: boolean) => {
        const sourceData = useFilteredData && crossFilterEnabled ? filteredData : data;
        if (!sourceData) return [];

        const countMap = new Map<string, number>();

        sourceData.forEach((item) => {
            const value = item[key];
            if (value) {
                countMap.set(value, (countMap.get(value) || 0) + 1);
            }
        });

        return Array.from(countMap.entries())
            .map(([value, count]) => ({ value, count }))
            .sort((a, b) => b.count - a.count);
    };

    // **Filter the table data based on selected filters**
    const filteredData = data
        ? data.filter(row =>
            (selectedItemIds.length === 0 || selectedItemIds.includes(row["base_explore.item_id"])) &&
            (selectedDesc60.length === 0 || selectedDesc60.includes(row["base_explore.descr60"]))
        )
        : [];

        
    return (
        <div className="flex p-6 max-w-7xl mx-auto">
            {/* Sidebar Filters */}
            <div className="w-1/4 p-4 bg-gray-100 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Filters</h2>

                {/* Cross Filter Enable Button */}
                <button
                    onClick={() => setCrossFilterEnabled(prev => !prev)}
                    className={`w-full p-2 rounded-lg mb-4 ${crossFilterEnabled ? "bg-green-500 text-white" : "bg-gray-300"}`}
                >
                    {crossFilterEnabled ? "Cross Filter Enabled" : "Enable Cross Filter"}
                </button>

                {/* Run Query Button (Triggers API Call) */}
                <button
                    onClick={() => setShouldFetchData(true)}
                    className="w-full p-2 bg-blue-500 text-white rounded-lg mb-4"
                >
                    Run Query
                </button>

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
                <h3 className="text-lg font-semibold mt-4 mb-2">Filter by Item ID:</h3>
                <input
                    type="text"
                    placeholder="Search ID..."
                    value={searchItemId}
                    onChange={(e) => setSearchItemId(e.target.value)}
                    className="w-full p-2 border rounded-lg mb-2"
                />
                {getUniqueCounts("base_explore.item_id", true)
                    .filter(({ value }) => value.includes(searchItemId))
                    .slice(itemIdPage * pageSize, (itemIdPage + 1) * pageSize)
                    .map(({ value, count }) => (
                        <label key={value} className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={selectedItemIds.includes(value)}
                                onChange={() => toggleFilter(value, setSelectedItemIds)}
                            />
                            {value} ({count})
                        </label>
                    ))}

                {/* Next & Previous Buttons for Item ID */}
                <div className="mt-2">
                    <button
                        onClick={() => setItemIdPage(prev => Math.max(prev - 1, 0))}
                        className="text-blue-500 underline mr-2"
                        disabled={itemIdPage === 0}
                    >
                        Previous
                    </button>
                    <button
                        onClick={() => setItemIdPage(prev => prev + 1)}
                        className="text-blue-500 underline"
                        disabled={getUniqueCounts("base_explore.item_id", true).length <= (itemIdPage + 1) * pageSize}
                    >
                        Next
                    </button>
                </div>

                {/* Filter by Desc60 */}
                <h3 className="text-lg font-semibold mt-4 mb-2">Filter by Desc60:</h3>
                <input
                    type="text"
                    placeholder="Search Desc60..."
                    value={searchDesc60}
                    onChange={(e) => setSearchDesc60(e.target.value)}
                    className="w-full p-2 border rounded-lg mb-2"
                />
                {getUniqueCounts("base_explore.descr60", true)
                    .filter(({ value }) => value.includes(searchDesc60))
                    .slice(desc60Page * pageSize, (desc60Page + 1) * pageSize)
                    .map(({ value, count }) => (
                        <label key={value} className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={selectedDesc60.includes(value)}
                                onChange={() => toggleFilter(value, setSelectedDesc60)}
                            />
                            {value} ({count})
                        </label>
                    ))}

                {/* Next & Previous Buttons for Desc60 */}
                <div className="mt-2">
                    <button
                        onClick={() => setDesc60Page(prev => Math.max(prev - 1, 0))}
                        className="text-blue-500 underline mr-2"
                        disabled={desc60Page === 0}
                    >
                        Previous
                    </button>
                    <button
                        onClick={() => setDesc60Page(prev => prev + 1)}
                        className="text-blue-500 underline"
                        disabled={getUniqueCounts("base_explore.descr60", true).length <= (desc60Page + 1) * pageSize}
                    >
                        Next
                    </button>
                </div>
            </div>

            {/* Table Display */}
            <div className="w-3/4 p-4">
                <h2 className="text-xl font-bold mb-4">Results</h2>

                <table className="w-full border-collapse border border-gray-300">
                    <thead>
                        <tr className="bg-gray-200">{selectedColumns.map(col => <th key={col} className="border p-2">{col}</th>)}</tr>
                    </thead>
                    <tbody>
                        {filteredData.slice(0, rowLimit).map((row, index) => (
                            <tr key={index}>{selectedColumns.map(col => <td key={col} className="border p-2">{row[col]}</td>)}</tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
