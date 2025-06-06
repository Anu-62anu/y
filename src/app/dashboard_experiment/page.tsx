"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

// Icon for drag handle (you can replace this with an actual icon library like react-icons)
const DragHandleIcon = () => (
  <span className="cursor-move text-gray-500 hover:text-gray-700">☰</span>
);

export default function PurchaseOrderDashboard() {
  const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<{ [key: string]: string }>({});
  const [searchInputs, setSearchInputs] = useState<{ [key: string]: string }>({});
  const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
  const [selectedMeasure, setSelectedMeasure] = useState<string>("base_explore.po_count");
  const [selectedFilterValues, setSelectedFilterValues] = useState<{ [key: string]: string[] }>({});
  const [currentDashboardId, setCurrentDashboardId] = useState<string | null>(null);
  const [isColumnSelectionExpanded, setIsColumnSelectionExpanded] = useState(false);
  const [isFilterColumnSelectionExpanded, setIsFilterColumnSelectionExpanded] = useState(false);
  const [selectedFilterColumns, setSelectedFilterColumns] = useState<string[]>([]);
  const [defaultFilterColumns, setDefaultFilterColumns] = useState<string[]>([]);
  const [dashboardOptions, setDashboardOptions] = useState<{ id: string; title: string }[]>([]);
  const [selectedDashboardId, setSelectedDashboardId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState<boolean>(false);
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [defaultColumns, setDefaultColumns] = useState<string[]>([]);
  const [columnOrder, setColumnOrder] = useState<string[]>([]); // New state for column order

  // Initialize columnOrder when defaultColumns changes
  useEffect(() => {
    if (defaultColumns.length > 0 && columnOrder.length === 0) {
      setColumnOrder(defaultColumns);
    }
  }, [defaultColumns]);

  // Fetch dashboard data from backend (updated to use columnOrder)
  const fetchDashboard = async (
    isUpdate: boolean = false,
    isSave: boolean = false,
    switchDashboard: boolean = false,
    saveWorkStatus: boolean = false
  ) => {
    try {
      setLoading(true);
      setError(null);
      const queryString = new URLSearchParams({
        measure: selectedMeasure,
        ...(currentDashboardId ? { dashboard_id: currentDashboardId } : {}),
        ...Object.entries(filters).reduce((acc, [key, value]) => {
          if (value.trim()) acc[key] = value;
          return acc;
        }, {} as Record<string, string>),
      });

      // Send only selected columns in the order defined by columnOrder
      columnOrder
        .filter((col) => selectedColumns.includes(col))
        .forEach((col) => {
          queryString.append("columns", col);
        });

      selectedFilterColumns.forEach((dim) => {
        queryString.append("filterDimensions", dim);
      });

      if (isUpdate) {
        queryString.set("dashboard_update", "true");
      }
      if (isSave) {
        return;
      }
      if (switchDashboard) {
        queryString.set("switch_dashboard", "true");
        queryString.set("selected_dashboard_id", selectedDashboardId!);
      }
      if (saveWorkStatus) {
        queryString.set("save_work_status", "true");
      }

      const response = await fetch(`/api/looker/voucher_explore?${queryString.toString()}`, {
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

        if (data.default_columns?.length > 0 && defaultColumns.length === 0) {
          setDefaultColumns(data.default_columns);
          setSelectedColumns(data.default_columns);
        }

        if (switchDashboard) {
          setSelectedDashboardId(null);
        }

        if (!currentDashboardId || isUpdate || isSave || switchDashboard) {
          const initialFilters = data.filters.reduce((acc: any, f: any) => {
            acc[f.name] = "";
            return acc;
          }, {});
          setFilters(initialFilters);
          const initialSearchInputs = data.filters.reduce((acc: any, f: any) => {
            acc[f.name] = "";
            return acc;
          }, {});
          setSearchInputs(initialSearchInputs);
        }

        setSelectedFilterValues({});
        if (data.dashboardList && Array.isArray(data.dashboardList)) {
          setDashboardOptions(data.dashboardList);
        }

        if (data.filters.length > 0 && selectedFilterColumns.length === 0) {
          const initialSelected = data.filters.map((f: any) => f.dimension);
          setSelectedFilterColumns(initialSelected);
        }
      } else {
        throw new Error(data.error || "Failed to load dashboard.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
      setLoadingMessage(null);
    }
  };

  // Initial fetch of the dashboard URL and default filters
  useEffect(() => {
    fetchDashboard();
  }, []);

  // Trigger fetch when selectedDashboardId changes
  useEffect(() => {
    if (selectedDashboardId) {
      setLoadingMessage("Dashboard is changing");
      fetchDashboard(false, false, true, false);
    }
  }, [selectedDashboardId]);

  // Handle filter value selection (multiple values)
  const handleFilterValueChange = (filterName: string, value: string, isChecked: boolean) => {
    setSelectedFilterValues((prev) => {
      const currentValues = prev[filterName] || [];
      let updatedValues: string[];
      if (isChecked) {
        updatedValues = [...currentValues, value];
      } else {
        updatedValues = currentValues.filter((v) => v !== value);
      }
      const updatedFilterValues = { ...prev, [filterName]: updatedValues };
      setFilters((prevFilters) => ({
        ...prevFilters,
        [filterName]: updatedValues.join(", "),
      }));
      return updatedFilterValues;
    });
  };

  // Handle search input changes
  const handleSearchInputChange = (filterName: string, value: string) => {
    setSearchInputs((prev) => ({
      ...prev,
      [filterName]: value,
    }));
  };

  // Toggle checkbox for filter columns
  const toggleFilterColumn = (column: string, isChecked: boolean) => {
    if (isChecked) {
      setSelectedFilterColumns([...selectedFilterColumns, column]);
    } else {
      setSelectedFilterColumns(selectedFilterColumns.filter((c) => c !== column));
    }
  };

  // Handle drag-and-drop reordering of columns
  const onDragEnd = (result: any) => {
    if (!result.destination) return;

    const reorderedColumns = Array.from(columnOrder);
    const [removed] = reorderedColumns.splice(result.source.index, 1);
    reorderedColumns.splice(result.destination.index, 0, removed);

    setColumnOrder(reorderedColumns);
  };

  // Toggle between Edit and View modes
  const toggleEditMode = async () => {
    setLoadingMessage("Mode is changing");
    if (editMode) {
      await fetchDashboard(true);
    }
    setEditMode(!editMode);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6 relative">
      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-gray-800 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg">
            <p className="text-lg font-semibold text-gray-700">
              {loadingMessage || "Loading dashboard..."}
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-blue-700">Purchase Order Dashboard</h1>
      </div>

      {/* Mode Toggler and Dashboard Selection - Left Side */}
      <div className="flex items-center mb-4 space-x-4">
        <button
          onClick={toggleEditMode}
          className={`px-4 py-2 rounded-md ${
            editMode ? "bg-green-500 text-white" : "bg-gray-400 text-white"
          }`}
        >
          {editMode ? "View Mode" : "Edit Mode"}
        </button>
        <select
          id="dashboard-select"
          className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
          onChange={(e) => setSelectedDashboardId(e.target.value)}
          value={selectedDashboardId || currentDashboardId || ""}
        >
          <option value="">Choose a dashboard...</option>
          {dashboardOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.title}
            </option>
          ))}
        </select>
      </div>

      {/* Main Content */}
      <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-hidden h-[calc(100vh-120px)]">
        {editMode ? (
          // Edit Mode - Full Width Panel
          <div className="w-full">
            {/* Measure Selector */}
            <div className="mb-4">
              <label className="block mb-2">
                <span>Select Measure:</span>
                <select
                  value={selectedMeasure}
                  onChange={(e) => setSelectedMeasure(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none"
                >
                  <option value="base_explore.po_count">PO Count</option>
                  <option value="base_explore.total_spend">Total Spend</option>
                  <option value="base_explore.volume">Volume</option>
                  <option value="base_explore.po_last_dispatched">Last Dispatched</option>
                </select>
              </label>
            </div>

            {/* Column Selection with Drag-and-Drop */}
            <div className="mb-4">
              <h2 className="text-lg font-bold mb-2">Select Columns for Dashboard</h2>
              <DragDropContext onDragEnd={onDragEnd}>
                <Droppable droppableId="columns">
                  {(provided) => (
                    <div
                      {...provided.droppableProps}
                      ref={provided.innerRef}
                      className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 p-2 rounded"
                    >
                      {columnOrder.map((column, index) => (
                        <Draggable key={column} draggableId={column} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`flex items-center space-x-2 p-1 rounded ${
                                snapshot.isDragging ? "bg-blue-100" : "bg-gray-50"
                              } hover:bg-gray-100`}
                            >
                              <div {...provided.dragHandleProps} className="flex items-center">
                                <DragHandleIcon />
                              </div>
                              <label className="flex items-center space-x-2 w-full">
                                <input
                                  type="checkbox"
                                  checked={selectedColumns.includes(column)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedColumns([...selectedColumns, column]);
                                    } else {
                                      setSelectedColumns(selectedColumns.filter((c) => c !== column));
                                    }
                                  }}
                                  className="w-4 h-4 border-gray-300 rounded focus:ring-blue-500"
                                />
                                <span>{column}</span>
                              </label>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
            </div>

            {/* Filter Column Selection */}
            <div className="mb-4">
              <h2 className="text-lg font-bold mb-2">Select Columns for Filters</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 p-2 rounded">
                {defaultColumns.map((column) => (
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
          </div>
        ) : (
          // View Mode - Two Panels
          <div className="flex gap-4 h-full w-full">
            {/* Left Panel (Filters) */}
            <div className="w-[30%] flex-shrink-0 overflow-y-auto pr-2">
              <h2 className="text-lg font-semibold mb-1">Apply Filters</h2>

              {/* Buttons - Apply Filters and Save Default */}
              <div className="flex space-x-2 mb-4">
                <button
                  onClick={() => {
                    setLoading(true);
                    setLoadingMessage("Applying filters");
                    fetchDashboard(false, false, false, true);
                  }}
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none"
                >
                  Apply Filters
                </button>
                <button
                  onClick={() => {
                    setLoading(true);
                    setLoadingMessage("Saving default filters");
                    fetchDashboard(true, false, false, false);
                  }}
                  className="flex-1 bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none"
                >
                  Save Default
                </button>
              </div>

              {/* Filter Inputs and Multi-select Checkboxes */}
              {defaultFilters &&
                defaultFilters
                  .filter((filter) => selectedFilterColumns.includes(filter.dimension))
                  .map((filter) => {
                    const selectedValues = selectedFilterValues[filter.name] || [];
                    return (
                      <div key={filter.name} className="block mb-4">
                        <label className="block mb-2">
                          <span>{filter.title}</span>
                          <div className="flex items-center space-x-2">
                            <input
                              type={filter.type === "field_filter" ? "text" : "date"}
                              placeholder={`Search ${filter.title}`}
                              value={searchInputs[filter.name] || ""}
                              onChange={(e) => handleSearchInputChange(filter.name, e.target.value)}
                              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none"
                            />
                            {selectedValues.length > 0 && (
                              <button
                                onClick={() => {
                                  setSelectedFilterValues((prev) => ({
                                    ...prev,
                                    [filter.name]: [],
                                  }));
                                  setFilters((prevFilters) => ({
                                    ...prevFilters,
                                    [filter.name]: "",
                                  }));
                                }}
                                className="px-2 py-1 bg-red-500 text-white rounded-md hover:bg-red-600"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </label>
                        <div className="mt-2 text-sm text-gray-600">
                          Selected: {filters[filter.name] || "None"}
                        </div>
                        <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
                          {filter.values.length > 0 ? (
                            filter.values
                              .filter((value: string) =>
                                value.toLowerCase().includes(searchInputs[filter.name]?.toLowerCase() || "")
                              )
                              .map((value: string, index: number) => {
                                const trimmedValue = value.trim().split(" (")[0];
                                return (
                                  <label key={index} className="flex items-center space-x-2 mb-1">
                                    <input
                                      type="checkbox"
                                      checked={selectedValues.includes(trimmedValue)}
                                      onChange={(e) =>
                                        handleFilterValueChange(filter.name, trimmedValue, e.target.checked)
                                      }
                                      className="w-4 h-4 border-gray-300 rounded focus:ring-blue-500"
                                    />
                                    <span>{value.trim()}</span>
                                  </label>
                                );
                              })
                          ) : (
                            <p className="text-sm text-gray-500">No values available</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
            </div>

            {/* Right Panel (Dashboard) */}
            <div className="w-[70%] overflow-y-auto">
              {error && <p style={{ color: "red" }}>{error}</p>}
              {lookerDashboardUrl && (
                <iframe
                  src={lookerDashboardUrl}
                  title="Looker Dashboard"
                  width="100%"
                  height="800px"
                  frameBorder="0"
                  allowFullScreen
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}



// "use client";
// import Link from "next/link";
// import { useEffect, useState } from "react";

// export default function PurchaseOrderDashboard() {
//   const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);
//   const [filters, setFilters] = useState<{ [key: string]: string }>({});
//   const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
//   const [selectedMeasure, setSelectedMeasure] = useState<string>("base_explore.po_count");
//   const [selectedFilterValues, setSelectedFilterValues] = useState<{ [key: string]: string[] }>({});
//   const [currentDashboardId, setCurrentDashboardId] = useState<string | null>(null);
//   const [isColumnSelectionExpanded, setIsColumnSelectionExpanded] = useState(false);
//   const [isFilterColumnSelectionExpanded, setIsFilterColumnSelectionExpanded] = useState(false);
//   const [selectedFilterColumns, setSelectedFilterColumns] = useState<string[]>([]);
//   const [defaultFilterColumns, setDefaultFilterColumns] = useState<string[]>([]);
//   const [dashboardNameInput, setDashboardNameInput] = useState("");
//   const [dashboardOptions, setDashboardOptions] = useState<{ id: string; title: string }[]>([]);
//   const [selectedDashboardId, setSelectedDashboardId] = useState<string | null>(null);
//   const [editMode, setEditMode] = useState<boolean>(false); // New state for modes
//   const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
//   const [defaultColumns, setDefaultColumns] = useState<string[]>([]); // This will come from backend

//   // Fetch dashboard data from backend
//   const fetchDashboard = async (
//     isUpdate: boolean = false,
//     isSave: boolean = false,
//     switchDashboard: boolean = false,
//     saveWorkStatus: boolean = false
//   ) => {
//     try {
//       setLoading(true);
//       setError(null);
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
//       // Append selected filter dimensions
//       selectedFilterColumns.forEach(dim => {
//         queryString.append("filterDimensions", dim);
//       });
//       if (isUpdate) {
//         queryString.set("dashboard_update", "true");
//       }
//       if (isSave) {
//         if (!dashboardNameInput.trim()) {
//           alert("Please enter a valid dashboard name.");
//           return;
//         }
//         queryString.set("dashboard_saved", "true");
//         queryString.set("name", dashboardNameInput);
//       }
//       if (switchDashboard!) {
//         queryString.set("switch_dashboard", "true");
//         queryString.set("selected_dashboard_id", selectedDashboardId!);
//       }
//       if (saveWorkStatus) {
//         queryString.set("save_work_status", "true"); //so that user can save work before switch dashboard
//       }
//       const response = await fetch(`/api/looker/dashboard_experiment?${queryString.toString()}`, {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//       });
//       const data = await response.json();
//       if (response.ok) {
//         setLookerDashboardUrl(data.embedUrl);
//         setDefaultFilters(data.filters || []);
//         if (data.dashboardId) {
//           setCurrentDashboardId(data.dashboardId);
//         }
//         // Set dynamic default columns only once
//         if (data.default_columns?.length > 0 && selectedColumns.length === 0) {
//           setDefaultColumns(data.default_columns);
//           setSelectedColumns(data.default_columns); // Default selection
//         }
//         if (switchDashboard) {
//           setSelectedDashboardId(null); // Clear after switching
//         }
//         if (!currentDashboardId || isUpdate || isSave || switchDashboard) {
//           const initialFilters = data.filters.reduce((acc: any, f: any) => {
//             acc[f.name] = "";
//             return acc;
//           }, {});
//           setFilters(initialFilters);
//         }
//         setSelectedFilterValues({});
//         if (data.dashboardList && Array.isArray(data.dashboardList)) {
//           setDashboardOptions(data.dashboardList);
//         }
//         if (isSave) {
//           setDashboardNameInput(""); // Clear after save
//         }
//         // Set default filter columns only on first load
//         if (data.filters.length > 0 && selectedFilterColumns.length === 0) {
//           const initialSelected = data.filters.map((f: any) => f.dimension);
//           setSelectedFilterColumns(initialSelected);
//         }
//       } else {
//         throw new Error(data.error || "Failed to load dashboard.");
//       }
//     } catch (err) {
//       setError(err instanceof Error ? err.message : "Unknown error");
//     } finally {
//       setLoading(false);
//     }
//   };

//   // Initial fetch of the dashboard URL and default filters
//   useEffect(() => {
//     fetchDashboard();
//   }, []);

//    // Handle dashboard switch
//    useEffect(() => {
//     if (selectedDashboardId) {
//       fetchDashboard(false, false, true, false);
//     }
//   }, [selectedDashboardId]);

  

//   // Handle filter input changes
//   const handleFilterInputChange = (filterName: string, value: string) => {
//     setFilters((prevFilters) => {
//       const updatedFilters = { ...prevFilters, [filterName]: value };
//       const selectedValues = value
//         .split(",")
//         .map((v) => v.trim())
//         .filter((v) => v !== "");
//       setSelectedFilterValues((prevSelectedValues) => ({
//         ...prevSelectedValues,
//         [filterName]: selectedValues,
//       }));
//       return updatedFilters;
//     });
//   };

//   // Toggle checkbox for filter columns
//   const toggleFilterColumn = (column: string, isChecked: boolean) => {
//     if (isChecked) {
//       setSelectedFilterColumns([...selectedFilterColumns, column]);
//     } else {
//       setSelectedFilterColumns(selectedFilterColumns.filter(c => c !== column));
//     }
//   };

//  // Toggle between Edit and View modes
// const toggleEditMode = async () => {
//     if (editMode) {
//       // About to switch to View Mode → First update dashboard
//       await fetchDashboard(true); // isUpdate = true
//     }
//     setEditMode(!editMode);
//   };

//   // Save changes in Edit Mode
//   const saveChanges = async () => {
//     await fetchDashboard(false, true); // Trigger save operation
//   };

//   return (
//     <div className="min-h-screen bg-gray-100 p-6">
//       {/* Header */}
//       <div className="flex items-center justify-between mb-6">
//         <h1 className="text-2xl font-bold text-blue-700">Purchase Order Dashboard</h1>
//       </div>

//       {/* Mode Toggler */}
//       <div className="flex justify-end mb-4">
//         <button
//           onClick={toggleEditMode}
//           className={`px-4 py-2 rounded-md mr-2 ${editMode ? "bg-green-500 text-white" : "bg-gray-400 text-white"}`}
//         >
//           {editMode ? "View Mode" : "Edit Mode"}
//         </button>
//       </div>

//       {/* Main Content */}
//       <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-y-auto h-[calc(100vh-120px)]">
//         {editMode ? (
//           // Edit Mode UI
//           <div>
//             {/* Measure Selector */}
//             <div className="mb-4">
//               <label className="block mb-2">
//                 <span>Select Measure:</span>
//                 <select
//                   value={selectedMeasure}
//                   onChange={(e) => setSelectedMeasure(e.target.value)}
//                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
//                 >
//                   <option value="base_explore.po_count">PO Count</option>
//                   <option value="base_explore.total_spend">Total Spend</option>
//                   <option value="base_explore.volume">Volume</option>
//                   <option value="base_explore.po_last_dispatched">Last Dispatched</option>
//                 </select>
//               </label>
//             </div>

//             {/* Column Selection */}
//             <div className="mb-4">
//               <h2 className="text-lg font-bold mb-2">Select Columns</h2>
//               <div className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 p-2 rounded">
//                 {defaultColumns.map((column) => (
//                   <label key={column} className="flex items-center space-x-2">
//                     <input
//                       type="checkbox"
//                       checked={selectedColumns.includes(column)}
//                       onChange={(e) => {
//                         if (e.target.checked) {
//                           setSelectedColumns([...selectedColumns, column]);
//                         } else {
//                           setSelectedColumns(
//                             selectedColumns.filter((c) => c !== column)
//                           );
//                         }
//                       }}
//                       className="w-4 h-4 border-gray-300 rounded focus:ring-blue-500"
//                     />
//                     <span>{column}</span>
//                   </label>
//                 ))}
//               </div>
//             </div>

//             {/* Filter Column Selection */}
//             <div className="mb-4">
//               <h2 className="text-lg font-bold mb-2">Select Filter Columns</h2>
//               <div className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 p-2 rounded">
//                 {defaultColumns.map((column) => (
//                   <label key={column} className="flex items-center space-x-2">
//                     <input
//                       type="checkbox"
//                       checked={selectedFilterColumns.includes(column)}
//                       onChange={(e) => toggleFilterColumn(column, e.target.checked)}
//                       className="w-4 h-4 border-gray-300 rounded focus:ring-blue-500"
//                     />
//                     <span>{column}</span>
//                   </label>
//                 ))}
//               </div>
//             </div>

//             {/* Filter Inputs */}
//             <div>
//               {defaultFilters && defaultFilters.length > 0 ? (
//                 defaultFilters
//                   .filter(filter => selectedFilterColumns.includes(filter.dimension))
//                   .map((filter) => (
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
//               ) : (
//                 <p className="text-sm text-gray-500">No filters available</p>
//               )}
//             </div>

//             {/* Save Changes Button */}
            
//           </div>
//         ) : (
//           // View Mode UI
//           <div>
//             {loading && <p>Loading dashboard...</p>}
//             {error && <p style={{ color: "red" }}>{error}</p>}
//             {lookerDashboardUrl && (
//               <div className="mt-4">
//                 <iframe
//                   src={lookerDashboardUrl}
//                   title="Looker Dashboard"
//                   width="100%"
//                   height="800px"
//                   frameBorder="0"
//                   allowFullScreen
//                 />
//               </div>
//             )}
//           </div>
//         )}
//       </div>

//       {/* Dashboard Selection Dropdown */}
//       <div className="fixed top-0 right-0 mt-6 mr-6 z-10">
//         <select
//           id="dashboard-select"
//           className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
//           onChange={(e) => {
//             setSelectedDashboardId(e.target.value);
//             fetchDashboard(false, false, true, false); // Switch dashboard
//           }}
//           value={selectedDashboardId || currentDashboardId || ""}
//         >
//           <option value="">Choose a dashboard...</option>
//           {dashboardOptions.map(option => (
//             <option key={option.id} value={option.id}>
//               {option.title}
//             </option>
//           ))}
//         </select>
//       </div>
//     </div>
//   );
// }
