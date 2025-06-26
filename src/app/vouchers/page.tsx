"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

// Icon for drag handle
const DragHandleIcon = () => (
  <span className="cursor-move text-gray-500 hover:text-gray-700">☰</span>
);

// Update/added the EditIcon component definition
const EditIcon = ({ onClick }: { onClick: () => void }) => (
  <span className="cursor-pointer text-blue-500 hover:text-blue-700 ml-2" onClick={onClick}>✎</span>
);

// Update/added the type definition for chatHistory
interface ChatMessage {
  role: string;
  content: string;
  editable?: boolean; // Make editable optional
}

// Helper function to check if a filter is a date field
const isDateFilter = (filterName: string, dimension: string) => {
  return filterName.toLowerCase().includes('date') || 
         filterName.toLowerCase().includes('time') ||
         dimension?.toLowerCase().includes('date') ||
         dimension?.toLowerCase().includes('time');
};

// Helper function to check if a value is a relative date option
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
  const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [rightPanelLoading, setRightPanelLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<{ [key: string]: string }>({});
  const [searchInputs, setSearchInputs] = useState<{ [key: string]: string }>({});
  const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
  const [selectedMeasure, setSelectedMeasure] = useState<string>("base_explore.count");
  const [selectedFilterValues, setSelectedFilterValues] = useState<{ [key: string]: string[] }>({});
  const [currentDashboardId, setSelectedId] = useState<string | null>(null);
  const [isColumnSelectionExpanded, setIsColumnSelectionExpanded] = useState<boolean>(false);
  const [isFilterColumnSelectionExpanded, setIsFilterColumnSelectionExpanded] = useState<boolean>(false);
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
  const [showChat, setShowChat] = useState<boolean>(false);
  const [chatInput, setChatInput] = useState<string>("");
  // const [chatHistory, setChatHistory] = useState<{ role: string; content: string }[]>([]);
  const [poDateSliderValue, setPoDateSliderValue] = useState<number>(2); // default to "Last 1 year"
  const [dateFilterCounts, setDateFilterCounts] = useState<{ [key: string]: { [key: string]: number } }>({});
  const chatInputRef = useRef<HTMLInputElement | null>(null); // updated/added
  const [chatMode, setChatMode] = useState<"fresh" | "cumulative">("fresh"); //updated/added
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]); // updated/added chat History
 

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

  // Initialize filterColumnOrder when defaultColumns changes
  useEffect(() => {
    if (defaultColumns && defaultColumns.length > 0) {
      setFilterColumnOrder(defaultColumns);
    }
  }, [defaultColumns]);

  //updated/added Fetch dashboard data from backend
  const fetchDashboard = async (
    isUpdate: boolean = false,
    isSave: boolean = false,
    switchDashboard: boolean = false,
    saveWorkStatus: boolean = false,
    chatStatus: boolean = false,
    chatInput: string = ""
  ) => {
    try {
      if (saveWorkStatus || (isUpdate && !isSave) || chatStatus) {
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
      if (chatStatus) {
        queryString.set("chat_status", "true");
        queryString.set("chat_input", chatInput);
      }

      const response = await fetch(`/api/looker/vouchers?${queryString.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (response.ok) {
        // Handle chat status response
        if (chatStatus && data.parsedParams) {
          const parsed = data.parsedParams;
          if (parsed.columns) setSelectedColumns(parsed.columns);
          if (parsed.filters) {
            setFilters(parsed.filters);
            const initialFilterValues = Object.entries(parsed.filters).reduce((acc: any, [key, value]) => {
              acc[key] = [value as string];
              return acc;
            }, {});
            setSelectedFilterValues(initialFilterValues);
            setSearchInputs((prev: any) =>
              Object.keys(prev).reduce((acc: any, key) => {
                acc[key] = "";
                return acc;
              }, {})
            );
          }
          if (parsed.filterColumns) setSelectedFilterColumns(parsed.filterColumns);
          if (parsed.measure) setSelectedMeasure(parsed.measure);
        }

        setLookerDashboardUrl(data.embedUrl);
        setDefaultFilters(data.filters || []);
        if (data.date_filter_counts) {
          setDateFilterCounts(data.date_filter_counts);
        }
        if (data.dashboardId) {
          setSelectedId(data.dashboardId);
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

  // updated/added
  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
  
    let updatedChatHistory = [...chatHistory, { role: "user", content: chatInput, editable: true }];
    setChatHistory(updatedChatHistory);
    setLoadingMessage("Processing...");
  
    try {
      const finalInput = chatMode === "cumulative" 
        ? updatedChatHistory.filter(msg => msg.role === "user").map(msg => msg.content).join(" ") 
        : chatInput;
      // Send the finalInput directly to fetchDashboard
      setChatInput(""); // Clear the input field after submission
      await fetchDashboard(false, false, false, false, true, finalInput); // Pass finalInput as an argument
    } catch (err) {
      console.error("Error:", err);
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", content: "Sorry, something went wrong." },
      ]);
    } finally {
      setLoadingMessage(null);
      if (chatInputRef.current) chatInputRef.current.focus();
    }
  };

  // updated/added handleEditChat function for editing previous input
  const handleEditChat = (index: number) => {
    const editedMessage = chatHistory[index].content;
    setChatInput(editedMessage);
    // Use a slight delay to ensure the DOM is updated before focusing
    setTimeout(() => {
      if (chatInputRef.current) {
        chatInputRef.current.focus();
        chatInputRef.current.setSelectionRange(editedMessage.length, editedMessage.length); // Cursor at the end
      } else {
        console.warn("chatInputRef is null, input cannot be focused.");
      }
    }, 0);
  };

  // updated/added handleEraseAll function to clear chat history
  const handleEraseAll = () => {
    setChatHistory([]);
    setChatInput("");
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

  // Handle filter value change with date filter logic
  const handleFilterValueChange = (filterName: string, value: string, isChecked: boolean) => {
    const filter = defaultFilters.find(f => f.name === filterName);
    const isDateField = isDateFilter(filterName, filter?.dimension);
    
    setSelectedFilterValues((prev) => {
      const currentValues = prev[filterName] || [];
      let updatedValues: string[];
      
      if (isDateField && isRelativeDateOption(value)) {
        updatedValues = isChecked ? [value] : [];
      } else {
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
    const [reorderedItem] = reorderedColumns.splice(result.source.index, 1);
    reorderedColumns.splice(result.destination.index, 0, reorderedItem);

    setColumnOrder(reorderedColumns);
  };

  // Handle drag-and-drop for filter columns
  const onFilterDragEnd = (result: any) => {
    if (!result.destination) return;

    const items = Array.from(filterColumnOrder);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    setFilterColumnOrder(items);
  };

  // Toggle between Edit and View modes
  const toggleEditMode = async () => {
    setLoadingMessage("Mode is changing");
    setEditMode(!editMode);
    setLoadingMessage(null);
  };

  // Toggle between Filter view and Chat
  const toggleView = (view: "filters" | "chat") => {
    setShowChat(view === "chat");
    if (view === "chat" && chatInputRef.current) chatInputRef.current.focus();
  };

  // Helper function to get display value for date filters
  const getDisplayValueForDateFilter = (filterName: string, originalValue: string) => {
    const cleanValue = getCleanValue(originalValue);
    const isDateField = isDateFilter(filterName, defaultFilters.find(f => f.name === filterName)?.dimension);
    const isPODate = isPODateFilter(filterName, defaultFilters.find(f => f.name === filterName)?.dimension);
    
    if (isDateField && isRelativeDateOption(cleanValue)) {
      const filterCounts = dateFilterCounts[filterName];
      if (filterCounts && filterCounts[cleanValue] !== undefined) {
        const count = formatCountForDisplay(filterCounts[cleanValue]);
        return `${cleanValue} (${count})`;
      }
      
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
      value: getDisplayValueForDateFilter(filter.name, filters[filter.name] || "None"),
    }));

 // updated/added  In the ChatPanel component, keep the JSX as is
const ChatPanel = () => {
  return (
    <div className="mb-4">
      {/* <h3 className="text-base font-semibold mb-2">Chat</h3> */}
      <div className="mb-2 flex items-center">
        <label className="mr-2">Mode: </label>
        <button
          onClick={() => setChatMode("fresh")}
          className={`px-2 py-1 rounded ${chatMode === "fresh" ? "bg-blue-600 text-white" : "bg-gray-400 text-white hover:bg-gray-500"}`}
        >
          Fresh
        </button>
        <button
          onClick={() => setChatMode("cumulative")}
          className={`px-2 py-1 rounded ml-2 ${chatMode === "cumulative" ? "bg-blue-600 text-white" : "bg-gray-400 text-white hover:bg-gray-500"}`}
        >
          Cumulative
        </button>
        <button
          onClick={handleEraseAll}
          className="px-2 py-1 bg-red-600 text-white rounded-md hover:bg-red-700 ml-2 text-xs"
        >
          Erase All
        </button>
      </div>
      <form onSubmit={handleChatSubmit} className="flex gap-2 mb-2">
        <input
          ref={chatInputRef}
          type="text"
          placeholder="e.g. Show result when invoice date is ..."
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          className="flex-1 p-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          autoFocus
        />
        <button type="submit" className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700">
          Send
        </button>
      </form>
      <div className="max-h-60 overflow-y-auto border border-gray-200 p-2 rounded-md bg-gray-50">
        {chatHistory.length === 0 ? (
          <p className="text-xs text-gray-500">Type a question above...</p>
        ) : (
          chatHistory.map((msg, idx) => (
            <div
              key={idx}
              className={`mb-2 p-2 rounded-md ${msg.role === 'user' ? 'bg-blue-100' : 'bg-gray-200'}`}
            >
              <strong>{msg.role === 'user' ? 'You' : 'Assistant'}:</strong> {msg.content}
              {msg.editable && (
                <EditIcon onClick={() => handleEditChat(idx)} />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      {/* Header */}
      <div className="flex justify-between items-center p-3 bg-white border-b border-gray-200 flex-wrap gap-2">
        <h1 className="text-2xl font-bold text-gray-800 flex-shrink-0">Northwell Syntrelis</h1>
        <div className="flex items-center gap-2 flex-wrap">
          {editMode && (
            <>
              <button
                onClick={() => {
                  setLoading(true);
                  setLoadingMessage("Applying changes...");
                  fetchDashboard(true, false, false, false);
                }}
                className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
              >
                Save
              </button>
              <button
                onClick={() => setShowSaveAsModal(true)}
                className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
              >
                Save As
              </button>
            </>
          )}
          <button
            onClick={toggleEditMode}
            className={`px-3 py-1 rounded-md text-sm ${editMode ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-gray-400 text-white hover:bg-gray-500'}`}
          >
            {editMode ? "View Mode" : "Edit Mode"}
          </button>
          <select
            id="dashboard-select"
            className="p-1 border border-gray-300 rounded-md text-sm min-w-[150px] max-w-[200px]"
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
          <Link href="/" className="text-blue-500 hover:underline text-sm whitespace-nowrap">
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
              className="w-full p-2 border border-gray-300 rounded-md mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowSaveAsModal(false);
                  setNewDashboardTitle("");
                }}
                className="px-4 py-2 bg-gray-400 text-white rounded-md hover:bg-gray-500"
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
      <div className="bg-white rounded-lg border border-gray-200 p-4 overflow-hidden h-[calc(100vh-120px)] shadow-sm">
        {/* Full Screen Loading Overlay */}
        {loading && (
          <div className="fixed inset-0 bg-white bg-opacity-90 flex items-center justify-center z-50">
            <div className="bg-black p-6 rounded-lg">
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
              <label className="text-sm font-semibold">
                <span>Select Measure:</span>
                <select
                  value={selectedMeasure}
                  onChange={(e) => setSelectedMeasure(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md mt-1"
                >
                  <option value="base_explore1.count">Count</option>
                  <option value="base_explore.total_amount">Total Amount</option>
                  <option value="base_explore.total_quantity">Total Quantity</option>
                  <option value="base_explore.total_voucher_line_amount_exclude_freight">Total Voucher Line Amount Exclude Freight</option>
                </select>
              </label>
            </div>

            {/* Column Selection with Drag-and-Drop */}
            <div className="mb-4">
              <h2 className="text-sm font-semibold mb-2">Select Columns for Dashboard</h2>
              <DragDropContext onDragEnd={onDragEnd}>
                <Droppable droppableId="columns">
                  {(provided) => (
                    <div
                      {...provided.droppableProps}
                      ref={provided.innerRef}
                      className="max-h-60 overflow-y-auto border border-gray-200 rounded-md p-2"
                    >
                      {columnOrder.map((column, index) => (
                        <Draggable key={column} draggableId={column} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`flex items-center gap-2 p-1 rounded ${snapshot.isDragging ? 'bg-blue-100' : 'hover:bg-gray-100'}`}
                            >
                              <div {...provided.dragHandleProps} className="cursor-move text-gray-600 hover:text-gray-800">
                                <DragHandleIcon />
                              </div>
                              <label className="flex items-center w-full">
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
                                  className="w-4 h-4"
                                />
                                <span className="ml-2">{column}</span>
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
              <h2 className="text-sm font-semibold mb-2">Select Columns for Filters</h2>
              <DragDropContext onDragEnd={onFilterDragEnd}>
                <Droppable droppableId="filter-columns">
                  {(provided) => (
                    <div
                      {...provided.droppableProps}
                      ref={provided.innerRef}
                      className="max-h-60 overflow-y-auto border border-gray-200 rounded-md p-2"
                    >
                      {filterColumnOrder.map((column, index) => (
                        <Draggable key={column} draggableId={column} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`flex items-center gap-2 p-1 rounded ${snapshot.isDragging ? 'bg-blue-100' : 'hover:bg-gray-100'}`}
                            >
                              <div {...provided.dragHandleProps} className="cursor-move text-gray-600 hover:text-gray-800">
                                <DragHandleIcon />
                              </div>
                              <label className="flex items-center w-full">
                                <input
                                  type="checkbox"
                                  checked={selectedFilterColumns.includes(column)}
                                  onChange={(e) => toggleFilterColumn(column, e.target.checked)}
                                  className="w-4 h-4"
                                />
                                <span className="ml-2">{column}</span>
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
        ) : (
          // View Mode - Two Panels
          <div className="flex gap-4 h-full w-full">
            {/* Left Panel (Filters or Chat) */}
            <div className="w-[30%] overflow-y-auto pr-2">
              {/* Toggle Buttons */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold">{showChat ? "Chat" : "Applied Filters Summary"}</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={() => toggleView("filters")}
                      className={`px-2 py-1 text-xs rounded ${!showChat ? 'bg-blue-600 text-white' : 'bg-gray-400 text-white hover:bg-gray-500'}`}
                    >
                      Filters
                    </button>
                    <button
                      onClick={() => toggleView("chat")}
                      className={`px-2 py-1 text-xs rounded ${showChat ? 'bg-blue-600 text-white' : 'bg-gray-400 text-white hover:bg-gray-500'}`}
                    >
                      Chat
                    </button>
                  </div>
                </div>
                
                {showChat ? (
                  <ChatPanel />
                ) : (
                  <>
                    {filterSummary.length > 0 ? (
                      <div className="text-sm text-gray-600 p-2 border border-gray-200 rounded-md">
                        {filterSummary.map((item, index) => (
                          <div key={index} className="mb-2">
                            <span className="font-medium">{item.title}:</span> {item.value}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">No filters applied.</p>
                    )}
                  </>
                )}
              </div>

              {/* Show Filter Inputs and Buttons only when not in Chat mode */}
              {!showChat && (
                <>
                  {/* Buttons - Apply Filters and Save Default */}
                  <div className="flex gap-2 mb-4">
                    <button
                      onClick={() => {
                        setRightPanelLoading(true);
                        setLoadingMessage("Applying filters");
                        fetchDashboard(false, false, false, true);
                      }}
                      className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                    >
                      Apply Filters
                    </button>
                    <button
                      onClick={() => {
                        setRightPanelLoading(true);
                        setLoadingMessage("Saving default filters");
                        fetchDashboard(true, false, false, false);
                      }}
                      className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                    >
                      Save Default
                    </button>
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
                          <div key={filter.name} className="mb-4">
                            <label className="text-sm font-semibold">
                              <span>{filter.title}</span>
                              
                              {/* Show slider for PO Date filter */}
                              {isPODate && (
                                <div className="mt-3 mb-3">
                                  <div className="flex items-center justify-between text-xs text-gray-600 mb-2">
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
                                    className="w-full h-2 bg-gray-200 rounded appearance-none cursor-pointer"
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
                                <div className="flex items-center gap-2 mt-1">
                                  <input
                                    type={filter.type === "field_filter" ? "text" : "date"}
                                    placeholder={`Search ${filter.title}`}
                                    value={searchInputs[filter.name] || ""}
                                    onChange={(e) => handleSearchInputChange(filter.name, e.target.value)}
                                    className="w-full p-2 border border-gray-300 rounded-md"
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
                                      className="px-2 py-1 bg-red-600 text-white rounded-md hover:bg-red-700 text-xs"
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
                                      if (isPODate) {
                                        setPoDateSliderValue(2);
                                      }
                                    }}
                                    className="px-2 py-1 bg-red-600 text-white rounded-md hover:bg-red-700 text-xs"
                                  >
                                    Clear
                                  </button>
                                </div>
                              )}
                            </label>
                            <div className="text-sm mt-1">
                              Selected: {getDisplayValueForDateFilter(filter.name, filters[filter.name] || "None")}
                            </div>
                            
                            {/* Show radio buttons for PO Date (alongside slider) or normal checkboxes for other filters */}
                            <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2 mt-1">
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
                                      <label key={index} className="flex items-center gap-2 mb-1">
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
                                          className="w-4 h-4"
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
                </>
              )}
            </div>

            {/* Right Panel (Dashboard) */}
            <div className="w-[70%] overflow-y-auto relative">
              {rightPanelLoading && (
                <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center z-50">
                  <div className="bg-black p-6 rounded-lg">
                    <p className="text-lg font-semibold text-white">
                      {loadingMessage || "Loading dashboard..."}
                    </p>
                  </div>
                </div>
              )}
              {error && <p className="text-red-500">{error}</p>}
              {lookerDashboardUrl && (
                <iframe
                  src={lookerDashboardUrl}
                  title="Looker Dashboard"
                  className="w-full h-[800px] border-0"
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
