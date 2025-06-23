"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import './PurchaseOrderDashboard.css';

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
  const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [rightPanelLoading, setRightPanelLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<{ [key: string]: string }>({});
  const [searchInputs, setSearchInputs] = useState<{ [key: string]: string }>({});
  const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
  const [selectedMeasure, setSelectedMeasure] = useState<string>("base_explore.po_count");
  const [selectedFilterValues, setSelectedFilterValues] = useState<{ [key: string]: string[] }>({});
  const [currentDashboardId, setCurrentDashboardId] = useState<string | null>(null);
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
  const [showSaveAsModal, setShowSaveAsModal] = useState<boolean>(false);
  const [newDashboardTitle, setNewDashboardTitle] = useState<string>("");
  const [aiSummary, setAiSummary] = useState<string>("");
  const [aiSummaryKey, setAiSummaryKey] = useState<number>(0); // State for forcing AI Summary re-render
  const [showAiSummary, setShowAiSummary] = useState<boolean>(false);
  const [showChat, setShowChat] = useState<boolean>(false);
  const [chatInput, setChatInput] = useState<string>("");
  const [chatHistory, setChatHistory] = useState<{ role: string; content: string }[]>([]);
  const chatInputRef = useRef<HTMLInputElement>(null);
  
  // Add state for PO Date slider
  const [poDateSliderValue, setPoDateSliderValue] = useState<number>(2); // default to "Last 1 year"
  
  // Add state for date filter counts
  const [dateFilterCounts, setDateFilterCounts] = useState<{ [key: string]: { [key: string]: number } }>({});
  const [filterColumnOrder, setFilterColumnOrder] = useState(defaultColumns || []);
  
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

  // Add this useEffect to initialize filterColumnOrder when defaultColumns changes
  useEffect(() => {
    if (defaultColumns && defaultColumns.length > 0) {
      setFilterColumnOrder(defaultColumns);
    }
  }, [defaultColumns]);

  // Fetch dashboard data from backend
  const fetchDashboard = async (
    isUpdate: boolean = false,
    isSave: boolean = false,
    switchDashboard: boolean = false,
    saveWorkStatus: boolean = false,
    chatStatus: boolean = false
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

      const response = await fetch(`/api/looker/dashboard_experiment?${queryString.toString()}`, {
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
        setAiSummary(data.ai_summary || "No AI summary available.");
        setAiSummaryKey((prev) => prev + 1); // Increment key to force AI Summary re-render
        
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

  // Handle Chat Submit
  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    setChatHistory((prev) => [...prev, { role: "user", content: chatInput }]);
    setLoadingMessage("Processing...");

    try {
      await fetchDashboard(false, false, false, false, true);
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", content: "Dashboard updated based on your query." },
      ]);
    } catch (err) {
      console.error("Error:", err);
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", content: "Sorry, something went wrong." },
      ]);
    } finally {
      setLoadingMessage(null);
      setChatInput("");
      if (chatInputRef.current) chatInputRef.current.focus();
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

  // Add this function to handle drag and drop for filter columns
  const onFilterDragEnd = (result: any) => {
    if (!result.destination) {
      return;
    }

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

  // Toggle between Filter view, AI Summary, and Chat
  const toggleView = (view: "filters" | "aiSummary" | "chat") => {
    setShowAiSummary(view === "aiSummary");
    setShowChat(view === "chat");
    if (view === "chat" && chatInputRef.current) chatInputRef.current.focus();
  };

  // Legacy toggle function for backward compatibility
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

  // Chat Panel Component
  const ChatPanel = () => {
  return (
    <div className="chat-panel">
      <h3 className="chat-title">Chat</h3>
      <form onSubmit={handleChatSubmit} className="chat-form">
        <input
          ref={chatInputRef}
          type="text"
          placeholder="e.g. Show POs from last year"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          className="chat-input"
          autoFocus
        />
        <button type="submit" className="chat-send-btn">
          Send
        </button>
      </form>
      <div className="chat-history-box">
        {chatHistory.length === 0 ? (
          <p className="chat-placeholder">Type a question above...</p>
        ) : (
          chatHistory.map((msg, idx) => (
            <div
              key={idx}
              className={`chat-message ${
                msg.role === 'user' ? 'chat-user' : 'chat-assistant'
              }`}
            >
              <strong>{msg.role === 'user' ? 'You' : 'Assistant'}:</strong> {msg.content}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

return (
  <div className="min-h-screen">
    {/* Header */}
    <div className="header-container">
      <h1 className="header-title">Northwell Syntrelis</h1>
      <div className="header-actions">
        {editMode && (
          <>
            <button
              onClick={() => {
                setLoading(true);
                setLoadingMessage("Applying changes...");
                fetchDashboard(true, false, false, false);
              }}
              className="button button-compact"
            >
              Save
            </button>
            <button
              onClick={() => setShowSaveAsModal(true)}
              className="button button-compact"
            >
              Save As
            </button>
          </>
        )}
        <button
          onClick={toggleEditMode}
          className={`button button-compact ${
            editMode ? "button-success" : "button-secondary"
          }`}
        >
          {editMode ? "View Mode" : "Edit Mode"}
        </button>
        <select
          id="dashboard-select"
          className="filter-input filter-input-compact"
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
        <Link href="/" className="text-blue-500 hover:underline whitespace-nowrap">
          Back to Home
        </Link>
      </div>
    </div>

    {/* Save As Modal */}
    {showSaveAsModal && (
      <div className="modal-overlay">
        <div className="modal-content">
          <h2 className="modal-header">Save Dashboard As</h2>
          <input
            type="text"
            placeholder="Enter dashboard title"
            value={newDashboardTitle}
            onChange={(e) => setNewDashboardTitle(e.target.value)}
            className="filter-input"
          />
          <div className="modal-footer">
            <button
              onClick={() => {
                setShowSaveAsModal(false);
                setNewDashboardTitle("");
              }}
              className="button button-secondary"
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
              className="button"
              disabled={!newDashboardTitle.trim()}
            >
              Save
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Main Content */}
    <div className="main-content">
      {/* Full Screen Loading Overlay */}
      {loading && (
        <div className="loading-overlay">
          <div className="loading-content">
            <p className="loading-message">
              {loadingMessage || "Loading dashboard..."}
            </p>
          </div>
        </div>
      )}
      
      {editMode ? (
        // Edit Mode - Full Width Panel
        <div className="w-full">
          {/* Measure Selector */}
          <div className="filter-section">
            <label className="filter-title">
              <span>Select Measure:</span>
              <select
                value={selectedMeasure}
                onChange={(e) => setSelectedMeasure(e.target.value)}
                className="filter-input"
              >
                <option value="base_explore.po_count">PO Count</option>
                <option value="base_explore.total_spend">Total Spend</option>
                <option value="base_explore.volume">Volume</option>
                <option value="base_explore.po_last_dispatched">Last Dispatched</option>
              </select>
            </label>
          </div>

          {/* Column Selection with Drag-and-Drop */}
          <div className="filter-section">
            <h2 className="filter-title">Select Columns for Dashboard</h2>
            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable droppableId="columns">
                {(provided) => (
                  <div
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className="drag-drop-container"
                  >
                    {columnOrder.map((column, index) => (
                      <Draggable key={column} draggableId={column} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={`draggable-item ${
                              snapshot.isDragging ? "draggable-item-dragging" : ""
                            }`}
                          >
                            <div {...provided.dragHandleProps} className="drag-handle">
                              <DragHandleIcon />
                            </div>
                            <label className="filter-value-item w-full">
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
          <div className="filter-section">
            <h2 className="filter-title">Select Columns for Filters</h2>
            <DragDropContext onDragEnd={onFilterDragEnd}>
              <Droppable droppableId="filter-columns">
                {(provided) => (
                  <div
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className="drag-drop-container"
                  >
                    {filterColumnOrder.map((column, index) => (
                      <Draggable key={column} draggableId={column} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={`draggable-item ${
                              snapshot.isDragging ? "draggable-item-dragging" : ""
                            }`}
                          >
                            <div {...provided.dragHandleProps} className="drag-handle">
                              <DragHandleIcon />
                            </div>
                            <label className="filter-value-item w-full">
                              <input
                                type="checkbox"
                                checked={selectedFilterColumns.includes(column)}
                                onChange={(e) => toggleFilterColumn(column, e.target.checked)}
                                className="w-4 h-4"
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
      ) : (
        // View Mode - Two Panels
      <div className="panel-container">
        {/* Left Panel (Filters, AI Summary, or Chat) */}
        <div className="left-panel">
          {/* Toggle Buttons */}
          <div className="filter-section">
            <div className="filter-header">
              <h3 className="filter-title">
                {showChat ? "Chat" : showAiSummary ? "AI Summary" : "Applied Filters Summary"}
              </h3>
              <div className="flex space-x-2">
                <button
                  onClick={() => toggleView("filters")}
                  className={`button button-small ${
                    !showAiSummary && !showChat ? "button-primary" : "button-secondary"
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
                <button
                  onClick={() => toggleView("chat")}
                  className={`button button-small ${
                    showChat ? "button-primary" : "button-secondary"
                  }`}
                >
                  Chat
                </button>
              </div>
            </div>
            
            {showChat ? (
              <ChatPanel />
            ) : showAiSummary ? (
              <div
                key={aiSummaryKey}
                className="summary-container"
              >
                {formatAiSummary(aiSummary)}
              </div>
            ) : (
              <>
                {filterSummary.length > 0 ? (
                  <div className="summary-container">
                    {filterSummary.map((item, index) => (
                      <div key={index} className="summary-item">
                        <span className="summary-label">{item.title}:</span> {item.value}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No filters applied.</p>
                )}
              </>
            )}
          </div>

          {/* Show Filter Inputs and Buttons only when not in AI Summary or Chat mode */}
          {!showChat && !showAiSummary && (
            <>
              {/* Buttons - Apply Filters and Save Default */}
              <div className="flex space-x-2 mb-4">
                <button
                  onClick={() => {
                    setRightPanelLoading(true);
                    setLoadingMessage("Applying filters");
                    fetchDashboard(false, false, false, true);
                  }}
                  className="button w-full"
                >
                  Apply Filters
                </button>
                <button
                  onClick={() => {
                    setRightPanelLoading(true);
                    setLoadingMessage("Saving default filters");
                    fetchDashboard(true, false, false, false);
                  }}
                  className="button w-full"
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
                      <div key={filter.name} className="filter-section">
                        <label className="filter-title">
                          <span>{filter.title}</span>
                          
                          {/* Show slider for PO Date filter */}
                          {isPODate && (
                            <div className="slider-container">
                              <div className="slider-header">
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
                                className="slider"
                                style={{
                                  background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${(poDateSliderValue / 4) * 100}%, #d1d5db ${(poDateSliderValue / 4) * 100}%, #d1d5db 100%)`
                                }}
                              />
                              <div className="slider-labels">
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
                                className="filter-input"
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
                                  className="button button-small button-danger"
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
                                className="button button-small button-danger"
                              >
                                Clear
                              </button>
                            </div>
                          )}
                        </label>
                        <div className="summary-item">
                          Selected: {filters[filter.name] || "None"}
                        </div>
                        
                        {/* Show radio buttons for PO Date (alongside slider) or normal checkboxes for other filters */}
                        <div className="filter-values">
                          {filter.values.length > 0 ? (
                            filter.values
                              .filter((value: string) => {
                                if (isDateField) return true; // Don't filter date options
                                return value.toLowerCase().includes(searchInputs[filter.name]?.toLowerCase() || "");
                              })
                              .map((value: string, index: number) => {
                                const trimmedValue = value.trim().split(" (")[0];
                                const inputType = isDateField && isRelativeDateOption(trimmedValue) ? "radio" : "checkbox";
                                
                                return (
                                  <label key={index} className="filter-value-item">
                                    <input
                                      type={inputType}
                                      name={isDateField ? `date-${filter.name}` : undefined} // Group radio buttons for date fields
                                      checked={selectedValues.includes(trimmedValue)}
                                      onChange={(e) => {
                                        handleFilterValueChange(filter.name, trimmedValue, e.target.checked);
                                        // Update slider position when radio button is clicked for PO Date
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
        <div className="right-panel">
          {rightPanelLoading && (
            <div className="loading-overlay">
              <div className="loading-content">
                <p className="loading-message">
                  {loadingMessage || "Loading dashboard..."}
                </p>
              </div>
            </div>
          )}
          {error && <p style={{ color: "red" }}>{error}</p>}
          {lookerDashboardUrl && (
            <iframe
              src={lookerDashboardUrl}
              title="Looker Dashboard"
              className="dashboard-iframe"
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
