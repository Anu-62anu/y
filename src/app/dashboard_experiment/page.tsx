"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { getEmbedSDK } from "@looker/embed-sdk";
import './PurchaseOrderDashboard.css';
import '../styling.css';
import { BarChart, Bar, XAxis, YAxis, Tooltip, LabelList, Cell } from 'recharts';
import { useResizer } from '../Resizing';

const IS_EMBED = process.env.NEXT_PUBLIC_EMBED === "true";
console.log('is_embed, ', IS_EMBED, ' embed is ', process.env.NEXT_PUBLIC_EMBED);

// Icon for drag handle (you can replace this with an actual icon library like react-icons)
const DragHandleIcon = () => (
  <span className="cursor-move text-gray-500 hover:text-gray-700">☰</span>
);

// Add this helper function to check if a filter is a date field
const isDateFilter = (filterName: string, dimension: string) => {
  return filterName.toLowerCase().includes('date') || 
         filterName.toLowerCase().includes('time') ||
         dimension?.toLowerCase().includes('date') ||
         dimension?.toLowerCase().includes('time');
};

// Add this helper function to check if a value is a relative date option
const isRelativeDateOption = (value: string) => {
  const relativeDateOptions = ['Last 1 month', 'Last 4 months', 'Last 1 year', 'Last 2 years', 'Last 5 years'];
  return relativeDateOptions.includes(value);
};

// Check if filter is specifically PO Date
const isPODateFilter = (filterName: string, dimension: string) => {
  return filterName.toLowerCase().includes('po') && 
         (filterName.toLowerCase().includes('date') || dimension?.toLowerCase().includes('date'));
};

// Helper function to extract count from value string
const extractCountFromValue = (value: string) => {
  const match = value.match(/\((\d{1,3}(?:,\d{3})*)\)$/);
  return match ? match[1] : null;
};

// Helper function to get clean value without count
const getCleanValue = (value: string) => {
  return value.replace(/\s*\(\d{1,3}(?:,\d{3})*\)$/, '').trim();
};

// Helper function to format count for display
const formatCountForDisplay = (count: number | string) => {
  if (typeof count === 'string') {
    return count;
  }
  return count.toLocaleString();
};

