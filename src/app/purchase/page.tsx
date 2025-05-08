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
  const [currentDashboardId, setCurrentDashboardId] = useState<string | null>(null);
  const [isColumnSelectionExpanded, setIsColumnSelectionExpanded] = useState(false);
  const [isFilterColumnSelectionExpanded, setIsFilterColumnSelectionExpanded] = useState(false);
  const [selectedFilterColumns, setSelectedFilterColumns] = useState<string[]>([]);
  
  // Default column list for table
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

  // Fetch dashboard data from backend
  const fetchDashboard = async (isUpdate: boolean = false) => {
    try {
      setLoading(true);
      setError(null);

      const queryString = new URLSearchParams({
        measure: selectedMeasure,
        ...(currentDashboardId ? { dashboard_id: currentDashboardId } : {}),
        ...Object.entries(filters).reduce((acc, [key, value]) => {
          if (value.trim()) acc[key] = value;
          return acc;
        }, {} as Record<string, string>)
      });

      // Append selected columns
      selectedColumns.forEach(col => {
        queryString.append("columns", col);
      });

      // Append selected filter dimensions
      selectedFilterColumns.forEach(dim => {
        queryString.append("filterDimensions", dim);
      });

      if (isUpdate) {
        queryString.set("dashboard_update", "true");
      }

      console.log('Full Query String:', queryString.toString());

      const response = await fetch(`/api/looker/purchase_order?${queryString.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (response.ok) {
        setLookerDashboardUrl(data.embedUrl);
        setDefaultFilters(data.filters || []);

        if (data.dashboardId) {
          setCurrentDashboardId(data.dashboardId);
        }

        if (!currentDashboardId || isUpdate) {
          const initialFilters = data.filters.reduce((acc: any, f: any) => {
            acc[f.name] = "";
            return acc;
          }, {});
          setFilters(initialFilters);
        }

        setSelectedFilterValues({});
      } else {
        throw new Error(data.error || "Failed to load dashboard.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch of the dashboard URL and default filters
  useEffect(() => {
    fetchDashboard();
  }, [selectedMeasure]);

  // Handle filter input changes
  const handleFilterInputChange = (filterName: string, value: string) => {
    setFilters((prevFilters) => {
      const updatedFilters = { ...prevFilters, [filterName]: value };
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

  // Toggle checkbox for filter columns
  const toggleFilterColumn = (column: string, isChecked: boolean) => {
    if (isChecked) {
      setSelectedFilterColumns([...selectedFilterColumns, column]);
    } else {
      setSelectedFilterColumns(selectedFilterColumns.filter(c => c !== column));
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

      {/* Split layout with independent scrolling */}
      <div className="flex gap-4 h-[calc(100vh-80px)] overflow-hidden">
        {/* Filters section (Left Sidebar) */}
        <div className="w-[300px] bg-white shadow-md rounded-lg border border-gray-200 p-4 flex-shrink-0 overflow-y-auto">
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

          {/* Update Buttons */}
          <div className="mb-4 space-y-2">
            <button
              onClick={() => fetchDashboard(true)}
              className="w-full bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:bg-blue-600"
            >
              Update Dashboard
            </button>
            <button
              onClick={() => fetchDashboard(false)}
              className="w-full bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 focus:outline-none focus:bg-green-600"
            >
              Apply Filters
            </button>
          </div>

          {/* Expand/Collapse Button for Column Selection */}
          <div className="mb-4">
            <button
              className="bg-gray-400 text-white px-4 py-2 rounded-md hover:bg-gray-600 w-full"
              onClick={() =>
                setIsColumnSelectionExpanded(!isColumnSelectionExpanded)
              }
            >
              {isColumnSelectionExpanded
                ? "Collapse Column Selection"
                : "Expand Column Selection"}
            </button>
          </div>

          {/* Conditional Render for Column Selection */}
          {isColumnSelectionExpanded && (
            <div className="mb-4">
              <h2 className="text-lg font-bold mb-2">Select Columns</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 p-2 rounded">
                {defaultColumns.map((column) => (
                  <label key={column} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={selectedColumns.includes(column)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedColumns([...selectedColumns, column]);
                        } else {
                          setSelectedColumns(
                            selectedColumns.filter((c) => c !== column)
                          );
                        }
                      }}
                      className="w-4 h-4 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <span>{column}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Expand/Collapse Button for Filter Column Selection */}
          <div className="mb-4">
            <button
              className="bg-purple-400 text-white px-4 py-2 rounded-md hover:bg-purple-600 w-full"
              onClick={() =>
                setIsFilterColumnSelectionExpanded(!isFilterColumnSelectionExpanded)
              }
            >
              {isFilterColumnSelectionExpanded
                ? "Collapse Filter Columns"
                : "Select Filter Columns"}
            </button>
          </div>

          {/* Conditional Render for Filter Column Selection */}
          {isFilterColumnSelectionExpanded && (
            <div className="mb-4">
              <h2 className="text-lg font-bold mb-2">Select Filter Columns</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 p-2 rounded">
                {[
                  'base_explore.item_id_descr',
                  'base_explore.po_dt_date',
                  'base_explore.req_id',
                  'base_explore.po_id',
                  'base_explore.vendor_id_name',
                  'base_explore.business_unit_gl',
                  'base_explore.shipto_id',
                  'base_explore.dept_id_descr',
                  'base_explore.vendor_catalog',
                  'base_explore.mfg_catalog'
                ].map((column) => (
                  <label key={column} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={selectedFilterColumns.includes(column)}
                      onChange={(e) => toggleFilterColumn(column, e.target.checked)}
                      className="w-4 h-4 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <span>{column}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Measure Selector */}
          <div className="mb-4">
            <label className="block mb-2">
              <span>Select Measure:</span>
              <select
                value={selectedMeasure}
                onChange={(e) => setSelectedMeasure(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
              >
                <option value="base_explore.po_count">PO Count</option>
                <option value="base_explore.total_spend">Total Spend</option>
                <option value="base_explore.volume">Volume</option>
                <option value="base_explore.po_last_dispatched">Last Dispatched</option>
              </select>
            </label>
          </div>

          {/* Filter Inputs */}
          <div>
            {defaultFilters && defaultFilters.length > 0 ? (
              defaultFilters
                .filter(filter => selectedFilterColumns.includes(filter.dimension))
                .map((filter) => (
                  <div key={filter.name} className="block mb-4">
                    <label className="block mb-2">
                      <span>{filter.title}</span>
                      <input
                        type={filter.type === "field_filter" ? "text" : "date"}
                        placeholder={`Enter ${filter.title}`}
                        value={filters[filter.name] || ""}
                        onChange={(e) =>
                          handleFilterInputChange(filter.name, e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
                      />
                    </label>
                    <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
                      {filter.values.length > 0 ? (
                        filter.values
                          .filter((value: string) =>
                            value
                              .toLowerCase()
                              .includes(
                                filters[filter.name]?.toLowerCase() || ""
                              )
                          )
                          .map((value: string, index: number) => (
                            <div
                              key={index}
                              className="cursor-pointer hover:bg-gray-100 px-2 py-1 rounded"
                              onClick={() =>
                                handleFilterInputChange(
                                  filter.name,
                                  value.split(" (")[0]
                                )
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
        </div>

        {/* Dashboard section (Right Side) */}
        <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 flex-grow overflow-y-auto">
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
//     const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
//     const [loading, setLoading] = useState(true);
//     const [error, setError] = useState<string | null>(null);
//     const [filters, setFilters] = useState<{ [key: string]: string }>({});
//     const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
//     const [selectedMeasure, setSelectedMeasure] = useState<string>("base_explore.po_count");
//     const [selectedFilterValues, setSelectedFilterValues] = useState<{ [key: string]: string[] }>({});
//     const [currentDashboardId, setCurrentDashboardId] = useState<string | null>(null);
//     const [isColumnSelectionExpanded, setIsColumnSelectionExpanded] = useState(false);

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

//     // State for column selection
//     const [selectedColumns, setSelectedColumns] = useState<string[]>(defaultColumns);

//     // Fetch dashboard data from backend
//   const fetchDashboard = async (isUpdate: boolean = false) => {
//     try {
//       setLoading(true);
//       setError(null);

//       // Build query parameters
//       const queryString = new URLSearchParams({
//         measure: selectedMeasure,
//         ...(currentDashboardId ? { dashboard_id: currentDashboardId } : {}),
//         ...Object.entries(filters).reduce((acc, [key, value]) => {
//           if (value.trim()) acc[key] = value;
//           return acc;
//         }, {} as Record<string, string>)
//       });

//       // Append selected columns
//       selectedColumns.forEach(col => {
//         queryString.append("columns", col);
//       });

//       // If Update Dashboard button is clicked
//       if (isUpdate) {
//         queryString.set("dashboard_update", "true");
//       }

//       console.log('Full Query String:', queryString.toString());

//       // Call API route
//       const response = await fetch(`/api/looker/purchase_order?${queryString.toString()}`, {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//       });

//       const data = await response.json();

//       if (response.ok) {
//         setLookerDashboardUrl(data.embedUrl);
//         setDefaultFilters(data.filters);

//         // Only update dashboardId if we created a new one
//         if (data.dashboardId) {
//           setCurrentDashboardId(data.dashboardId);
//         }

//         // Initialize filters state if needed
//         if (!currentDashboardId || isUpdate) {
//           const initialFilters = data.filters.reduce((acc: any, f: any) => {
//             acc[f.name] = "";
//             return acc;
//           }, {});
//           setFilters(initialFilters);
//         }

//         setSelectedFilterValues({});
//       } else {
//         throw new Error(data.error || "Failed to load dashboard.");
//       }
//     } catch (err) {
//       setError(err instanceof Error ? err.message : "Unknown error");
//     } finally {
//       setLoading(false);
//     }
//   };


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


//     return (
//         <div className="min-h-screen bg-gray-100 p-6">
//           {/* Header */}
//           <div className="flex items-center justify-between mb-6">
//             <h1 className="text-2xl font-bold text-blue-700">Purchase Order Dashboard</h1>
//             <Link href="/" className="text-blue-500 hover:underline">
//               Back to Home
//             </Link>
//           </div>
      
//           {/* Split layout with independent scrolling */}
//           <div className="flex gap-4 h-[calc(100vh-80px)] overflow-hidden">
      
//             {/* Filters section (Left Sidebar) */}
//             <div className="w-[300px] bg-white shadow-md rounded-lg border border-gray-200 p-4 flex-shrink-0 overflow-y-auto">
//               <h2 className="text-lg font-semibold mb-4">Filters</h2>
      
//               {/* Summary Section */}
//               <div className="mb-4">
//                 <h2 className="text-lg font-bold mb-2">Summary</h2>
//                 <p className="text-sm">
//                   Filter values selected:
//                   {Object.keys(selectedFilterValues).length > 0 ? (
//                     Object.entries(selectedFilterValues).map(([column, values]) => (
//                       <span key={column}>
//                         {" "}
//                         {values.length > 0 && `${values.join(", ")} for ${column}`}
//                       </span>
//                     ))
//                   ) : (
//                     <span> None</span>
//                   )}
//                 </p>
//               </div>
      
//               {/* Update Buttons */}
//               <div className="mb-4 space-y-2">
//                 <button
//                   onClick={() => fetchDashboard(true)}
//                   className="w-full bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:bg-blue-600"
//                 >
//                   Update Dashboard
//                 </button>
//                 <button
//                   onClick={() => fetchDashboard(false)}
//                   className="w-full bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 focus:outline-none focus:bg-green-600"
//                 >
//                   Apply Filters
//                 </button>
//               </div>
      
//             {/* Expand/Collapse Button for Column Selection */}
//             <div className="mb-4">
//                 <button
//                   className="bg-gray-400 text-white px-4 py-2 rounded-md hover:bg-gray-600 w-full"
//                   onClick={() =>
//                     setIsColumnSelectionExpanded(!isColumnSelectionExpanded)
//                   }
//                 >
//                   {isColumnSelectionExpanded
//                     ? "Collapse Column Selection"
//                     : "Expand Column Selection"}
//                 </button>
//               </div>
      
//               {/* Conditional Render for Column Selection */}
//               {isColumnSelectionExpanded && (
//                 <div className="mb-4">
//                   <h2 className="text-lg font-bold mb-2">Select Columns</h2>
//                   <div className="space-y-2">
//                     {defaultColumns.map((column) => (
//                       <label
//                         key={column}
//                         className="flex items-center space-x-2"
//                       >
//                         <input
//                           type="checkbox"
//                           checked={selectedColumns.includes(column)}
//                           onChange={(e) => {
//                             if (e.target.checked) {
//                               setSelectedColumns([
//                                 ...selectedColumns,
//                                 column,
//                               ]);
//                             } else {
//                               setSelectedColumns(
//                                 selectedColumns.filter((c) => c !== column)
//                               );
//                             }
//                           }}
//                           className="w-4 h-4 border-gray-300 rounded bg-white focus:ring-2 focus:ring-blue-500"
//                         />
//                         <span>{column}</span>
//                       </label>
//                     ))}
//                   </div>
//                 </div>
//               )}
      
//               {/* Measure Selector */}
//               <div className="mb-4">
//                 <label className="block mb-2">
//                   <span>Select Measure:</span>
//                   <select
//                     value={selectedMeasure}
//                     onChange={(e) => setSelectedMeasure(e.target.value)}
//                     className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
//                   >
//                     <option value="base_explore.po_count">base_explore.po_count</option>
//                     <option value="base_explore.total_spend">base_explore.total_spend</option>
//                     <option value="base_explore.volume">base_explore.volume</option>
//                     <option value="base_explore.po_last_dispatched">base_explore.po_last_dispatched</option>
//                   </select>
//                 </label>
//               </div>
      
//               {/* Filter Inputs */}
//               <div>
//                 {defaultFilters && defaultFilters.length > 0 ? (
//                   defaultFilters.map((filter) => (
//                     <div key={filter.name} className="block mb-4">
//                       <label className="block mb-2">
//                         <span>{filter.title}</span>
//                         <input
//                           type={filter.type === "field_filter" ? "text" : "date"}
//                           placeholder={`Enter ${filter.title}`}
//                           value={filters[filter.name] || ""}
//                           onChange={(e) =>
//                             handleFilterInputChange(filter.name, e.target.value)
//                           }
//                           className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
//                         />
//                       </label>
//                       <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
//                         {filter.values.length > 0 ? (
//                           filter.values
//                             .filter((value: string) =>
//                               value
//                                 .toLowerCase()
//                                 .includes(
//                                   filters[filter.name]?.toLowerCase() || ""
//                                 )
//                             )
//                             .map((value: string, index: number) => (
//                               <div
//                                 key={index}
//                                 className="cursor-pointer hover:bg-gray-100 px-2 py-1 rounded"
//                                 onClick={() =>
//                                   handleFilterInputChange(
//                                     filter.name,
//                                     value.split(" (")[0]
//                                   )
//                                 }
//                               >
//                                 {value.trim()}
//                               </div>
//                             ))
//                         ) : (
//                           <p className="text-sm text-gray-500">No values available</p>
//                         )}
//                       </div>
//                     </div>
//                   ))
//                 ) : (
//                   <p className="text-sm text-gray-500">No filters available</p>
//                 )}
//               </div>
//             </div>
      
//             {/* Dashboard section (Right Side) */}
//             <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 flex-grow overflow-y-auto">
//               <h2 className="text-lg font-semibold mb-4">Purchase Orders Dashboard</h2>
//               {loading && <p>Loading dashboard...</p>}
//               {error && <p style={{ color: "red" }}>{error}</p>}
//               {lookerDashboardUrl && (
//                 <div className="mt-4">
//                   <iframe
//                     src={lookerDashboardUrl}
//                     title="Looker Dashboard"
//                     width="100%"
//                     height="800px"
//                     frameBorder="0"
//                     allowFullScreen
//                   />
//                 </div>
//               )}
//             </div>
//           </div>
//         </div>
//       );
// }
