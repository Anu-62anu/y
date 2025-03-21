"use client"; // Ensure this is at the top

import { useState } from "react";

export default function VoucherPage() {
    const [data, setData] = useState<any[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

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

        } catch (error: any) {
            console.error("❌ Error fetching data:", error);
            setError("Failed to fetch data");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <h1 className="text-3xl font-bold mb-6">Vendor Analysis Data</h1>

            <button
                onClick={fetchData}
                disabled={loading}
                className={`px-6 py-3 rounded-lg font-medium ${loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'} text-white transition-colors`}
            >
                {loading ? 'Fetching Data...' : 'Get Vendor Data'}
            </button>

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
                                {Object.keys(data[0] || {}).map((key) => (
                                    <th key={key} className="border border-gray-300 px-4 py-2">{key}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {data.map((row, rowIndex) => (
                                <tr key={rowIndex} className="border border-gray-300">
                                    {Object.values(row).map((value, colIndex) => (
                                        <td key={colIndex} className="border border-gray-300 px-4 py-2">{String(value)}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
