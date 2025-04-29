
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function PurchaseOrderDashboard() {
    const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filters, setFilters] = useState<{ [key: string]: string }>({});
    const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
    const [selectedMeasure, setSelectedMeasure] = useState<string>("base_explore.po_count");
    const [selectedFilterValues, setSelectedFilterValues] = useState<{ [key: string]: string[] }>({});

    // Default column list
    const defaultColumns = [
        'base_explore.business_unit_po',
        'base_explore.po_id',
        'base_explore.po_line_nbr',
        'base_explore.po_dt_date',
        'base_explore.buyer_id',
        'base_explore.hold_status',
        'base_explore.po_status',
        'base_explore.cancel_status',
        'base_explore.disp_method',
        'base_explore.qty_po',
        'base_explore.recv_req',
        'base_explore.item_id',
        'base_explore.vendor_catalog',
        'base_explore.mfg_catalog',
        'base_explore.purchasing_uom',
        'category_info_class.category_cd',
        'base_explore.item_descr',
        'base_explore.price_po',
        'price_po_usd',
        'base_explore.vendor_id',
        'vendor_info.vendor_name',
        'base_explore.vndr_loc',
        'base_explore.req_id',
        'base_explore.requestor_id',
        'base_explore.deptid',
        'department_info.dept_description',
        'base_explore.account',
        'base_explore.product',
        'base_explore.project_id',
        'base_explore.shipto_id',
        'base_explore.business_unit_gl',
        'vendor_idname'
    ];

    // State for column selection
    const [selectedColumns, setSelectedColumns] = useState<string[]>(defaultColumns);

    // Function to fetch the dashboard URL and default filters
    const fetchDashboard = async () => {
        try {
            setLoading(true);
            setError(null);

            // Construct query string with selected columns and filters
            const queryString = new URLSearchParams({
                measure: selectedMeasure,
                ...filters, // Include filters
            }).toString();

            // Append selected columns as individual "columns" parameters
            const columnsParam = selectedColumns.map(col => `columns=${col}`).join("&");
            const fullQueryString = `${queryString}${columnsParam ? `&${columnsParam}` : ""}`;

            // Fetch the dashboard URL and default filters with the selected measure, columns, and filters
            const response = await fetch(`/api/looker/purchase_order?${fullQueryString}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            const data = await response.json();
            if (response.ok) {
                if (!data.embedUrl || !Array.isArray(data.filters)) {
                    throw new Error("Invalid response from the backend");
                }
                setLookerDashboardUrl(data.embedUrl);
                setDefaultFilters(data.filters);

                // Initialize filters state with default filter names
                const initialFilters = data.filters.reduce((acc: { [key: string]: string }, filter: any) => {
                    acc[filter.name] = "";
                    return acc;
                }, {});
                setFilters(initialFilters);

                // Reset selected filter values when fetching new filters
                setSelectedFilterValues({});
            } else {
                setError(data.error || "Failed to fetch dashboard URL");
            }
        } catch (err) {
            console.error("Error fetching dashboard data:", err);
            setError("An unexpected error occurred while fetching the dashboard.");
        } finally {
            setLoading(false);
        }
    };

    // Initial fetch of the dashboard URL and default filters
    useEffect(() => {
        fetchDashboard();
    }, [selectedMeasure]); // Re-fetch when the selected measure changes

    // Handle filter input changes
    const handleFilterInputChange = (filterName: string, value: string) => {
        setFilters((prevFilters) => {
            const updatedFilters = { ...prevFilters, [filterName]: value };
            // Update selected filter values for the summary
            const selectedValues = value
                .split(",")
                .map((v) => v.trim())
                .filter((v) => v !== "");
            setSelectedFilterValues((prevSelectedValues) => ({
                ...prevSelectedValues,
                [filterName]: selectedValues,
            }));
            return updatedFilters;
        });
    };

    // Function to update the dashboard URL with selected filters and columns
    const updateDashboard = async () => {
        try {
            setLoading(true);
            setError(null);

            // Construct query string with selected columns and filters
            const queryString = new URLSearchParams({
                measure: selectedMeasure,
                ...filters, // Include filters
            }).toString();

            // Append selected columns as individual "columns" parameters
            const columnsParam = selectedColumns.map(col => `columns=${col}`).join("&");
            const fullQueryString = `${queryString}${columnsParam ? `&${columnsParam}` : ""}`;

            // Fetch the dashboard URL with the updated filters and columns
            const response = await fetch(`/api/looker/purchase_order?${fullQueryString}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            const data = await response.json();
            if (response.ok) {
                setLookerDashboardUrl(data.embedUrl);
            } else {
                setError(data.error || "Failed to fetch dashboard URL");
            }
        } catch (err) {
            setError("An unexpected error occurred while fetching the dashboard.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-100 p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-bold text-blue-700">Purchase Order Dashboard</h1>
                <Link href="/" className="text-blue-500 hover:underline">
                    Back to Home
                </Link>
            </div>
            {/* Split layout */}
            <div className="flex gap-4">
                {/* Filters section (20%) */}
                <div className="w-[300px] bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-y-auto max-h-[calc(100vh-100px)]">
                    <h2 className="text-lg font-semibold mb-4">Filters</h2>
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

                    {/* Column Selection */}
                    <div className="mb-4">
                        <h2 className="text-lg font-bold mb-2">Select Columns</h2>
                        <select
                            multiple
                            value={selectedColumns}
                            onChange={(e) =>
                                setSelectedColumns(
                                    Array.from(e.target.selectedOptions).map((option) => option.value)
                                )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
                            size={5} // Show 5 options at a time
                        >
                            {defaultColumns.map((column) => (
                                <option key={column} value={column}>
                                    {column}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Measure Selector */}
                    <div className="mb-4">
                        <label className="block mb-2">
                            <span>Select Measure:</span>
                            <select
                                value={selectedMeasure}
                                onChange={(e) => setSelectedMeasure(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
                            >
                                <option value="base_explore.po_count">base_explore.po_count</option>
                                <option value="base_explore.total_spend">base_explore.total_spend</option>
                                <option value="base_explore.volume">base_explore.volume</option>
                                <option value="base_explore.po_last_dispatched">base_explore.po_last_dispatched</option>
                            </select>
                        </label>
                    </div>

                    {/* Filter Inputs */}
                    <div>
                        {defaultFilters && defaultFilters.length > 0 ? (
                            defaultFilters.map((filter) => (
                                <div key={filter.name} className="block mb-4">
                                    <label className="block mb-2">
                                        <span>{filter.title}</span>
                                        <input
                                            type={filter.type === "field_filter" ? "text" : "date"}
                                            placeholder={`Enter ${filter.title}`}
                                            value={filters[filter.name] || ""}
                                            onChange={(e) => handleFilterInputChange(filter.name, e.target.value)}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
                                        />
                                    </label>
                                    <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
                                        {filter.values.length > 0 ? (
                                            filter.values
                                                .filter((value: string) =>
                                                    value.toLowerCase().includes(filters[filter.name]?.toLowerCase() || "")
                                                )
                                                .map((value: string, index: number) => (
                                                    <div
                                                        key={index}
                                                        className="cursor-pointer hover:bg-gray-100 px-2 py-1 rounded"
                                                        onClick={() =>
                                                            handleFilterInputChange(filter.name, value.split(" (")[0])
                                                        }
                                                    >
                                                        {value.trim()}
                                                    </div>
                                                ))
                                        ) : (
                                            <p className="text-sm text-gray-500">No values available</p>
                                        )}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="text-sm text-gray-500">No filters available</p>
                        )}
                    </div>

                    {/* Update Button */}
                    <button
                        onClick={updateDashboard}
                        className="mt-4 w-full bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:bg-blue-600"
                    >
                        Update Dashboard
                    </button>
                </div>

                {/* Dashboard section (80%) */}
                <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-y-auto max-h-[calc(100vh-100px)] flex-grow">
                    <h2 className="text-lg font-semibold mb-4">Purchase Orders Dashboard</h2>
                    {loading && <p>Loading dashboard...</p>}
                    {error && <p style={{ color: "red" }}>{error}</p>}
                    {lookerDashboardUrl && (
                        <div className="mt-4">
                            <iframe
                                src={lookerDashboardUrl}
                                title="Looker Dashboard"
                                width="100%"
                                height="800px"
                                frameBorder="0"
                                allowFullScreen
                            />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}





// "use client";
// import Link from "next/link";
// import { useEffect, useState } from "react";

// export default function PurchaseOrderDashboard() {
//     // State for dashboard URL and loading/error handling
//     const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
//     const [loading, setLoading] = useState(true);
//     const [error, setError] = useState<string | null>(null);

//     // State for filters and default filters
//     const [filters, setFilters] = useState<{ [key: string]: string }>({});
//     const [defaultFilters, setDefaultFilters] = useState<any[]>([]);

//     // State for selected measure and columns
//     const [selectedMeasure, setSelectedMeasure] = useState<string>("base_explore.po_count");
//     const [selectedColumns, setSelectedColumns] = useState<string[]>([]);

//     // State for selected filter values (used in summary)
//     const [selectedFilterValues, setSelectedFilterValues] = useState<{ [key: string]: string[] }>({});

//     const [iframeKey, setIframeKey] = useState(0);
//     // Default column list
//     const defaultColumns = [
//         'base_explore.business_unit_po',
//         'base_explore.po_id',
//         'base_explore.po_line_nbr',
//         'base_explore.po_dt_date',
//         'base_explore.buyer_id',
//         'base_explore.hold_status',
//         'base_explore.po_status',
//         'base_explore.cancel_status',
//         'base_explore.disp_method',
//         'base_explore.qty_po',
//         'base_explore.recv_req',
//         'base_explore.item_id',
//         'base_explore.vendor_catalog',
//         'base_explore.mfg_catalog',
//         'base_explore.purchasing_uom',
//         'category_info_class.category_cd',
//         'base_explore.item_descr',
//         'base_explore.price_po',
//         'price_po_usd',
//         'base_explore.vendor_id',
//         'vendor_info.vendor_name',
//         'base_explore.vndr_loc',
//         'base_explore.req_id',
//         'base_explore.requestor_id',
//         'base_explore.deptid',
//         'department_info.dept_description',
//         'base_explore.account',
//         'base_explore.product',
//         'base_explore.project_id',
//         'base_explore.shipto_id',
//         'base_explore.business_unit_gl',
//         'vendor_idname'
//     ];

//     interface Filter {
//       name: string; // Name of the filter (e.g., "Vendor Catalog")
//       title: string; // Display title of the filter (e.g., "Vendor Catalog")
//       type: string; // Type of the filter (e.g., "field_filter")
//       dimension: string; // Dimension associated with the filter (e.g., "base_explore.vendor_catalog")
//       allow_multiple_values: boolean; // Whether the filter allows multiple values
//       required: boolean; // Whether the filter is required
//   }

//     // Function to fetch the dashboard URL and default filters
//     const fetchDashboard = async () => {
//         try {
//             setLoading(true);
//             setError(null);

//             // Prepare the payload to send in the request body
//             const payload = {
//                 measure: selectedMeasure,
//                 columns: selectedColumns,
//                 filters: filters, // Include filters as an object
//             };

//             // Fetch the dashboard URL and default filters
//             const response = await fetch(`/api/looker/purchase_order`, {
//                 method: "PUT",
//                 headers: { "Content-Type": "application/json" },
//                 body: JSON.stringify(payload), // Send payload as JSON
//             });

//             const data = await response.json();
//             if (response.ok) {
//                 // if (!data.embedUrl || !Array.isArray(data.filters)) {
//                 //     throw new Error("Invalid response from the backend");
//                 // }
//                 setLookerDashboardUrl(data.embedUrl);
//                 setDefaultFilters(data.filters);

//                 // Initialize filters state with default filter names
//             const initialFilters = Array.isArray(data.filters)
//             ? data.filters.reduce((acc: { [key: string]: string }, filter: Filter) => {
//                   acc[filter.name] = "";
//                   return acc;
//               }, {})
//             : {};

//         setFilters(initialFilters);

//                 // Reset selected filter values when fetching new filters
//                 setSelectedFilterValues({});
//             } else {
//                 setError(data.error || "Failed to fetch dashboard URL");
//             }
//         } catch (err) {
//             console.error("Error fetching dashboard data:", err);
//             setError("An unexpected error occurred while fetching the dashboard.");
//         } finally {
//             setLoading(false);
//         }
//     };

//     // Initial fetch of the dashboard URL and default filters
//     useEffect(() => {
//         fetchDashboard();
//     }, [selectedMeasure]); // Re-fetch when the selected measure changes

//     // Handle filter input changes
//     const handleFilterInputChange = (filterName: string, value: string) => {
//         setFilters((prevFilters) => {
//             const updatedFilters = { ...prevFilters, [filterName]: value };

//             // Update selected filter values for the summary
//             const selectedValues = value
//                 .split(",")
//                 .map((v) => v.trim())
//                 .filter((v) => v !== "");

//             setSelectedFilterValues((prevSelectedValues) => ({
//                 ...prevSelectedValues,
//                 [filterName]: selectedValues,
//             }));

//             return updatedFilters;
//         });
//     };

//     // Function to update the dashboard URL with selected filters and columns
//     const updateDashboard = async () => {
//         try {
//             setLoading(true);
//             setError(null);

//             // Prepare the payload to send in the request body
//             const payload = {
//                 measure: selectedMeasure,
//                 columns: selectedColumns,
//                 filters: filters, // Include filters as an object
//             };

//             // Fetch the dashboard URL with the updated filters and columns
//             const response = await fetch(`/api/looker/purchase_order`, {
//                 method: "PUT",
//                 headers: { "Content-Type": "application/json" },
//                 body: JSON.stringify(payload), // Send payload as JSON
//             });

//             const data = await response.json();
//             if (response.ok) {
//                 setLookerDashboardUrl(data.embedUrl);
//                 setIframeKey(prev => prev + 1);
//             } else {
//                 setError(data.error || "Failed to fetch dashboard URL");
//             }
//         } catch (err) {
//             setError("An unexpected error occurred while fetching the dashboard.");
//         } finally {
//             setLoading(false);
//         }
//     };

//     return (
//         <div className="min-h-screen bg-gray-100 p-6">
//             {/* Header */}
//             <div className="flex items-center justify-between mb-6">
//                 <h1 className="text-2xl font-bold text-blue-700">Purchase Order Dashboard</h1>
//                 <Link href="/" className="text-blue-500 hover:underline">
//                     Back to Home
//                 </Link>
//             </div>

//             {/* Split layout */}
//             <div className="flex gap-4">
//                 {/* Filters section (20%) */}
//                 <div className="w-[300px] bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-y-auto max-h-[calc(100vh-100px)]">
//                     <h2 className="text-lg font-semibold mb-4">Filters</h2>

//                     {/* Summary Section */}
//                     <div className="mb-4">
//                         <h2 className="text-lg font-bold mb-2">Summary</h2>
//                         <p className="text-sm">
//                             Filter values selected:
//                             {Object.keys(selectedFilterValues).length > 0 ? (
//                                 Object.entries(selectedFilterValues).map(([column, values]) => (
//                                     <span key={column}>
//                                         {" "}
//                                         {values.length > 0 && `${values.join(", ")} for ${column}`}
//                                     </span>
//                                 ))
//                             ) : (
//                                 <span> None</span>
//                             )}
//                         </p>
//                     </div>

//                     {/* Column Selection */}
//                     <div className="mb-4">
//                         <h2 className="text-lg font-bold mb-2">Select Columns</h2>
//                         <select
//                             multiple
//                             value={selectedColumns}
//                             onChange={(e) =>
//                                 setSelectedColumns(
//                                     Array.from(e.target.selectedOptions).map((option) => option.value)
//                                 )
//                             }
//                             className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
//                             size={5} // Show 5 options at a time
//                         >
//                             {defaultColumns.map((column) => (
//                                 <option key={column} value={column}>
//                                     {column}
//                                 </option>
//                             ))}
//                         </select>
//                     </div>

//                     {/* Measure Selector */}
//                     <div className="mb-4">
//                         <label className="block mb-2">
//                             <span>Select Measure:</span>
//                             <select
//                                 value={selectedMeasure}
//                                 onChange={(e) => setSelectedMeasure(e.target.value)}
//                                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
//                             >
//                                 <option value="base_explore.po_count">base_explore.po_count</option>
//                                 <option value="base_explore.total_spend">base_explore.total_spend</option>
//                                 <option value="base_explore.volume">base_explore.volume</option>
//                                 <option value="base_explore.po_last_dispatched">base_explore.po_last_dispatched</option>
//                             </select>
//                         </label>
//                     </div>

//                     {/* Filter Inputs */}
//                     <div>
//                         {defaultFilters && defaultFilters.length > 0 ? (
//                             defaultFilters.map((filter) => (
//                                 <div key={filter.name} className="block mb-4">
//                                     <label className="block mb-2">
//                                         <span>{filter.title}</span>
//                                         <input
//                                             type={filter.type === "field_filter" ? "text" : "date"}
//                                             placeholder={`Enter ${filter.title}`}
//                                             value={filters[filter.name] || ""}
//                                             onChange={(e) => handleFilterInputChange(filter.name, e.target.value)}
//                                             className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
//                                         />
//                                     </label>
//                                     <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
//                                         {filter.values.length > 0 ? (
//                                             filter.values
//                                                 .filter((value: string) =>
//                                                     value.toLowerCase().includes(filters[filter.name]?.toLowerCase() || "")
//                                                 )
//                                                 .map((value: string, index: number) => (
//                                                     <div
//                                                         key={index}
//                                                         className="cursor-pointer hover:bg-gray-100 px-2 py-1 rounded"
//                                                         onClick={() =>
//                                                             handleFilterInputChange(filter.name, value.split(" (")[0])
//                                                         }
//                                                     >
//                                                         {value.trim()}
//                                                     </div>
//                                                 ))
//                                         ) : (
//                                             <p className="text-sm text-gray-500">No values available</p>
//                                         )}
//                                     </div>
//                                 </div>
//                             ))
//                         ) : (
//                             <p className="text-sm text-gray-500">No filters available</p>
//                         )}
//                     </div>

//                     {/* Update Button */}
//                     <button
//                         onClick={updateDashboard}
//                         className="mt-4 w-full bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:bg-blue-600"
//                     >
//                         Update Dashboard
//                     </button>
//                 </div>

//                 {/* Dashboard section (80%) */}
//                 <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-y-auto max-h-[calc(100vh-100px)] flex-grow">
//                     <h2 className="text-lg font-semibold mb-4">Purchase Orders Dashboard</h2>
//                     {loading && <p>Loading dashboard...</p>}
//                     {error && <p style={{ color: "red" }}>{error}</p>}
//                     {lookerDashboardUrl && (
//                         <div className="mt-4">
//                             <iframe
//                                 key={iframeKey}
//                                 src={lookerDashboardUrl}
//                                 title="Looker Dashboard"
//                                 width="100%"
//                                 height="800px"
//                                 frameBorder="0"
//                                 allowFullScreen
//                             />
//                         </div>
//                     )}
//                 </div>
//             </div>
//         </div>
//     );
// }




// // "use client";
// // import Link from "next/link";
// // import { useEffect, useState } from "react";

// // export default function PurchaseOrderDashboard() {
// //     const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
// //     const [loading, setLoading] = useState(true);
// //     const [error, setError] = useState<string | null>(null);
// //     const [filters, setFilters] = useState<{ [key: string]: string }>({});
// //     const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
// //     const [selectedMeasure, setSelectedMeasure] = useState<string>("base_explore.po_count");
// //     const [selectedFilterValues, setSelectedFilterValues] = useState<{ [key: string]: string[] }>({});

// //     // Default column list
// //     const defaultColumns = [
// //         'base_explore.business_unit_po',
// //         'base_explore.po_id',
// //         'base_explore.po_line_nbr',
// //         'base_explore.po_dt_date',
// //         'base_explore.buyer_id',
// //         'base_explore.hold_status',
// //         'base_explore.po_status',
// //         'base_explore.cancel_status',
// //         'base_explore.disp_method',
// //         'base_explore.qty_po',
// //         'base_explore.recv_req',
// //         'base_explore.item_id',
// //         'base_explore.vendor_catalog',
// //         'base_explore.mfg_catalog',
// //         'base_explore.purchasing_uom',
// //         'category_info_class.category_cd',
// //         'base_explore.item_descr',
// //         'base_explore.price_po',
// //         'price_po_usd',
// //         'base_explore.vendor_id',
// //         'vendor_info.vendor_name',
// //         'base_explore.vndr_loc',
// //         'base_explore.req_id',
// //         'base_explore.requestor_id',
// //         'base_explore.deptid',
// //         'department_info.dept_description',
// //         'base_explore.account',
// //         'base_explore.product',
// //         'base_explore.project_id',
// //         'base_explore.shipto_id',
// //         'base_explore.business_unit_gl',
// //         'vendor_idname'
// //     ];

// //     // State for column selection
// //     const [selectedColumns, setSelectedColumns] = useState<string[]>(defaultColumns);

// //     // Function to fetch the dashboard URL and default filters
// //     const fetchDashboard = async () => {
// //         try {
// //             setLoading(true);
// //             setError(null);

// //             // Construct query string with selected columns and filters
// //             const queryString = new URLSearchParams({
// //                 measure: selectedMeasure,
// //                 ...filters, // Include filters
// //             }).toString();

// //             // Append selected columns as individual "columns" parameters
// //             const columnsParam = selectedColumns.map(col => `columns=${col}`).join("&");
// //             const fullQueryString = `${queryString}${columnsParam ? `&${columnsParam}` : ""}`;

// //             // Fetch the dashboard URL and default filters with the selected measure, columns, and filters
// //             const response = await fetch(`/api/looker/purchase_order?${fullQueryString}`, {
// //                 method: "GET",
// //                 headers: { "Content-Type": "application/json" },
// //             });

// //             const data = await response.json();
// //             if (response.ok) {
// //                 if (!data.embedUrl || !Array.isArray(data.filters)) {
// //                     throw new Error("Invalid response from the backend");
// //                 }
// //                 setLookerDashboardUrl(data.embedUrl);
// //                 setDefaultFilters(data.filters);

// //                 // Initialize filters state with default filter names
// //                 const initialFilters = data.filters.reduce((acc: { [key: string]: string }, filter: any) => {
// //                     acc[filter.name] = "";
// //                     return acc;
// //                 }, {});
// //                 setFilters(initialFilters);

// //                 // Reset selected filter values when fetching new filters
// //                 setSelectedFilterValues({});
// //             } else {
// //                 setError(data.error || "Failed to fetch dashboard URL");
// //             }
// //         } catch (err) {
// //             console.error("Error fetching dashboard data:", err);
// //             setError("An unexpected error occurred while fetching the dashboard.");
// //         } finally {
// //             setLoading(false);
// //         }
// //     };

// //     // Initial fetch of the dashboard URL and default filters
// //     useEffect(() => {
// //         fetchDashboard();
// //     }, [selectedMeasure]); // Re-fetch when the selected measure changes

// //     // Handle filter input changes
// //     const handleFilterInputChange = (filterName: string, value: string) => {
// //         setFilters((prevFilters) => {
// //             const updatedFilters = { ...prevFilters, [filterName]: value };
// //             // Update selected filter values for the summary
// //             const selectedValues = value
// //                 .split(",")
// //                 .map((v) => v.trim())
// //                 .filter((v) => v !== "");
// //             setSelectedFilterValues((prevSelectedValues) => ({
// //                 ...prevSelectedValues,
// //                 [filterName]: selectedValues,
// //             }));
// //             return updatedFilters;
// //         });
// //     };

// //     // Function to update the dashboard URL with selected filters and columns
// //     const updateDashboard = async () => {
// //         try {
// //             setLoading(true);
// //             setError(null);

// //             // Construct query string with selected columns and filters
// //             const queryString = new URLSearchParams({
// //                 measure: selectedMeasure,
// //                 ...filters, // Include filters
// //             }).toString();

// //             // Append selected columns as individual "columns" parameters
// //             const columnsParam = selectedColumns.map(col => `columns=${col}`).join("&");
// //             const fullQueryString = `${queryString}${columnsParam ? `&${columnsParam}` : ""}`;

// //             // Fetch the dashboard URL with the updated filters and columns
// //             const response = await fetch(`/api/looker/purchase_order?${fullQueryString}`, {
// //                 method: "GET",
// //                 headers: { "Content-Type": "application/json" },
// //             });

// //             const data = await response.json();
// //             if (response.ok) {
// //                 setLookerDashboardUrl(data.embedUrl);
// //             } else {
// //                 setError(data.error || "Failed to fetch dashboard URL");
// //             }
// //         } catch (err) {
// //             setError("An unexpected error occurred while fetching the dashboard.");
// //         } finally {
// //             setLoading(false);
// //         }
// //     };

// //     return (
// //         <div className="min-h-screen bg-gray-100 p-6">
// //             {/* Header */}
// //             <div className="flex items-center justify-between mb-6">
// //                 <h1 className="text-2xl font-bold text-blue-700">Purchase Order Dashboard</h1>
// //                 <Link href="/" className="text-blue-500 hover:underline">
// //                     Back to Home
// //                 </Link>
// //             </div>
// //             {/* Split layout */}
// //             <div className="flex gap-4">
// //                 {/* Filters section (20%) */}
// //                 <div className="w-[300px] bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-y-auto max-h-[calc(100vh-100px)]">
// //                     <h2 className="text-lg font-semibold mb-4">Filters</h2>
// //                     {/* Summary Section */}
// //                     <div className="mb-4">
// //                         <h2 className="text-lg font-bold mb-2">Summary</h2>
// //                         <p className="text-sm">
// //                             Filter values selected:
// //                             {Object.keys(selectedFilterValues).length > 0 ? (
// //                                 Object.entries(selectedFilterValues).map(([column, values]) => (
// //                                     <span key={column}>
// //                                         {" "}
// //                                         {values.length > 0 && `${values.join(", ")} for ${column}`}
// //                                     </span>
// //                                 ))
// //                             ) : (
// //                                 <span> None</span>
// //                             )}
// //                         </p>
// //                     </div>

// //                     {/* Column Selection */}
// //                     <div className="mb-4">
// //                         <h2 className="text-lg font-bold mb-2">Select Columns</h2>
// //                         <select
// //                             multiple
// //                             value={selectedColumns}
// //                             onChange={(e) =>
// //                                 setSelectedColumns(
// //                                     Array.from(e.target.selectedOptions).map((option) => option.value)
// //                                 )
// //                             }
// //                             className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
// //                             size={5} // Show 5 options at a time
// //                         >
// //                             {defaultColumns.map((column) => (
// //                                 <option key={column} value={column}>
// //                                     {column}
// //                                 </option>
// //                             ))}
// //                         </select>
// //                     </div>

// //                     {/* Measure Selector */}
// //                     <div className="mb-4">
// //                         <label className="block mb-2">
// //                             <span>Select Measure:</span>
// //                             <select
// //                                 value={selectedMeasure}
// //                                 onChange={(e) => setSelectedMeasure(e.target.value)}
// //                                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
// //                             >
// //                                 <option value="base_explore.po_count">base_explore.po_count</option>
// //                                 <option value="base_explore.total_spend">base_explore.total_spend</option>
// //                                 <option value="base_explore.volume">base_explore.volume</option>
// //                                 <option value="base_explore.po_last_dispatched">base_explore.po_last_dispatched</option>
// //                             </select>
// //                         </label>
// //                     </div>

// //                     {/* Filter Inputs */}
// //                     <div>
// //                         {defaultFilters && defaultFilters.length > 0 ? (
// //                             defaultFilters.map((filter) => (
// //                                 <div key={filter.name} className="block mb-4">
// //                                     <label className="block mb-2">
// //                                         <span>{filter.title}</span>
// //                                         <input
// //                                             type={filter.type === "field_filter" ? "text" : "date"}
// //                                             placeholder={`Enter ${filter.title}`}
// //                                             value={filters[filter.name] || ""}
// //                                             onChange={(e) => handleFilterInputChange(filter.name, e.target.value)}
// //                                             className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
// //                                         />
// //                                     </label>
// //                                     <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
// //                                         {filter.values.length > 0 ? (
// //                                             filter.values
// //                                                 .filter((value: string) =>
// //                                                     value.toLowerCase().includes(filters[filter.name]?.toLowerCase() || "")
// //                                                 )
// //                                                 .map((value: string, index: number) => (
// //                                                     <div
// //                                                         key={index}
// //                                                         className="cursor-pointer hover:bg-gray-100 px-2 py-1 rounded"
// //                                                         onClick={() =>
// //                                                             handleFilterInputChange(filter.name, value.split(" (")[0])
// //                                                         }
// //                                                     >
// //                                                         {value.trim()}
// //                                                     </div>
// //                                                 ))
// //                                         ) : (
// //                                             <p className="text-sm text-gray-500">No values available</p>
// //                                         )}
// //                                     </div>
// //                                 </div>
// //                             ))
// //                         ) : (
// //                             <p className="text-sm text-gray-500">No filters available</p>
// //                         )}
// //                     </div>

// //                     {/* Update Button */}
// //                     <button
// //                         onClick={updateDashboard}
// //                         className="mt-4 w-full bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:bg-blue-600"
// //                     >
// //                         Update Dashboard
// //                     </button>
// //                 </div>

// //                 {/* Dashboard section (80%) */}
// //                 <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-y-auto max-h-[calc(100vh-100px)] flex-grow">
// //                     <h2 className="text-lg font-semibold mb-4">Purchase Orders Dashboard</h2>
// //                     {loading && <p>Loading dashboard...</p>}
// //                     {error && <p style={{ color: "red" }}>{error}</p>}
// //                     {lookerDashboardUrl && (
// //                         <div className="mt-4">
// //                             <iframe
// //                                 src={lookerDashboardUrl}
// //                                 title="Looker Dashboard"
// //                                 width="100%"
// //                                 height="800px"
// //                                 frameBorder="0"
// //                                 allowFullScreen
// //                             />
// //                         </div>
// //                     )}
// //                 </div>
// //             </div>
// //         </div>
// //     );
// // }