export default function PurchaseOrderDashboard() {
  // Use the resizer hook
  const { leftPanelWidth, setLeftPanelWidth, handleMouseDown } = useResizer({
    initialWidth: 25,
    minWidth: 20,
    maxWidth: 30
  });
  const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rightPanelLoading, setRightPanelLoading] = useState(false);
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
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [filterColumnOrder, setFilterColumnOrder] = useState<string[]>([]);
  const [showSaveAsModal, setShowSaveAsModal] = useState<boolean>(false);
  const [newDashboardTitle, setNewDashboardTitle] = useState<string>("");
  const [aiSummary, setAiSummary] = useState<string>("");
  const [aiSummaryKey, setAiSummaryKey] = useState<number>(0);
  const [showAiSummary, setShowAiSummary] = useState<boolean>(false);
  const [selectedBarLabel, setSelectedBarLabel] = useState<string | null>(null);

  const [dashboardConnection, setDashboardConnection] = useState<any>(null);
  const dashboardRef = useRef<HTMLDivElement>(null);
  const [filterNameMap, setFilterNameMap] = useState<Record<string, string>>({});
  
  // Add state for PO Date slider
  const [poDateSliderValue, setPoDateSliderValue] = useState<number>(2); // default to "Last 1 year"
  
  // Add state for date filter counts
  const [dateFilterCounts, setDateFilterCounts] = useState<{ [key: string]: { [key: string]: number } }>({});
  const [poDateViewMode, setPoDateViewMode] = useState<'text' | 'visual'>('text');
  // Define relative date options
  const relativeDateOptions = [
    'Last 1 month',
    'Last 4 months', 
    'Last 1 year',
    'Last 2 years',
    'Last 5 years'
  ];

  // Initialize columnOrder when defaultColumns changes
  useEffect(() => {
    if (defaultColumns.length > 0 && columnOrder.length === 0) {
      const uniqueColumns = [...new Set(defaultColumns)];
      setColumnOrder(uniqueColumns);
    }
  }, [defaultColumns]);

  useEffect(() => {
  if (defaultColumns.length > 0 && filterColumnOrder.length === 0) {
    const uniqueColumns = [...new Set(defaultColumns)];
    setFilterColumnOrder(uniqueColumns);
  }
}, [defaultColumns]);

  // Fetch dashboard data from backend
  const fetchDashboard = async (
    isUpdate: boolean = false,
    isSave: boolean = false,
    switchDashboard: boolean = false,
    saveWorkStatus: boolean = false
  ) => {
    try {
      if (saveWorkStatus || (isUpdate && !isSave)) {
        setRightPanelLoading(true);
      } else {
        setLoading(true);
      }
      setError(null);
      const queryString = new URLSearchParams({
        measure: selectedMeasure,
        ...(currentDashboardId ? { dashboard_id: currentDashboardId } : {}),
        ...Object.entries(filters).reduce((acc, [key, value]) => {
          if (value.trim()) acc[key] = value;
          return acc;
        }, {} as Record<string, string>),
      });

      columnOrder
        .filter((col) => selectedColumns.includes(col))
        .forEach((col) => {
          queryString.append("columns", col);
        });

      selectedFilterColumns.forEach((dim) => {
        queryString.append("filterDimensions", dim);
      });

      if (isUpdate && !isSave) {
        queryString.set("dashboard_update", "true");
      }
      if (isSave) {
        queryString.set("dashboard_save", "true");
        queryString.set("dashboard_title", newDashboardTitle);
      }
      if (switchDashboard) {
        queryString.set("switch_dashboard", "true");
        queryString.set("selected_dashboard_id", selectedDashboardId!);
      }
      if (saveWorkStatus) {
        queryString.set("save_work_status", "true");
      }

      const response = await fetch(`/api/looker/dashboard_experiment?${queryString.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (response.ok) {
        setLookerDashboardUrl(data.embedUrl);
        setDefaultFilters(data.filters || []);
        setAiSummary(data.ai_summary || "No AI summary available.");
        
        // Handle date filter counts from backend
        if (data.date_filter_counts) {
          setDateFilterCounts(data.date_filter_counts);
        }
        
        if (data.dashboardId) {
          setCurrentDashboardId(data.dashboardId);
        }

        if (data.default_columns?.length > 0 && defaultColumns.length === 0) {
          setDefaultColumns(data.default_columns);
          setSelectedColumns(data.default_columns);
        }

        if (switchDashboard) {
          setSelectedDashboardId(null);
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
          setSelectedFilterValues({});
        }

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
      setRightPanelLoading(false);
      setLoadingMessage(null);
      if (isSave) {
        setShowSaveAsModal(false);
        setNewDashboardTitle("");
      }
    }
  };

  const applyFilters = async () => {
  try {
    setRightPanelLoading(true);
    setLoadingMessage("Applying filters...");
    
    if (!dashboardConnection) {
      console.error("Dashboard connection not established yet!");
      setError("Dashboard is not ready.");
      return;
    }

    // Build filter update using actual filter names (not titles)
    const finalFilters: Record<string, string> = {};
    
    // Use defaultFilters to get the correct filter names that Looker expects
    defaultFilters
      .filter((filter) => selectedFilterColumns.includes(filter.dimension))
      .forEach((filter) => {
        const values = selectedFilterValues[filter.name] || [];
        const filterValue = values.length > 0 ? values.join(", ") : "";
        
        // Use the actual filter name that Looker expects
        finalFilters[filter.name] = filterValue;
        
        console.log(`Setting filter ${filter.name} (${filter.title}) to: ${filterValue}`);
      });

    console.log("Final filters being applied to dashboard:", finalFilters);
    
    // Update the dashboard filters
    await dashboardConnection.updateFilters(finalFilters);
    await dashboardConnection.run(); // force re-run with new filters
    
    console.log("Filters applied successfully to dashboard!");
    
    // Update local state to match what was applied
    setFilters(finalFilters);
    
  } catch (err) {
    console.error("Error applying filters:", err);
    setError("Failed to apply filters.");
  } finally {
    setRightPanelLoading(false);
    setLoadingMessage(null);
  }
};
  const syncFiltersFromDashboard = (dashboardFilters: Record<string, string>) => {
  const updatedFilters: Record<string, string> = {};
  const updatedSelectedFilterValues: Record<string, string[]> = {};
  
  console.log("Syncing filters from dashboard:", dashboardFilters);
  
  // Process the filters received from the dashboard
  Object.entries(dashboardFilters).forEach(([filterName, value]) => {
    updatedFilters[filterName] = value || "";
    updatedSelectedFilterValues[filterName] = value
      ? value.split(",").map((v: string) => v.trim())
      : [];
  });

  // Also ensure all our tracked filters are included
  defaultFilters.forEach((filter) => {
    if (selectedFilterColumns.includes(filter.dimension)) {
      if (!(filter.name in updatedFilters)) {
        updatedFilters[filter.name] = "";
        updatedSelectedFilterValues[filter.name] = [];
      }
    }
  });

  setFilters(updatedFilters);
  setSelectedFilterValues(updatedSelectedFilterValues);
  
  console.log("Updated filters state:", updatedFilters);
  console.log("Updated selected filter values:", updatedSelectedFilterValues);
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

  // Initialize Embed SDK
useEffect(() => {
  // Only embed dashboard when in View Mode
  if (editMode || !lookerDashboardUrl || !currentDashboardId || !dashboardRef.current) return;

  const url = new URL(lookerDashboardUrl);
  const hostUrl = `${url.protocol}//${url.hostname}`;
  console.log("Host URL:", hostUrl);

  const setupConnection = (connection: any) => {
    const runButton = document.querySelector('#run');
    if (runButton) {
      runButton.addEventListener('click', () => {
        connection.asDashboardConnection().run();
      });
    }
  };

  const initEmbedDashboard = async () => {
    try {
      const embedSDK = getEmbedSDK();
      try {
        embedSDK.init(hostUrl);
      } catch (err) {
        console.error("Error initializing Embed SDK:", err);
      }

      // Build applied filters using the actual filter names from defaultFilters
      const appliedFilters: Record<string, string> = {};
      
      defaultFilters
        .filter((filter) => selectedFilterColumns.includes(filter.dimension))
        .forEach((filter) => {
          const filterValue = filters[filter.name];
          if (filterValue && filterValue.trim()) {
            appliedFilters[filter.name] = filterValue;
          }
        });

      console.log("Initializing dashboard with filters:", appliedFilters);

      const connection = await embedSDK
        .createDashboardWithId(currentDashboardId)
        .appendTo('#dashboard')
        .withParams({
          _theme: JSON.stringify({}),
          ...appliedFilters, // Pass the properly named filters
        })
        .withDynamicIFrameHeight()
        .on("dashboard:run:start", () => setRightPanelLoading(true))
        .on("dashboard:run:complete", () => setRightPanelLoading(false))
        .on("dashboard:filters:changed", (event) => {
          console.log("Dashboard filters changed event:", event);
          const dashboardFilters = event?.dashboard?.dashboard_filters || {};
          syncFiltersFromDashboard(dashboardFilters);
        })
        .on("page:properties:changed", ({ height }) => {
          const iframe = dashboardRef.current?.querySelector("iframe") as HTMLIFrameElement | null;
          if (height && height > 100 && iframe) {
            iframe.style.height = `${height}px`;
          }
        })
        .on("dashboard:render:fail", (error: Error) => {
          console.error("Dashboard render failed:", error);
          setError("Failed to render dashboard.");
        })
        .build()
        .connect();

      setDashboardConnection(connection);

      if (connection.getPageType() === 'dashboards') {
        await connection.asDashboardConnection().run();
      }

      setTimeout(() => {
        const iframe = dashboardRef.current?.querySelector("iframe") as HTMLIFrameElement | null;
        if (iframe) {
          iframe.style.setProperty("width", "100%", "important");
          iframe.style.setProperty("min-height", "800px", "important");
          iframe.style.setProperty("height", "800px", "important");
          iframe.style.setProperty("display", "block", "important");
          iframe.style.setProperty("overflow", "hidden", "important");
          iframe.style.setProperty("border", "none", "important");
        }
      }, 1500);

      setupConnection(connection);
    } catch (err) {
      console.error("Error connecting to dashboard:", err);
      setError("Failed to connect to dashboard.");
    }
  };

  // Clear previous dashboard
  if (dashboardRef.current) dashboardRef.current.innerHTML = "";

  initEmbedDashboard();

  return () => {
    if (dashboardConnection && dashboardConnection._connection) {
      console.log("Disconnecting previous dashboard connection.");
      dashboardConnection._connection.disconnect();
    }
    setDashboardConnection(null);
  };
}, [lookerDashboardUrl, currentDashboardId, editMode, defaultFilters, selectedFilterColumns]);


  // Modified handleFilterValueChange function with date filter logic
  const handleFilterValueChange = (filterName: string, value: string, isChecked: boolean) => {
    const filter = defaultFilters.find(f => f.name === filterName);
    const isDateField = isDateFilter(filterName, filter?.dimension);
    
    setSelectedFilterValues((prev) => {
      const currentValues = prev[filterName] || [];
      let updatedValues: string[];
      
      if (isDateField && isRelativeDateOption(value)) {
        // For relative date options, only allow single selection
        updatedValues = isChecked ? [value] : [];
      } else {
        // For other filters, allow multiple selection as before
        if (isChecked) {
          updatedValues = [...currentValues, value];
        } else {
          updatedValues = currentValues.filter((v) => v !== value);
        }
      }
      
      const updatedFilterValues = { ...prev, [filterName]: updatedValues };
      setFilters((prevFilters) => ({
        ...prevFilters,
        [filterName]: updatedValues.join(", "),
      }));
      return updatedFilterValues;
    });
  };

  // Handle PO Date slider change
  const handlePODateSliderChange = (filterName: string, sliderIndex: number) => {
    const value = relativeDateOptions[sliderIndex];
    setPoDateSliderValue(sliderIndex);
    handleFilterValueChange(filterName, value, true);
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

  // Handle drag-and-drop reordering of filter columns
  const onFilterDragEnd = (result: any) => {
  if (!result.destination) return;
  const reorderedColumns = Array.from(filterColumnOrder);
  const [removed] = reorderedColumns.splice(result.source.index, 1);
  reorderedColumns.splice(result.destination.index, 0, removed);
  setFilterColumnOrder(reorderedColumns);
};

  // Toggle between Edit and View modes
  const toggleEditMode = async () => {
    setLoadingMessage("Mode is changing");
    setEditMode(!editMode);
    setLoadingMessage(null);
  };

  // Toggle between Filter view and AI Summary
  const toggleView = (view: "filters" | "aiSummary") => {
    setShowAiSummary(view === "aiSummary");
  };


  // Toggle between Filter view and AI Summary
  const toggleAiSummary = () => {
    setShowAiSummary(!showAiSummary);
  };

  // Helper function to get display value with count for date filters
  const getDisplayValueForDateFilter = (filterName: string, originalValue: string) => {
    const cleanValue = getCleanValue(originalValue);
    const isDateField = isDateFilter(filterName, defaultFilters.find(f => f.name === filterName)?.dimension);
    const isPODate = isPODateFilter(filterName, defaultFilters.find(f => f.name === filterName)?.dimension);
    
    if (isDateField && isRelativeDateOption(cleanValue)) {
      // Check if we have count data for this filter and value
      const filterCounts = dateFilterCounts[filterName];
      if (filterCounts && filterCounts[cleanValue] !== undefined) {
        const count = formatCountForDisplay(filterCounts[cleanValue]);
        return `${cleanValue} (${count})`;
      }
      
      // Fallback: try to extract count from original value
      const existingCount = extractCountFromValue(originalValue);
      if (existingCount) {
        return `${cleanValue} (${existingCount})`;
      }
    }
    
    return originalValue;
  };

  // Compute filter summary for the left panel
  const filterSummary = defaultFilters
    .filter((filter) => selectedFilterColumns.includes(filter.dimension) && filters[filter.name])
    .map((filter) => ({
      title: filter.title,
      value: filters[filter.name] || "None",
    }));

  // Format AI summary to preserve line breaks and list formatting
  const formatAiSummary = (summary: string) => {
    // Match:
    // - Numbers with commas (e.g., 15,210)
    // - Words that look like proper nouns before numbers (e.g., "Cardinal Health 209 Inc")
    const boldPatterns = [
      /\b(\d{1,3}(?:,\d{3})*)\b/g, // Numbers with commas
      /\b([A-Z][a-z]+(?:\s+[A-Z][a-z\.]+)+)(?=\s*\d)/g, // Proper noun phrases before numbers
    ];
  
    return summary.split('\n').map((line, index) => {
      let formattedLine = line;
  
      // Apply bold to matched patterns
      boldPatterns.forEach(pattern => {
        formattedLine = formattedLine.replace(pattern, '<strong>$1</strong>');
      });
  
      // Handle bullets
      if (formattedLine.startsWith('* ')) {
        formattedLine = formattedLine.replace('* ', '');
        return (
          <li
            key={index}
            className="ml-4 list-disc"
            dangerouslySetInnerHTML={{ __html: formattedLine }}
          />
        );
      }
  
      return formattedLine.trim() ? (
        <p
          key={index}
          className="mb-2"
          dangerouslySetInnerHTML={{ __html: formattedLine }}
        />
      ) : null;
    });
  };
  
  return (
    <div className="min-h-screen bg-gray-100 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="header-left">
        <h1 className="header-title">Northwell Syntrelis</h1>
        <span className={`mode-badge ${IS_EMBED ? 'embed' : 'non-embed'}`}>
          {IS_EMBED ? 'EMBED MODE' : 'NON-EMBED MODE'}
        </span>
      </div>
        
        <div className="flex items-center space-x-4">
          {editMode && (
            <>
              <button
                onClick={() => {
                  setLoading(true);
                  setLoadingMessage("Applying changes...");
                  fetchDashboard(true, false, false, false);
                }}
                className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none"
              >
                Save
              </button>
              <button
                onClick={() => setShowSaveAsModal(true)}
                className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none"
              >
                Save As
              </button>
            </>
          )}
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
          <Link href="/" className="text-blue-500 hover:underline">
            Back to Home
          </Link>
        </div>
      </div>

      {/* Save As Modal */}
      {showSaveAsModal && (
        <div className="fixed inset-0 bg-gray-800 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-96">
            <h2 className="text-lg font-bold mb-4">Save Dashboard As</h2>
            <input
              type="text"
              placeholder="Enter dashboard title"
              value={newDashboardTitle}
              onChange={(e) => setNewDashboardTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none mb-4"
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => {
                  setShowSaveAsModal(false);
                  setNewDashboardTitle("");
                }}
                className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (newDashboardTitle.trim()) {
                    setLoading(true);
                    setLoadingMessage("Saving new dashboard...");
                    fetchDashboard(false, true, false, false);
                  }
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                disabled={!newDashboardTitle.trim()}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="bg-white shadow-md rounded-lg border border-gray-200 p-4 overflow-hidden h-[calc(100vh-120px)]">
        {/* Full Screen Loading Overlay */}
        {loading && (
          <div className="fixed inset-0 bg-white bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-black p-6 rounded-lg shadow-lg">
              <p className="text-lg font-semibold text-white">
                {loadingMessage || "Loading dashboard..."}
              </p>
            </div>
          </div>
        )}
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
            
            <div className="flex gap-6">
              {/* Column Selection with Drag-and-Drop */}
              <div className="mb-4 flex-1">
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
              <div className="mb-4 flex-1">
                <h2 className="text-lg font-bold mb-2">Select Columns for Filters</h2>
                <DragDropContext onDragEnd={onFilterDragEnd}>
                  <Droppable droppableId="filter-columns">
                    {(provided) => (
                      <div
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                        className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 p-2 rounded"
                      >
                        {filterColumnOrder.map((column, index) => (
                          <Draggable key={column} draggableId={`filter-${column}`} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                className={`flex items-center space-x-2 p-1 rounded ${
                                  snapshot.isDragging ? "bg-green-100" : "bg-gray-50"
                                } hover:bg-gray-100`}
                              >
                                <div {...provided.dragHandleProps} className="flex items-center">
                                  <DragHandleIcon />
                                </div>
                                <label className="flex items-center space-x-2 w-full">
                                  <input
                                    type="checkbox"
                                    checked={selectedFilterColumns.includes(column)}
                                    onChange={(e) => toggleFilterColumn(column, e.target.checked)}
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
            </div>
          </div>
        ) : (
          // View Mode - Two Panels
          <div className="panel-container">
            {/* Left Panel (Filters or AI Summary) */}
            <div className="left-panel" style={{ width: `${leftPanelWidth}%` }}>
              {/* Toggle Buttons */}
              <div className="filter-section">
                <div className="filter-header">
                  <h3 className="filter-title">
                    {showAiSummary ? "AI Summary" : "Applied Filters Summary"}
                  </h3>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => toggleView("filters")}
                      className={`button button-small ${
                        !showAiSummary ? "button-primary" : "button-secondary"
                      }`}
                    >
                      Filters
                    </button>
                    <button
                      onClick={() => toggleView("aiSummary")}
                      className={`button button-small ${
                        showAiSummary ? "button-primary" : "button-secondary"
                      }`}
                    >
                      AI Summary
                    </button>
                  </div>
                </div>
                
                {showAiSummary ? (
                  <div
                    key={aiSummaryKey}
                    className="summary-container"
                  >
                    {/* Dashboard Title */}
                    <h4 className="summary-title">
                      Dashboard: {dashboardOptions.find(opt => opt.id === currentDashboardId)?.title || "Untitled Dashboard"}
                    </h4>
                    {/* Applied Filters */}
                    {defaultFilters
                      .filter((filter) => selectedFilterColumns.includes(filter.dimension) && filters[filter.name])
                      .map((filter, index) => (
                        <div key={index} className="summary-item">
                          <span className="summary-label">{filter.title}:</span> 
                          {getDisplayValueForDateFilter(filter.name, filters[filter.name] || "None")}
                        </div>
                      ))}
                    {/* AI Summary Content */}
                    {formatAiSummary(aiSummary)}
                  </div>
                ) : (
                  <>
                    {filterSummary.length > 0 ? (
                      <ul className="text-sm text-gray-600 space-y-1">
                        {filterSummary.map((item, index) => (
                          <li key={index}>
                            <span className="font-medium">{item.title}:</span> {item.value}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-gray-500">No filters applied.</p>
                    )}
                  </>
                )}
              </div>

              {/* Show Filter Inputs and Buttons only when not in AI Summary mode */}
              {!showAiSummary && (
                <>
                  {/* Buttons - Apply Filters and Save Default */}
                  <div className="filter-actions-sticky">
                    <div className="flex space-x-2 mb-4">
                      <button
                        onClick={
                            IS_EMBED
                              ? applyFilters
                              : () => {
                                  setRightPanelLoading(true);
                                  setLoadingMessage("Applying filters");
                                  fetchDashboard(false, false, false, true);
                                }
                          }
                        className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none"
                      >
                        Apply Filters
                      </button>
                      <button
                        onClick={() => {
                          setRightPanelLoading(true);
                          setLoadingMessage("Saving default filters");
                          fetchDashboard(true, false, false, false);
                        }}
                        className="flex-1 bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none"
                      >
                        Save Default
                      </button>
                    </div>
                  </div>
                  {/* Filter Inputs and Multi-select Checkboxes with Enhanced Date Handling and Slider */}
                  {defaultFilters &&
                    defaultFilters
                      .filter((filter) => selectedFilterColumns.includes(filter.dimension))
                      .map((filter) => {
                        const selectedValues = selectedFilterValues[filter.name] || [];
                        const isDateField = isDateFilter(filter.name, filter.dimension);
                        const isPODate = isPODateFilter(filter.name, filter.dimension);
                        
                        return (
                          <div key={filter.name} className="block mb-4">
                            <label className="block mb-2">
                              <span>{filter.title}</span>
                              
                              {/* Show slider for PO Date filter */}
                              {isPODate && (
                                <div className="mt-3 mb-3">
                                  <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
                                    <span>1 month</span>
                                    <span className="font-medium">Selected: {relativeDateOptions[poDateSliderValue]}</span>
                                    <span>5 years</span>
                                  </div>
                                  <input
                                    type="range"
                                    min="0"
                                    max="4"
                                    step="1"
                                    value={poDateSliderValue}
                                    onChange={(e) => handlePODateSliderChange(filter.name, Number(e.target.value))}
                                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                                    style={{
                                      background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${(poDateSliderValue / 4) * 100}%, #d1d5db ${(poDateSliderValue / 4) * 100}%, #d1d5db 100%)`
                                    }}
                                  />
                                  <div className="flex justify-between text-xs text-gray-500 mt-1">
                                    <span>1M</span>
                                    <span>4M</span>
                                    <span>1Y</span>
                                    <span>2Y</span>
                                    <span>5Y</span>
                                  </div>
                                </div>
                              )}
                              
                              {!isDateField && (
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
                              )}
                              {isDateField && selectedValues.length > 0 && (
                                <div className="flex items-center justify-end mt-2">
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
                                      // Reset slider to default position for PO Date
                                      if (isPODate) {
                                        setPoDateSliderValue(2);
                                      }
                                    }}
                                    className="px-2 py-1 bg-red-500 text-white rounded-md hover:bg-red-600"
                                  >
                                    Clear
                                  </button>
                                </div>
                              )}
                            </label>
                            <div className="mt-2 text-sm text-gray-600">
                              Selected: {filters[filter.name] || "None"}
                            </div>
                            
                            {/* Show radio buttons for PO Date (alongside slider) or normal checkboxes for other filters */}
                            {isPODate && (
                            <div className="mb-2 text-right">
                              <button
                                onClick={() => setPoDateViewMode(poDateViewMode === 'text' ? 'visual' : 'text')}
                                className="text-sm px-2 py-1 border rounded bg-white hover:bg-gray-100"
                              >
                                {poDateViewMode === 'text' ? 'Show Visualization' : 'Show Text Format'}
                              </button>
                            </div>
                          )}

                             {poDateViewMode === 'visual' && isPODate ? (
                              <BarChart                             
                                width={450}
                                height={300}
                                data={Object.entries(dateFilterCounts[filter.name] || {}).map(([label, count]) => ({
                                  label,
                                  count
                                }))}
                                margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                                onClick={(data) => {
                                  if (data && data.activeLabel) {
                                    const clickedLabel = data.activeLabel;
                                    const sliderIndex = relativeDateOptions.indexOf(clickedLabel);
                                    if (sliderIndex !== -1) {
                                      // Update slider position
                                      setPoDateSliderValue(sliderIndex);
                                      setSelectedBarLabel(clickedLabel); // <-- Highlight selection
                                      // Apply the filter
                                      handleFilterValueChange(filter.name, clickedLabel, true);
                                    }
                                  }
                                }}
                              >
                                <XAxis dataKey="label" angle={-25} textAnchor="end" interval={0} height={60} />
                                <YAxis />
                                <Tooltip />
                                <Bar dataKey="count" style={{ cursor: 'pointer' }}>
                                  {Object.entries(dateFilterCounts[filter.name] || {}).map(([label], index) => (
                                    <Cell
                                      key={`cell-${index}`}
                                      fill={label === selectedBarLabel ? '#0f766e' : '#3b82f6'} // teal if selected, else blue
                                    />
                                  ))}
                                  <LabelList
                                    dataKey="count"
                                    position="top"
                                    content={({ value, x, y, width }) => {
                                      const display = typeof value === 'number' ? value.toLocaleString() : '';
                                      const xPos = Number(x) + Number(width) / 2;
                                      const yPos = Number(y) - 8;

                                      return (
                                        <text
                                          x={xPos}
                                          y={yPos}
                                          textAnchor="middle"
                                          fill="#000"
                                          fontSize={12}
                                        >
                                          {display}
                                        </text>
                                      );
                                    }}
                                  />
                                </Bar>

                              </BarChart>

                            ) : (
                              <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
                                {filter.values.length > 0 ? (
                                  filter.values
                                    .filter((value: string) => {
                                      if (isDateField) return true;
                                      return value.toLowerCase().includes(searchInputs[filter.name]?.toLowerCase() || "");
                                    })
                                    .map((value: string, index: number) => {
                                      const trimmedValue = value.trim().split(" (")[0];
                                      const inputType = isDateField && isRelativeDateOption(trimmedValue) ? "radio" : "checkbox";
                                      return (
                                        <label key={index} className="flex items-center space-x-2 mb-1">
                                          <input
                                            type={inputType}
                                            name={isDateField ? `date-${filter.name}` : undefined}
                                            checked={selectedValues.includes(trimmedValue)}
                                            onChange={(e) => {
                                              handleFilterValueChange(filter.name, trimmedValue, e.target.checked);
                                              if (isPODate && isRelativeDateOption(trimmedValue)) {
                                                const sliderIndex = relativeDateOptions.indexOf(trimmedValue);
                                                if (sliderIndex !== -1) {
                                                  setPoDateSliderValue(sliderIndex);
                                                }
                                              }
                                            }}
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
                            )}

                          </div>
                        );
                      })}
                </>
              )}
            </div>

            <div
              className="panel-divider"
              onMouseDown={handleMouseDown}
              title="Drag to resize panels"
            >
              <div className="panel-divider-handle"></div>
            </div>
 
            {/* Right Panel (Dashboard) */}
            <div className="right-panel" style={{ width: `${100 - leftPanelWidth}%`}}>
              {rightPanelLoading && (
                <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center z-50">
                  <div className="bg-black p-6 rounded-lg shadow-lg">
                    <p className="text-lg font-semibold text-white">
                      {loadingMessage || "Loading dashboard..."}
                    </p>
                  </div>
                </div>
              )}
              {error && <p style={{ color: "red" }}>{error}</p>}
              {IS_EMBED ? (
            <div
              id="dashboard"
              ref={dashboardRef}
              className="w-full border border-gray-300 rounded-md"
              style={{ height: "100%", minHeight: "600px" }}
            />
          ) : (
            lookerDashboardUrl && (
              <iframe
                src={lookerDashboardUrl}
                title="Looker Dashboard"
                className="dashboard-iframe"
                frameBorder="0"
                allowFullScreen
              />)
            )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
