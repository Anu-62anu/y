"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

// Icon for drag handle
const DragHandleIcon = () => (
  <span className="cursor-move text-gray-500 hover:text-gray-700">☰</span>
);

// EditIcon component for chat editing
const EditIcon = ({ onClick }: { onClick: () => void }) => (
  <span className="cursor-pointer text-blue-500 hover:text-blue-700 ml-2">✎</span>
);

// DeleteIcon component for chat deletion
const DeleteIcon = ({ onClick }: { onClick: () => void }) => (
  <span className="cursor-pointer text-red-500 hover:text-red-700 ml-2">✕</span>
);

// Type definition for chatHistory
interface ChatMessage {
  role: string;
  content: string;
  editable?: boolean;
  index?: number;
}

export default function PurchaseOrderDashboard() {
  const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [rightPanelLoading, setRightPanelLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({}); // e.g., { "Po ID": "123,456" }
  const [searchInputs, setSearchInputs] = useState<Record<string, string>>({});
  const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
  const [selectedMeasure, setSelectedMeasure] = useState<string>("base_explore.count");
  const [selectedFilterValues, setSelectedFilterValues] = useState<Record<string, string[]>>({}); // e.g., { "Po ID": ["123", "456"] }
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
  const [dateRangeStatus, setDateRangeStatus] = useState<Record<string, boolean>>({});
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const [chatMode, setChatMode] = useState<"fresh" | "cumulative">("fresh");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [dashboardReady, setDashboardReady] = useState(false); // Track dashboard readiness

  // Function to send message to iframe
  const sendMessageToIframe = (message: any) => {
    if (iframeRef.current?.contentWindow) {
      const messageString = JSON.stringify(message);
      console.log("Sending message to iframe:", messageString);
      iframeRef.current.contentWindow.postMessage(
        messageString,
        "https://lookerdev-embed.northwell.edu"
      );
    } else {
      console.error("Iframe contentWindow is not available.");
    }
  };

  // Handle Apply Filters without reloading iframe
  const handleApplyFiltersWithoutReload = () => {
    
    const filterParamsMap: Record<string, string> = {};
    defaultFilters.forEach((filter) => {
      const filterName = filter.name; // e.g., "Po ID", "Invoice Date"
      const selectedValues = selectedFilterValues[filterName] || [];
      if (selectedValues.length > 0) {
        filterParamsMap[filterName] = selectedValues.join(", "); // Join for multi-select
      }
    });

    console.log("Constructed filterParamsMap:", filterParamsMap);

    if (!dashboardReady) {
      console.warn("Dashboard not ready yet. Waiting for dashboard:loaded event.");
      return;
    }

    if (Object.keys(filterParamsMap).length > 0 && iframeRef.current?.contentWindow) {
      const message = {
        type: "dashboard:run",
        filters: filterParamsMap,
      };
      console.log("Sending message to iframe:", message);
      sendMessageToIframe(message);
    } else {
      console.warn("No filters to apply or iframe not ready.");
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const allowedOrigin = "https://lookerdev-embed.northwell.edu";
      if (event.origin !== allowedOrigin || !iframeRef.current || event.source !== iframeRef.current.contentWindow) {
        console.log("Message ignored: Origin mismatch or invalid source", { origin: event.origin });
        return;
      }

      let data;
      try {
        data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        console.log("Received message from iframe:", data);

        switch (data.type) {
          case "dashboard_ready":
          case "dashboard:loaded":
            console.log("Iframe is ready. Setting dashboardReady to true.");
            setDashboardReady(true);
            break;
          case "dashboard:run:start":
            console.log("Dashboard run started.");
            setRightPanelLoading(true);
            setLoadingMessage("Applying filters...");
            break;
          case "dashboard:run:complete":
            console.log("Dashboard run completed with filters:", data.filters);
            setRightPanelLoading(false);
            setLoadingMessage(null);
            break;
          case "dashboard:filters:changed":
            console.log("Filters applied successfully:", data.filters);
            break;
          default:
            console.log("Unhandled message type:", data.type);
        }
      } catch (err) {
        console.error("Failed to parse message data", err, { rawData: event.data });
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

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

  // Initialize and preserve dateRangeStatus from defaultFilters
  useEffect(() => {
    if (defaultFilters.length > 0) {
      const dateCols = defaultFilters
        .filter((f: any) => f.title.toLowerCase().includes("date"))
        .map((f: any) => f.dimension);
      const initialStatus = dateCols.reduce((acc, col) => {
        acc[col] = dateRangeStatus[col] || false;
        return acc;
      }, {} as Record<string, boolean>);
      setDateRangeStatus(initialStatus);
    }
  }, [defaultFilters]);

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

  // Fetch dashboard data from backend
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

        setLookerDashboardUrl(
          `${data.embedUrl}?${queryString.toString()}&embed_domain=http://localhost:3000&cache=0`
        );
        setDefaultFilters(data.filters || []);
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

  // Handle chat submission
  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    let updatedChatHistory = [...chatHistory];
    if (editIndex !== null) {
      updatedChatHistory[editIndex] = { role: "user", content: chatInput, editable: true, index: editIndex };
      setEditIndex(null);
    } else if (chatHistory.length > 0 && chatHistory[chatHistory.length - 1].content === chatInput) {
      updatedChatHistory[chatHistory.length - 1] = { role: "user", content: chatInput, editable: true, index: chatHistory.length - 1 };
    } else {
      updatedChatHistory.push({ role: "user", content: chatInput, editable: true, index: chatHistory.length });
    }
    setChatHistory(updatedChatHistory);
    setLoadingMessage("Processing...");
    try {
      let finalInput = "";
      if (chatMode === "cumulative") {
        const userQueries = updatedChatHistory.filter((msg) => msg.role === "user");
        const latestQueries = new Map<number, string>();
        userQueries.forEach((msg) => {
          latestQueries.set(msg.index!, msg.content);
        });
        finalInput = Array.from(latestQueries.values()).join(" ");
      } else {
        finalInput = chatInput;
      }
      setChatInput("");
      await fetchDashboard(false, false, false, false, true, finalInput);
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

  // Handle editing previous chat input
  const handleEditChat = (index: number) => {
    const editedMessage = chatHistory[index].content;
    setChatInput(editedMessage);
    setEditIndex(index);
    setTimeout(() => {
      if (chatInputRef.current) {
        chatInputRef.current.focus();
        chatInputRef.current.setSelectionRange(editedMessage.length, editedMessage.length);
      }
    }, 0);
    setChatHistory((prev) => {
      const newHistory = [...prev];
      newHistory[index] = { role: "user", content: editedMessage, editable: true, index: index };
      return newHistory;
    });
  };

  // Handle deleting a chat message
  const handleDeleteChat = (index: number) => {
    setChatHistory((prev) => {
      const newHistory = prev.filter((_, i) => i !== index);
      return newHistory.map((msg, i) => ({ ...msg, index: i }));
    });
  };

  // Handle clearing chat history
  const handleEraseAll = () => {
    setChatHistory([]);
    setChatInput("");
    setEditIndex(null);
  };

  // Handle filter value change
  const handleFilterValueChange = (filterName: string, value: string, isChecked: boolean) => {
    console.log(`Filter value change: ${filterName} = ${value}, checked: ${isChecked}`);
    setSelectedFilterValues((prev) => {
      const currentValues = prev[filterName] || [];
      const filter = defaultFilters.find((f) => f.name === filterName);
      const isDateField = filter?.title.toLowerCase().includes("date");
      const isRangeMode = dateRangeStatus[filter?.dimension || ""];
      let updatedValues: string[];
      if (isDateField && isRangeMode) {
        updatedValues = isChecked ? [value] : [];
      } else {
        updatedValues = isChecked
          ? [...currentValues, value]
          : currentValues.filter((v) => v !== value);
      }
      const updatedFilterValues = { ...prev, [filterName]: updatedValues };
      setFilters((prevFilters) => ({
        ...prevFilters,
        [filterName]: updatedValues.length > 0 ? updatedValues.join(", ") : "",
      }));
      console.log("Updated selectedFilterValues:", updatedFilterValues);
      return updatedFilterValues;
    });
  };

  // Handle slider change for date range mode
  const handleSliderChange = (filterName: string, value: number) => {
    const filter = defaultFilters.find((f) => f.name === filterName);
    if (!filter || !dateRangeStatus[filter.dimension]) return;
    const rangeOptions = [
      "last 1 month",
      "last 4 months",
      "last 1 year",
      "last 2 years",
      "last 5 years",
    ];
    const selectedIndex = Math.floor(value / 20);
    const selectedRange = rangeOptions[Math.min(selectedIndex, rangeOptions.length - 1)];
    handleFilterValueChange(filterName, selectedRange, true);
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

  // Compute filter summary for the left panel
  const filterSummary = defaultFilters
    .filter((filter) => selectedFilterColumns.includes(filter.dimension) && filters[filter.name])
    .map((filter) => ({
      title: filter.title,
      value: filters[filter.name] || "None",
    }));

  // ChatPanel component
  const ChatPanel = () => {
    return (
      <div className="mb-4">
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
                className={`mb-2 p-2 rounded-md ${msg.role === "user" ? "bg-blue-100" : "bg-gray-200"}`}
              >
                <strong>{msg.role === "user" ? "You" : "Assistant"}:</strong> {msg.content}
                {msg.editable && (
                  <>
                    <EditIcon onClick={() => handleEditChat(idx)} />
                    <DeleteIcon onClick={() => handleDeleteChat(idx)} />
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  // Toggle date range mode per column
  const toggleDateRangeMode = (col: string) => {
    setDateRangeStatus((prev) => ({
      ...prev,
      [col]: !prev[col],
    }));
  };

  // Date Range Options
  const dateRangeOptions = [
    "last 1 month",
    "last 4 months",
    "last 1 year",
    "last 2 years",
    "last 5 years",
  ];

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
            className={`px-3 py-1 rounded-md text-sm ${editMode ? "bg-green-600 text-white hover:bg-green-700" : "bg-gray-400 text-white hover:bg-gray-500"}`}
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
              <p className="text-lg font-semibold text-white">{loadingMessage || "Loading dashboard..."}</p>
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
                  <option value="base_explore.count">Count</option>
                  <option value="base_explore.total_amount">Total Amount</option>
                  <option value="base_explore.total_quantity">Total Quantity</option>
                  <option value="base_explore.total_voucher_line_amount_exclude_freight">
                    Total Voucher Line Amount Exclude Freight
                  </option>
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
                              className={`flex items-center gap-2 p-1 rounded ${snapshot.isDragging ? "bg-blue-100" : "hover:bg-gray-100"}`}
                            >
                              <div
                                {...provided.dragHandleProps}
                                className="cursor-move text-gray-600 hover:text-gray-800"
                              >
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
                              className={`flex items-center gap-2 p-1 rounded ${snapshot.isDragging ? "bg-blue-100" : "hover:bg-gray-100"}`}
                            >
                              <div
                                {...provided.dragHandleProps}
                                className="cursor-move text-gray-600 hover:text-gray-800"
                              >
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
                      className={`px-2 py-1 text-xs rounded ${!showChat ? "bg-blue-600 text-white" : "bg-gray-400 text-white hover:bg-gray-500"}`}
                    >
                      Filters
                    </button>
                    <button
                      onClick={() => toggleView("chat")}
                      className={`px-2 py-1 text-xs rounded ${showChat ? "bg-blue-600 text-white" : "bg-gray-400 text-white hover:bg-gray-500"}`}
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

                    {/* Filter Inputs and Buttons */}
                    <div className="mt-4">
                      <div className="flex gap-2 mb-4">
                        <button
                          onClick={handleApplyFiltersWithoutReload}
                          className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                          disabled={!dashboardReady}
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

                      {/* Filter Inputs and Multi-select Checkboxes */}
                      {defaultFilters &&
                        defaultFilters
                          .filter((filter) => selectedFilterColumns.includes(filter.dimension))
                          .map((filter) => {
                            const isDateField = filter.title.toLowerCase().includes("date");
                            const isRangeMode = dateRangeStatus[filter.dimension] || false;
                            const selectedValues = selectedFilterValues[filter.name] || [];
                            const filterCounts = filter.counts || {};
                            const filterValues = filter.values || [];

                            return (
                              <div key={filter.name} className="block mb-4">
                                <label className="block flex items-center mb-2">
                                  <span>{filter.title}</span>
                                  {isDateField && (
                                    <input
                                      type="checkbox"
                                      checked={isRangeMode}
                                      onChange={() => toggleDateRangeMode(filter.dimension)}
                                      className="w-4 h-4 ml-2"
                                    />
                                  )}
                                </label>
                                <div className="flex items-center space-x-2">
                                  {!isRangeMode && isDateField && (
                                    <input
                                      type="text"
                                      placeholder={`Enter ${filter.title}`}
                                      value={searchInputs[filter.name] || ""}
                                      onChange={(e) => handleSearchInputChange(filter.name, e.target.value)}
                                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none"
                                    />
                                  )}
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
                                <div className="mt-2 text-sm text-gray-600">
                                  Selected: {filters[filter.name] || "None"}
                                </div>
                                <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
                                  {/* Show most frequent dates or range options based on mode */}
                                  {isDateField && (
                                    <>
                                      {!isRangeMode && filterValues.length > 0 && (
                                        <div>
                                          {filterValues
                                            .filter((value: string) =>
                                              value.toLowerCase().includes(searchInputs[filter.name]?.toLowerCase() || "")
                                            )
                                            .map((value: string, index: number) => {
                                              const [trimmedValue, countStr] = value.split(" (");
                                              const count = countStr ? parseInt(countStr.replace(")", "")) : 0;
                                              return (
                                                <label key={index} className="flex items-center space-x-2 mb-1">
                                                  <input
                                                    type="checkbox"
                                                    checked={selectedValues.includes(trimmedValue)}
                                                    onChange={(e) =>
                                                      handleFilterValueChange(filter.name, trimmedValue, e.target.checked)
                                                    }
                                                    className="w-4 h-4 border-gray-300 rounded focus:ring-blue-500"
                                                    disabled={isRangeMode}
                                                  />
                                                  <span>{value}</span>
                                                </label>
                                              );
                                            })}
                                        </div>
                                      )}
                                      {isRangeMode && (
                                        <div>
                                          <input
                                            type="range"
                                            min="0"
                                            max="100"
                                            step="1"
                                            defaultValue="0"
                                            onChange={(e) => handleSliderChange(filter.name, parseInt(e.target.value))}
                                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                                          />
                                          <div className="flex justify-between text-xs mt-1">
                                            <span>1M</span>
                                            <span>4M</span>
                                            <span>1Y</span>
                                            <span>2Y</span>
                                            <span>5Y</span>
                                          </div>
                                          {dateRangeOptions.map((rangeOption) => {
                                            const count = filterCounts[rangeOption] || 0;
                                            return (
                                              <label key={rangeOption} className="flex items-center space-x-2 mb-1">
                                                <input
                                                  type="radio"
                                                  name={`date-range-${filter.name}`}
                                                  checked={selectedValues.includes(rangeOption)}
                                                  onChange={(e) =>
                                                    handleFilterValueChange(filter.name, rangeOption, e.target.checked)
                                                  }
                                                  className="w-4 h-4 border-gray-300 rounded-full focus:ring-blue-500"
                                                />
                                                <span>
                                                  {rangeOption} ({count})
                                                </span>
                                              </label>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </>
                                  )}
                                  {!isDateField && filterValues.length > 0 && (
                                    filterValues
                                      .filter((value: string) =>
                                        value.toLowerCase().includes(searchInputs[filter.name]?.toLowerCase() || "")
                                      )
                                      .map((value: string, index: number) => {
                                        const [trimmedValue, countStr] = value.split(" (");
                                        const count = countStr ? parseInt(countStr.replace(")", "")) : 0;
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
                                            <span>{value}</span>
                                          </label>
                                        );
                                      })
                                  )}
                                  {(filterValues.length === 0 || (!isDateField && filterValues.length === 0)) && (
                                    <p className="text-sm text-gray-500">No values available</p>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                    </div>
                  </>
                )}
              </div>
            </div>
            {/* Right Panel (Dashboard) */}
            <div className="w-[70%] overflow-y-auto relative">
              {rightPanelLoading && (
                <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center z-50">
                  <div className="bg-white p-6 rounded-lg shadow-lg">
                    <p className="text-lg font-semibold text-black">{loadingMessage || "Loading dashboard..."}</p>
                  </div>
                </div>
              )}
              {error && <p style={{ color: "red" }}>{error}</p>}
              {lookerDashboardUrl && (
                <iframe
                  id="looker"
                  ref={iframeRef}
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
