"use client";
import { useState, useEffect } from "react";

export default function ItemDashboard() {
  const [lookerEmbedUrl, setLookerEmbedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
  const [selectedFilterValues, setSelectedFilterValues] = useState<Record<string, string[]>>({});
  const [dashboardNameInput, setDashboardNameInput] = useState("");
  const [dashboardOptions, setDashboardOptions] = useState<{ id: string; title: string }[]>([]);
  const [selectedDashboardToSwitch, setSelectedDashboardToSwitch] = useState<string | null>(null);
  const [currentLookId, setCurrentLookId] = useState<string | null>();

  // Column Selection
  const [isColumnSelectionExpanded, setIsColumnSelectionExpanded] = useState(false);
  const [isFilterColumnSelectionExpanded, setIsFilterColumnSelectionExpanded] = useState(false);
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [selectedFilterColumns, setSelectedFilterColumns] = useState<string[]>([]);
  const [defaultColumns, setDefaultColumns] = useState<string[]>([]);

  // Fetch dashboard data from backend
  const fetchDashboard = async (
    isUpdate: boolean = false,
    isSave: boolean = false,
    switchLook: boolean = false,
    saveWorkStatus: boolean = false
  ) => {
    try {
      setLoading(true);
      setError(null);
      const queryString = new URLSearchParams({
        ...(currentLookId ? { look_id: currentLookId } : {}),
        // measure: selectedMeasure,
        ...Object.entries(filters).reduce((acc, [key, value]) => {
          if (value.trim()) acc[key] = value;
          return acc;
        }, {} as Record<string, string>)
      });

      selectedColumns.forEach(col => queryString.append("columns", col));
      selectedFilterColumns.forEach(dim => queryString.append("filterDimensions", dim));

      if (isUpdate) {
        queryString.set("dashboard_update", "true");
      }

      if (isSave) {
        if (!dashboardNameInput.trim()) {
          alert("Please enter a valid Look name.");
          return;
        }
        queryString.set("dashboard_saved", "true");
        queryString.set("name", dashboardNameInput);
      }

      if (switchLook ) {
        if (!selectedDashboardToSwitch) {
          alert("Please select a Look to switch to.");
          return;
        }
        queryString.set("switch_dashboard", "true");
        queryString.set("selected_dashboard_id", selectedDashboardToSwitch);
      }

      if (saveWorkStatus) {
        queryString.set("save_work_status", "true");
      }

      const response = await fetch(`/api/looker/?${queryString.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Failed to load Look");

      // setLookerEmbedUrl(data.embedUrl);
      setLookerEmbedUrl(`${data.embedUrl}?t=${Date.now()}`);

      setDefaultFilters(data.filters || []);

      if (data.lookId) setCurrentLookId(data.lookId);

      if (data.default_columns?.length > 0 && defaultColumns.length === 0) {
        setDefaultColumns(data.default_columns);
        setSelectedColumns(data.default_columns);
      }

      if (switchLook) {
        setSelectedDashboardToSwitch(null);
      }

      if (!currentLookId || isUpdate || isSave || switchLook) {
        let initialFilters = {};
        
        if (Array.isArray(data.filters)) {
          initialFilters = data.filters.reduce((acc: any, f: any) => {
            acc[f.name] = "";
            return acc;
          }, {});
        } else {
          console.warn("No filters found in response");
          initialFilters = {};
        }
      
        setFilters(initialFilters);
      }

      setSelectedFilterValues({});

      if (data.dashboardList && Array.isArray(data.dashboardList)) {
        setDashboardOptions(data.dashboardList);
      }

      if (isSave) setDashboardNameInput("");

      if (Array.isArray(data.filters) && data.filters.length > 0 && selectedFilterColumns.length === 0) {
        const initialSelected = data.filters.map((f: any) => f.dimension).filter(Boolean);
        setSelectedFilterColumns(initialSelected);
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  // Initial Load
  useEffect(() => {
    fetchDashboard();
  }, []);

  // Handle filter input changes
  const handleFilterInputChange = (filterName: string, value: string) => {
    setFilters(prev => {
      const updated = { ...prev, [filterName]: value };
      const values = value.split(",").map(v => v.trim()).filter((v) => v !== "");
      setSelectedFilterValues(prevVals => ({
        ...prevVals,
        [filterName]: values,
      }));
      return updated;
    });
  };

  // Toggle filter column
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
        <h1 className="text-2xl font-bold text-blue-700">Item Dashboard</h1>
      </div>

      {/* Layout */}
      <div className="flex gap-4 h-[calc(100vh - 80px)] overflow-hidden">
        {/* Left Panel */}
        <div className="w-[350px] bg-white shadow-md rounded-lg border border-gray-200 p-4 flex-shrink-0 overflow-y-auto">
          <h2 className="text-lg font-semibold mb-4">Controls</h2>

          {/* Summary Section */}
          <div className="mb-4">
            <h2 className="text-lg font-bold mb-2">Summary</h2>
            <p className="text-sm">
              Filter columns:{" "}
              {selectedFilterColumns.length > 0 ? selectedFilterColumns.join(", ") : "None"}
            </p>
            <p className="text-sm">
              Filter values:{" "}
              {Object.keys(selectedFilterValues).length > 0 ? (
                Object.entries(selectedFilterValues).map(([col, vals]) => (
                  <span key={col}>{vals.join(", ")} ({col}), </span>
                ))
              ) : (
                "None"
              )}
            </p>
          </div>

          {/* Select Look Dropdown */}
          <div className="mb-4">
            <label htmlFor="look-select" className="block mb-2 font-medium">
              Select Look
            </label>
            <select
              id="look-select"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none"
              onChange={(e) => setSelectedDashboardToSwitch(e.target.value)}
              value={selectedDashboardToSwitch || currentLookId || ""}
            >
              <option value="">Choose a Look...</option>
              {dashboardOptions.map(option => (
                <option key={option.id} value={option.id}>
                  {option.title}
                </option>
              ))}
            </select>
          </div>

          {/* Action Buttons */}
          <div className="mb-4 space-y-2">
            <button
              onClick={() => {
                const proceed = window.confirm("Do you want to save first?");
                fetchDashboard(false, false, true, proceed);
              }}
              className="w-full bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600"
            >
              Switch Look
            </button>
            <button
              onClick={() => fetchDashboard(true, false)}
              className="w-full bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600"
            >
              Update Look
            </button>
            <button
              onClick={() => fetchDashboard(false, false)}
              className="w-full bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600"
            >
              Apply Filters
            </button>
            <button
              onClick={() => fetchDashboard(false, true)}
              className="w-full bg-purple-600 text-white px-4 py-2 rounded-md hover:bg-purple-700"
            >
              Save as Look
            </button>
          </div>

          {/* Input Field for Save As Look */}
          <div className="mb-4">
            <label className="block mb-2">Look Name:</label>
            <input
              type="text"
              placeholder="Enter Look name"
              value={dashboardNameInput}
              onChange={(e) => setDashboardNameInput(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none"
            />
          </div>

          {/* Column Selection */}
          <div className="mb-4">
            <button
              className="bg-gray-400 text-white px-4 py-2 rounded-md hover:bg-gray-600 w-full"
              onClick={() =>
                setIsColumnSelectionExpanded(!isColumnSelectionExpanded)
              }
            >
              {isColumnSelectionExpanded ? "Collapse Column Selection" : "Expand Column Selection"}
            </button>
            {isColumnSelectionExpanded && (
              <div className="mt-2 max-h-60 overflow-y-auto border border-gray-200 p-2 rounded">
                {defaultColumns.map((col) => (
                  <label key={col} className="flex items-center gap-2 my-1">
                    <input
                      type="checkbox"
                      checked={selectedColumns.includes(col)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedColumns([...selectedColumns, col]);
                        } else {
                          setSelectedColumns(selectedColumns.filter(c => c !== col));
                        }
                      }}
                    />
                    <span>{col}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Filter Column Selection */}
          <div className="mb-4">
            <button
              className="bg-purple-400 text-white px-4 py-2 rounded-md hover:bg-purple-600 w-full"
              onClick={() =>
                setIsFilterColumnSelectionExpanded(!isFilterColumnSelectionExpanded)
              }
            >
              {isFilterColumnSelectionExpanded ? "Collapse Filter Columns" : "Select Filter Columns"}
            </button>
            {isFilterColumnSelectionExpanded && (
              <div className="mt-2 max-h-60 overflow-y-auto border border-gray-200 p-2 rounded">
                {defaultColumns.map((col) => (
                  <label key={col} className="flex items-center gap-2 my-1">
                    <input
                      type="checkbox"
                      checked={selectedFilterColumns.includes(col)}
                      onChange={(e) => toggleFilterColumn(col, e.target.checked)}
                    />
                    <span>{col}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          
         {/* Filter Inputs */}
         <div>
         {defaultFilters && Object.keys(defaultFilters).length > 0 ? (
            Object.entries(defaultFilters).map(([dimension, values]) => {
              // Only show if this is a selected filter column
              if (!selectedFilterColumns.includes(dimension)) return null;

              return (
                <div key={dimension} className="block mb-4">
                  <label className="block mb-2">
                    <span>{dimension}</span>
                    <input
                      type="text"
                      placeholder={`Enter ${dimension}`}
                      value={filters[dimension] || ""}
                      onChange={(e) =>
                        handleFilterInputChange(dimension, e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
                    />
                  </label>
                  <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
                    {Array.isArray(values) && values.length > 0 ? (
                      values
                        .filter((value: string) =>
                          value
                            .toLowerCase()
                            .includes(
                              filters[dimension]?.toLowerCase() || ""
                            )
                        )
                        .map((value: string, index: number) => (
                          <div
                            key={index}
                            className="cursor-pointer hover:bg-gray-100 px-2 py-1 rounded"
                            onClick={() =>
                              handleFilterInputChange(
                                dimension,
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
              );
            })
          ) : (
            <p className="text-sm text-gray-500">No filters available</p>
          )}
          </div>
        </div>

        {/* Right Panel: Embedded Look */}
        <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 flex-grow overflow-y-auto">
          <h2 className="text-lg font-semibold mb-4">Embedded Look</h2>
          {loading && <p>Loading Look...</p>}
          {error && <p style={{ color: "red" }}>{error}</p>}
          {lookerEmbedUrl && (
            <iframe
              src={lookerEmbedUrl}
              width="100%"
              height="800px"
              frameBorder="0"
              allowFullScreen
            />
          )}
        </div>
      </div>
    </div>
  );
}

// "use client";
// import { useState } from "react";

// type TopValue = {
//     value: string;
//     count: number;
// };
// type ColumnStatistics = {
//     allValues: TopValue[];
// };

// export default function ItemPage() {
//     const [loading, setLoading] = useState(false);
//     const [error, setError] = useState<string | null>(null);
//     const [response, setResponse] = useState<any>(null);
//     const [iframeKey, setIframeKey] = useState<number>(0);
//     const [lookColumns, setLookColumns] = useState<string[]>([]);
//     const [statsColumns, setStatsColumns] = useState<string[]>([]);
//     const [searchQueries, setSearchQueries] = useState<Record<string, string>>({});
//     const [selectedFilterValues, setSelectedFilterValues] = useState<Record<string, string[]>>({});
//     const [crossFilterEnabled, setCrossFilterEnabled] = useState(true);
//     const [isLookExpanded, setIsLookExpanded] = useState(false);
//     const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);

//     // State for dynamically loaded columns
//     const [dynamicColumns, setDynamicColumns] = useState<string[]>([]);

//     const toggleLookColumn = (column: string) => {
//         if (lookColumns.includes(column)) {
//             setLookColumns(lookColumns.filter((col) => col !== column));
//         } else {
//             setLookColumns([...lookColumns, column]);
//         }
//     };

//     const toggleStatsColumn = (column: string) => {
//         if (statsColumns.includes(column)) {
//             setStatsColumns(statsColumns.filter((col) => col !== column));
//         } else {
//             setStatsColumns([...statsColumns, column]);
//         }
//     };

//     const toggleFilterValue = (columnName: string, value: string) => {
//         const currentValues = selectedFilterValues[columnName] || [];
//         if (currentValues.includes(value)) {
//             setSelectedFilterValues({
//                 ...selectedFilterValues,
//                 [columnName]: currentValues.filter((v) => v !== value),
//             });
//         } else {
//             setSelectedFilterValues({
//                 ...selectedFilterValues,
//                 [columnName]: [...currentValues, value],
//             });
//         }
//     };

//     const fetchData = async () => {
//         setLoading(true);
//         setError(null);
//         try {
//             const filters: Record<string, string> = {
//                 "base_explore.descr60": "-NULL",
//                 "base_explore.fy": ">=2024",
//             };
//             Object.entries(selectedFilterValues).forEach(([columnName, selectedValues]) => {
//                 if (selectedValues.length > 0) {
//                     filters[columnName] = selectedValues.map(String).join(",");
//                 }
//             });

//             const requestBody = {
//                 qid: "Eaul1USSOwzTyCHi1de3dY",
//                 title: "My New Look2",
//                 fields: lookColumns, // This can be empty initially
//                 statsFields: statsColumns,
//                 filters: filters,
//                 crossFilterEnabled: crossFilterEnabled,
//             };

//             const res = await fetch("/api/looker", {
//                 method: "POST",
//                 headers: { "Content-Type": "application/json" },
//                 body: JSON.stringify(requestBody),
//             });

//             const result = await res.json();
//             if (!res.ok) {
//                 throw new Error(result.error || "Failed to create/update Look");
//             }

//             // Dynamically fetch columns from the backend response
//             setDynamicColumns(result.originalFields || []);

//             setResponse(result);
//             setIframeKey((prevKey) => prevKey + 1);
//         } catch (error) {
//             console.error("Error Details:", error);
//             setError(error instanceof Error ? error.message : "Unknown error");
//         } finally {
//             setLoading(false);
//         }
//     };

//     return (
//         <div className="grid grid-cols-12 gap-4 h-screen">
//             {/* Left Side: Controls */}
//             <div
//                 className="col-span-3 p-4 bg-gray-200 overflow-y-auto"
//                 style={{ maxHeight: "calc(100vh - 64px)" }}
//             >
//                 {/* Summary Section */}
//                 <div className="mb-4">
//                     <h2 className="text-lg font-bold mb-2">Summary</h2>
//                     <p className="text-sm">
//                         Columns selected for Look:{" "}
//                         {lookColumns.length > 0 ? lookColumns.join(", ") : "None"}
//                     </p>
//                     <p className="text-sm">
//                         Columns selected for Filters:{" "}
//                         {statsColumns.length > 0 ? statsColumns.join(", ") : "None"}
//                     </p>
//                     <p className="text-sm">
//                         Filter values selected:
//                         {Object.keys(selectedFilterValues).length > 0 ? (
//                             Object.entries(selectedFilterValues).map(([column, values]) => (
//                                 <span key={column}>
//                                     {" "}
//                                     {values.length > 0 && `${values.join(", ")} for ${column}`}
//                                 </span>
//                             ))
//                         ) : (
//                             <span> None</span>
//                         )}
//                     </p>
//                 </div>

//                 {/* Controls */}
//                 <h2 className="text-lg font-bold mb-4">Controls</h2>
//                 {error && <p style={{ color: "red" }}>{error}</p>}
//                 <button
//                     className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-700 mb-4"
//                     onClick={fetchData}
//                     disabled={loading}
//                 >
//                     {loading ? "Updating..." : "Create/Update Look"}
//                 </button>
//                 <div className="flex items-center gap-2 mb-4">
//                     <input
//                         type="checkbox"
//                         checked={crossFilterEnabled}
//                         onChange={() => setCrossFilterEnabled(!crossFilterEnabled)}
//                     />
//                     <label className="font-semibold">Cross Filter Enable</label>
//                 </div>

//                 {/* Column Selection for Look */}
//                 <div className="mb-4">
//                     <button
//                         className="bg-gray-400 text-white px-4 py-2 rounded-md hover:bg-gray-600 w-full"
//                         onClick={() => setIsLookExpanded(!isLookExpanded)}
//                     >
//                         {isLookExpanded ? "Collapse Look Columns" : "Expand Look Columns"}
//                     </button>
//                     {isLookExpanded && (
//                         <div>
//                             <h3 className="text-lg font-semibold mt-2">Select Columns for Look:</h3>
//                             {dynamicColumns.map((column) => (
//                                 <label key={column} className="flex items-center gap-2">
//                                     <input
//                                         type="checkbox"
//                                         checked={lookColumns.includes(column)}
//                                         onChange={() => toggleLookColumn(column)}
//                                     />
//                                     {column}
//                                 </label>
//                             ))}
//                         </div>
//                     )}
//                 </div>

//                 {/* Column Selection for Filters */}
//                 <div className="mb-4">
//                     <button
//                         className="bg-gray-400 text-white px-4 py-2 rounded-md hover:bg-gray-600 w-full"
//                         onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
//                     >
//                         {isFiltersExpanded ? "Collapse Filter Columns" : "Expand Filter Columns"}
//                     </button>
//                     {isFiltersExpanded && (
//                         <div>
//                             <h3 className="text-lg font-semibold mt-2">Select Columns for Filters:</h3>
//                             {dynamicColumns.map((column) => (
//                                 <label key={column} className="flex items-center gap-2">
//                                     <input
//                                         type="checkbox"
//                                         checked={statsColumns.includes(column)}
//                                         onChange={() => toggleStatsColumn(column)}
//                                     />
//                                     {column}
//                                 </label>
//                             ))}
//                         </div>
//                     )}
//                 </div>

//                 {/* Display All Values for Filters Columns */}
//                 {response?.columnStatistics && Object.keys(response.columnStatistics).length > 0 && (
//                     <div>
//                         <h3 className="text-lg font-semibold mt-4">All Values (Scroll to Select):</h3>
//                         {Object.entries(response.columnStatistics).map(([column, data]) => (
//                             <div key={column} className="mb-4">
//                                 <p><strong>{column}:</strong></p>
//                                 <div
//                                     style={{
//                                         height: "120px",
//                                         overflowY: "auto",
//                                         border: "1px solid #ccc",
//                                         padding: "8px",
//                                         borderRadius: "4px",
//                                     }}
//                                 >
//                                     <input
//                                         type="text"
//                                         placeholder="Search..."
//                                         value={searchQueries[column] || ""}
//                                         onChange={(e) => {
//                                             const newQueries = { ...searchQueries };
//                                             newQueries[column] = e.target.value;
//                                             setSearchQueries(newQueries);
//                                         }}
//                                         className="w-full p-2 mb-2 border border-gray-300 rounded"
//                                     />
//                                     <ul className="space-y-1">
//                                         {(data as ColumnStatistics).allValues
//                                             ?.filter(({ value }) =>
//                                                 !searchQueries[column] ||
//                                                 value.toLowerCase().includes(
//                                                     (searchQueries[column] || "").toLowerCase()
//                                                 )
//                                             ).map(({ value, count }, index) => (
//                                                 <li
//                                                     key={index}
//                                                     className="text-sm"
//                                                     style={{ lineHeight: '24px' }}
//                                                 >
//                                                     <label className="flex items-center gap-2">
//                                                         <input
//                                                             type="checkbox"
//                                                             checked={selectedFilterValues[column]?.includes(value) || false}
//                                                             onChange={() => toggleFilterValue(column, value)}
//                                                         />
//                                                         <span className="truncate">{value}</span>
//                                                         <span>({count})</span>
//                                                     </label>
//                                                 </li>
//                                             ))}
//                                     </ul>
//                                 </div>
//                             </div>
//                         ))}
//                     </div>
//                 )}
//             </div>

//             {/* Right Side: Embedded Look */}
//             <div className="col-span-9 p-4">
//                 {response && (
//                     <div>
//                         <p>{response.message}</p>
//                         <p>ID: {response.lookId}</p>
//                         {/* Embed the Look in an iframe with horizontal scrolling */}
//                         <div
//                             className="overflow-x-auto"
//                             style={{ maxHeight: "calc(100vh - 160px)" }}
//                         >
//                             <iframe
//                                 key={iframeKey}
//                                 src={response.embedUrl}
//                                 width="100%"
//                                 height="600px"
//                                 title="Looker Table"
//                                 className="border border-gray-300 w-full"
//                             ></iframe>
//                         </div>
//                     </div>
//                 )}
//             </div>
//         </div>
//     );
// }
