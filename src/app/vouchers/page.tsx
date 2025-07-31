"use client";
import Link from "next/link";
import { getEmbedSDK } from "@looker/embed-sdk";
import { useEffect, useState, useRef } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import '../styling.css';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const IS_EMBED = process.env.NEXT_PUBLIC_EMBED === "true";
console.log('is_embed, ',IS_EMBED, ' embed is ',process.env.NEXT_PUBLIC_EMBED);

// Icon for drag handle
const DragHandleIcon = () => (
  <span className="cursor-move text-gray-500 hover:text-gray-700">☰</span>
);

// EditIcon component for chat editing
const EditIcon = ({ onClick }: { onClick: () => void }) => (
  <span className="cursor-pointer text-blue-500 hover:text-blue-700 ml-2" onClick={onClick}>
    ✎
  </span>
);

const BarChartComponent = ({
  data,
}: {
  data: { name: string; count: number }[];
}) => {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data}>
        <XAxis dataKey="name" hide />
        <YAxis />
        <Tooltip />
        <Bar dataKey="count" fill="#8884d8" />
      </BarChart>
    </ResponsiveContainer>
  );
};

// DeleteIcon component for chat deletion
const DeleteIcon = ({ onClick }: { onClick: () => void }) => (
  <span className="cursor-pointer text-red-500 hover:text-red-700 ml-2" onClick={onClick}>
    ✕
  </span>
);


// Type definition for chatHistory
interface ChatMessage {
  role: string;
  content: string;
  editable?: boolean;
  index?: number; // Track the original index for replacement
}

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
  const [dateRangeStatus, setDateRangeStatus] = useState<{ [col: string]: boolean }>({});
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const [chatMode, setChatMode] = useState<"fresh" | "cumulative">("fresh");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [editIndex, setEditIndex] = useState<number | null>(null) // Track the index of the edited message
  const [chartViewStatus, setChartViewStatus] = useState<{ [col: string]: boolean }>({});
  const [sliderValues, setSliderValues] = useState<{ [filterName: string]: number }>({});
  const [dateFilterCounts, setDateFilterCounts] = useState<{ [key: string]: { [key: string]: number } }>({});
  const [dashboardConnection, setDashboardConnection] = useState<any>(null);
  const dashboardRef = useRef<HTMLDivElement>(null);
  const [filterNameMap, setFilterNameMap] = useState<Record<string, string>>({});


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
        acc[col] = dateRangeStatus[col] || false; // Preserve existing state or default to false
        return acc;
      }, {} as { [col: string]: boolean });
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

        setLookerDashboardUrl(data.embedUrl);
        setDefaultFilters(data.filters || []);
        if (data.date_filter_counts) {
          // Note: date_filter_counts is deprecated; use counts from filters directly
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
        if (data.filterNameMap) {
          setFilterNameMap(data.filterNameMap);
        }
        const dateCols = data.filters
          .filter((f: any) => f.title.toLowerCase().includes("date"))
          .map((f: any) => f.dimension) as string[];
        const newDateRangeStatus = dateCols.reduce((acc, col) => {
          acc[col] = false;
          return acc;
        }, {} as Record<string, boolean>);
        setDateRangeStatus(newDateRangeStatus);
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
    const allFilterLabels = Object.keys(filterNameMap);
  // Build filter update: set to value or empty if not selected
  const finalFilters : Record<string, string> = {};
  allFilterLabels.forEach(label => {
    const values = selectedFilterValues[label] || [];
    finalFilters[label] = (values.length > 0) ? values.join(", ") : "";
  });
    console.log("Applying filters:", finalFilters);
    if (!dashboardConnection) {
      console.error("Dashboard connection not established yet!");
      setError("Dashboard is not ready.");
      return;
    }

    console.log('dashboard connection is ',dashboardConnection);
    console.log("Updating filters on dashboard...");
    await dashboardConnection.updateFilters(finalFilters);
    await dashboardConnection.run(); // force re-run with new filters
    console.log("Filters applied successfully!");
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
  Object.entries(dashboardFilters).forEach(([filterName, value]) => {
    updatedFilters[filterName] = value;
    updatedSelectedFilterValues[filterName] = value
      ? value.split(",").map((v: string) => v.trim())
      : [];
  });

  setFilters(updatedFilters);
  setSelectedFilterValues(updatedSelectedFilterValues);
  console.log("Synced filters from dashboard:", updatedFilters);
};

  // Handle chat submission
  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    let updatedChatHistory = [...chatHistory];
    if (editIndex !== null) {
      // If editing an existing message (not just the last one), replace it at the editIndex
      updatedChatHistory[editIndex] = { role: "user", content: chatInput, editable: true, index: editIndex };
      setEditIndex(null); // Reset editIndex after replacement
    } else if (chatHistory.length > 0 && chatHistory[chatHistory.length - 1].content === chatInput) {
      // If editing the last message and no specific editIndex, replace it
      updatedChatHistory[chatHistory.length - 1] = { role: "user", content: chatInput, editable: true, index: chatHistory.length - 1 };
    } else {
      // Add new message
      updatedChatHistory.push({ role: "user", content: chatInput, editable: true, index: chatHistory.length });
    }
    setChatHistory(updatedChatHistory);
    setLoadingMessage("Processing...");

    try {
  let finalInput = "";

  if (IS_EMBED) {
    // Embed version: simpler logic
    finalInput =
      chatMode === "cumulative"
        ? updatedChatHistory
            .filter((msg) => msg.role === "user")
            .map((msg) => msg.content)
            .join(" ")
        : chatInput;
  } else {
    // Non-embed version: keep index-based deduplication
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
  }

  setChatInput("");
  await fetchDashboard(false, false, false, false, true, finalInput);
}catch (err) {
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
    setEditIndex(index); // Set the index of the message being edited
    setTimeout(() => {
      if (chatInputRef.current) {
        chatInputRef.current.focus();
        chatInputRef.current.setSelectionRange(editedMessage.length, editedMessage.length);
      } else {
        console.warn("chatInputRef is null, input cannot be focused.");
      }
    }, 0);

    // Replace the original message with the edited version (will be updated on submit)
    setChatHistory((prev) => {
      const newHistory = [...prev];
      newHistory[index] = { role: "user", content: editedMessage, editable: true, index: index };
      return newHistory;
    });
  };

  // Handle deleting a chat message
  const handleDeleteChat = (index: number) => {
    setChatHistory((prev) => {
      const newHistory = prev.filter((_, i) => i !== index); // Remove the message at the given index
      // Reassign indices to maintain sequential order
      return newHistory.map((msg, i) => ({ ...msg, index: i }));
    });
  };

  // Handle clearing chat history
  const handleEraseAll = () => {
    setChatHistory([]);
    setChatInput("");
    setEditIndex(null); // Reset editIndex when clearing history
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
    if (!lookerDashboardUrl || !currentDashboardId || !dashboardRef.current) return;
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
        console.log("Initializing dashboard with URL:", lookerDashboardUrl, "and ID:", currentDashboardId);
        const embedSDK = getEmbedSDK();
        try {
            embedSDK.init(hostUrl);
          } catch (err) {
            console.error("Error initializing Embed SDK:", err);
          }
        const connection = await embedSDK
          .createDashboardWithId(currentDashboardId)
          .appendTo('#dashboard')
          .withParams({
            _theme: JSON.stringify({
              // show_filters_bar: false,
            }),
          })
          .withDynamicIFrameHeight()
          .on("dashboard:run:start", () => {
            console.log("Dashboard running...");
            setRightPanelLoading(true);
          })
          .on("dashboard:run:complete", () => {
            console.log("Dashboard loaded.");
            setRightPanelLoading(false);
          })
          .on("dashboard:filters:changed", (filters) => {
            console.log("Dashboard filters updated to:", filters);
            syncFiltersFromDashboard(filters?.dashboard?.dashboard_filters || {});
          })
          .on("page:properties:changed", ({ height }) => {
            console.log("page:properties:changed event fired with height:", height);
            if (height && height > 100 && dashboardRef.current) {
              const iframe = dashboardRef.current.querySelector("iframe") as HTMLIFrameElement;
              if (iframe) {
                iframe.style.height = `${height}px`;
                console.log("Set iframe height to:", height);
              }
            }
          })
          .on("dashboard:render:fail", (error: Error) => {
            console.error("Dashboard render failed:", error);
            setError("Failed to render dashboard.");
          })
          .build()
          .connect();
          console.log('connection is ',connection);
        setDashboardConnection(connection);
          if (connection.getPageType() === 'dashboards') {
          await connection.asDashboardConnection().run();
        }
        setTimeout(() => {
          const iframe = dashboardRef.current?.querySelector("iframe") as HTMLIFrameElement | null;
          if (iframe) {
            console.log("Forcing iframe height after connect()");
            iframe.style.setProperty("width", "100%", "important");
            iframe.style.setProperty("min-height", "800px", "important");
            iframe.style.setProperty("height", "800px", "important");
            iframe.style.setProperty("display", "block", "important");
            iframe.style.setProperty("overflow", "hidden", "important");
            iframe.style.setProperty("border", "none", "important");
          }
        }, 1500);
         setupConnection(connection);
        console.log("Dashboard connected successfully");
      } catch (err) {
        console.error("Error connecting to dashboard:", err);
        setError("Failed to connect to dashboard.");
      }
    };



    if (dashboardRef.current) dashboardRef.current.innerHTML = "";
    initEmbedDashboard();
    return () => {
      if (dashboardConnection && dashboardConnection._connection) {
        console.log("Disconnecting previous dashboard connection.");
        dashboardConnection._connection.disconnect();
      }
      setDashboardConnection(null);
    };

  }, [lookerDashboardUrl, currentDashboardId]);

  // Handle filter value change
  const handleFilterValueChange = (filterName: string, value: string, isChecked: boolean) => {
    setSelectedFilterValues((prev) => {
      const currentValues = prev[filterName] || [];
      const filter = defaultFilters.find((f) => f.name === filterName);
      const isDateField = filter?.title.toLowerCase().includes("date");
      const isRangeMode = dateRangeStatus[filter?.dimension || ""];

      let updatedValues: string[];
      if (isDateField && isRangeMode) {
        // In range mode, allow only one selection (radio or slider)
        updatedValues = isChecked ? [value] : [];
        const rangeOptions = [
              "last 1 month",
              "last 4 months",
              "last 1 year",
              "last 2 years",
              "last 5 years",
            ];
            const index = rangeOptions.indexOf(value);
            if (index !== -1) {
              setSliderValues((prev) => ({
                ...prev,
                [filterName]: index * 20, // each step is 20
              }));
            }
      } else {
        // For most frequent dates or non-date fields, toggle selection
        updatedValues = isChecked
          ? [...currentValues, value]
          : currentValues.filter((v) => v !== value);
      }

      const updatedFilterValues = { ...prev, [filterName]: updatedValues };
      setFilters((prevFilters) => ({
        ...prevFilters,
        [filterName]: updatedValues.length > 0 ? updatedValues.join(", ") : "",
      }));
      return updatedFilterValues;
    });
  };

  // Handle slider change for date range mode
  const 
  handleSliderChange = (filterName: string, value: number) => {
    const filter = defaultFilters.find((f) => f.name === filterName);
    if (!filter || !dateRangeStatus[filter.dimension]) return;

    const rangeOptions = [
      "last 1 month",
      "last 4 months",
      "last 1 year",
      "last 2 years",
      "last 5 years",
    ];
    const thresholds = [0, 20, 40, 60, 80, 100]; // Corresponding to the slider positions
    const selectedIndex = Math.floor(value / 20); // Nearest previous value based on slider position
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
    <div className="chat-panel">
      <div className="chat-name">
        <label className="mr-2">Mode: </label>
        <button
          onClick={() => setChatMode("fresh")}
          className={`button button-small ${chatMode === "fresh" ? "button-primary" : "button-secondary"}`}
        >
          Fresh
        </button>
        <button
          onClick={() => setChatMode("cumulative")}
          className={`button button-small ml-2 ${chatMode === "cumulative" ? "button-primary" : "button-secondary"}`}
        >
          Cumulative
        </button>
        <button
          onClick={handleEraseAll}
          className="button button-danger button-small ml-2"
        >
          Erase All
        </button>
      </div>
      <form onSubmit={handleChatSubmit} className="chat-form">
        <input
          ref={chatInputRef}
          type="text"
          placeholder="e.g. Show result when invoice date is ..."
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
              className={`chat-message ${msg.role === "user" ? "chat-user" : "chat-assistant"}`}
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

  // Date Range Options (matching backend counts keys)
  const dateRangeOptions = [
    "last 1 month",
    "last 4 months",
    "last 1 year",
    "last 2 years",
    "last 5 years",
  ];

  return (
  <div className="min-h-screen">
    {/* Header */}
    <div className="header-container">
      <div className="header-left">
        <h1 className="header-title">Northwell Syntrelis</h1>
        <span className={`mode-badge ${IS_EMBED ? 'embed' : 'non-embed'}`}>
          {IS_EMBED ? 'EMBED MODE' : 'NON-EMBED MODE'}
        </span>
      </div>
      <div className="header-actions">
        {editMode && (
          <>
            <button
              onClick={() => {
                setLoading(true);
                setLoadingMessage("Applying changes...");
                fetchDashboard(true, false, false, false);
              }}
              className="button button-primary button-compact"
            >
              Save
            </button>
            <button
              onClick={() => setShowSaveAsModal(true)}
              className="button button-primary button-compact"
            >
              Save As
            </button>
          </>
        )}
        <button
          onClick={toggleEditMode}
          className={`button button-compact ${editMode ? "button-success" : "button-secondary"}`}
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
        <Link href="/" className="text-blue-500 hover-underline text-sm">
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
              className="button button-primary"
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
            <p className="loading-message">{loadingMessage || "Loading dashboard..."}</p>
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
          <div className="filter-section">
            <h2 className="filter-title mb-2">Select Columns for Dashboard</h2>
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
                            className={`draggable-item ${snapshot.isDragging ? "draggable-item-dragging" : ""}`}
                          >
                            <div
                              {...provided.dragHandleProps}
                              className="drag-handle"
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
                              <span className="ml-4">{column}</span>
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
            <h2 className="filter-title mb-2">Select Columns for Filters</h2>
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
                            className={`draggable-item ${snapshot.isDragging ? "draggable-item-dragging" : ""}`}
                          >
                            <div
                              {...provided.dragHandleProps}
                              className="drag-handle"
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
                              <span className="ml-4">{column}</span>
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
          {/* Left Panel (Filters or Chat) */}
          <div className="left-panel">
            {/* Toggle Buttons */}
            <div className="filter-section">
              <div className="filter-header">
                <h3 className="filter-title">{showChat ? "Chat" : "Applied Filters Summary"}</h3>
                <div className="flex space-x-2">
                  <button
                    onClick={() => toggleView("filters")}
                    className={`button button-small ${!showChat ? "button-primary" : "button-secondary"}`}
                  >
                    Filters
                  </button>
                  <button
                    onClick={() => toggleView("chat")}
                    className={`button button-small ${showChat ? "button-primary" : "button-secondary"}`}
                  >
                    Chat
                  </button>
                </div>
              </div>
              {showChat ? (
                <div className="chat-panel">
                  <div className="mb-2 flex items-center">
                    <label className="mr-2">Mode: </label>
                    <button
                      onClick={() => setChatMode("fresh")}
                      className={`button button-small ${chatMode === "fresh" ? "button-primary" : "button-secondary"}`}
                    >
                      Fresh
                    </button>
                    <button
                      onClick={() => setChatMode("cumulative")}
                      className={`button button-small ml-2 ${chatMode === "cumulative" ? "button-primary" : "button-secondary"}`}
                    >
                      Cumulative
                    </button>
                    <button
                      onClick={handleEraseAll}
                      className="button button-danger button-small ml-2"
                    >
                      Erase All
                    </button>
                  </div>
                  <form onSubmit={handleChatSubmit} className="chat-form">
                    <input
                      ref={chatInputRef}
                      type="text"
                      placeholder="e.g. Show result when invoice date is ..."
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
                          className={`chat-message ${msg.role === "user" ? "chat-user" : "chat-assistant"}`}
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

                  {/* Filter Inputs and Buttons */}
                  <div className="mt-4">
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
                        className="button button-primary button-wide"
                      >
                        Apply Filters
                      </button>
                      <button
                        onClick={() => {
                          setRightPanelLoading(true);
                          setLoadingMessage("Saving default filters");
                          fetchDashboard(true, false, false, false);
                        }}
                        className="button button-primary button-wide"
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
                            <div key={filter.name} className="filter-section">
                              <label className="flex items-center mb-2">
                                <span>{filter.title}</span>
                                {isDateField && (
                                  <>
                                    <input
                                      type="checkbox"
                                      checked={isRangeMode}
                                      onChange={() => toggleDateRangeMode(filter.dimension)}
                                      className="w-4 h-4 ml-2"
                                    />
                                    <button
                                      onClick={() =>
                                        setChartViewStatus((prev) => ({
                                          ...prev,
                                          [filter.dimension]: !prev[filter.dimension],
                                        }))
                                      }
                                      className="text-blue-500 hover-underline ml-12"
                                    >
                                      {chartViewStatus[filter.dimension] ? "Show List" : "Show Chart"}
                                    </button>
                                  </>
                                )}
                              </label>

                              <div className="flex items-center space-x-2">
                                {!isRangeMode && isDateField && (
                                  <input
                                    type="text"
                                    placeholder={`Enter ${filter.title}`}
                                    value={searchInputs[filter.name] || ""}
                                    onChange={(e) => handleSearchInputChange(filter.name, e.target.value)}
                                    className="filter-input"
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
                                    className="button button-danger button-small"
                                  >
                                    Clear
                                  </button>
                                )}
                              </div>
                              <div className="mt-2 text-sm text-gray-600">
                                Selected: {filters[filter.name] || "None"}
                              </div>
                              <div className="filter-values">
                                {isDateField && (
                                  <>
                                    {/* Date Text View (Unclicked) */}
                                    {!isRangeMode && !chartViewStatus[filter.dimension!] && filterValues.length > 0 && (
                                      <div>
                                        {filterValues
                                          .filter((value: string) =>
                                            value.toLowerCase().includes(searchInputs[filter.name]?.toLowerCase() || "")
                                          )
                                          .map((value: string, index: number) => {
                                            const [trimmedValue] = value.split(" (");
                                            return (
                                              <label key={index} className="filter-value-item">
                                                <input
                                                  type="checkbox"
                                                  checked={selectedValues.includes(trimmedValue)}
                                                  onChange={(e) =>
                                                    handleFilterValueChange(filter.name, trimmedValue, e.target.checked)
                                                  }
                                                  className="w-4 h-4"
                                                  disabled={isRangeMode}
                                                />
                                                <span>{value}</span>
                                              </label>
                                            );
                                          })}
                                      </div>
                                    )}

                                    {/* Date Bar Chart (Unclicked + Chart View) */}
                                    {!isRangeMode && chartViewStatus[filter.dimension] && (
                                      <ResponsiveContainer width="90%" height={160}>
                                        <BarChart
                                          data={filterValues.map((value: string) => {
                                            const [label, countStr] = value.split(" (");
                                            const count = countStr ? parseInt(countStr.replace(")", "")) : 0;
                                            return { name: label, count };
                                          })}
                                        >
                                          <XAxis dataKey="name" angle={-30} textAnchor="end" height={60} />
                                          <YAxis />
                                          <Tooltip />
                                          <Bar dataKey="count" fill="#82ca9d">
                                            {filterValues.map((value: string, index: number) => {
                                              const [label] = value.split(" (");
                                              const isSelected = selectedValues.includes(label);
                                              return (
                                                <Cell
                                                  key={`cell-${index}`}
                                                  cursor="pointer"
                                                  fill={isSelected ? "#2b6cb0" : "#82ca9d"}
                                                  onClick={() => handleFilterValueChange(filter.name, label, !isSelected)}
                                                />
                                              );
                                            })}
                                          </Bar>
                                        </BarChart>
                                      </ResponsiveContainer>
                                    )}

                                  {/* Range List View */}
                                  {isRangeMode && !chartViewStatus[filter.dimension] && (
                                    <div className="slider-container">
                                      <input
                                        type="range"
                                        min="0"
                                        max="100"
                                        step="20"
                                        value={sliderValues[filter.name] || 0}
                                        onChange={(e) => handleSliderChange(filter.name, parseInt(e.target.value))}
                                        className="slider"
                                      />
                                      <div className="slider-labels">
                                        <span>1M</span>
                                        <span>4M</span>
                                        <span>1Y</span>
                                        <span>2Y</span>
                                        <span>5Y</span>
                                      </div>
                                      {dateRangeOptions.map((rangeOption) => {
                                        const count = filterCounts[rangeOption] || 0;
                                        return (
                                          <label key={rangeOption} className="filter-value-item">
                                            <input
                                              type="radio"
                                              name={`date-range-${filter.name}`}
                                              checked={selectedValues.includes(rangeOption)}
                                              onChange={(e) =>
                                                handleFilterValueChange(filter.name, rangeOption, e.target.checked)
                                              }
                                              className="w-4 h-4"
                                            />
                                            <span>
                                              {rangeOption} ({count})
                                            </span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {/* Range Bar Chart View */}
                                  {isRangeMode && chartViewStatus[filter.dimension] && (
                                    <ResponsiveContainer width="90%" height={220}>
                                      <BarChart
                                        data={dateRangeOptions.map((rangeOption) => {
                                          const count = filterCounts[rangeOption] || 0;
                                          return { name: rangeOption, count };
                                        })}
                                        margin={{ top: 10, right: 10, bottom: 60, left: 40 }}
                                      >
                                        <XAxis dataKey="name" angle={-30} textAnchor="end" height={60}/>
                                        <YAxis />
                                        <Tooltip />
                                        <Bar dataKey="count" fill="#82ca9d" minPointSize={7}>
                                          {dateRangeOptions.map((rangeOption, index) => {
                                            const isSelected = selectedValues.includes(rangeOption);
                                            return (
                                              <Cell
                                                key={`cell-${index}`}
                                                cursor="pointer"
                                                fill={isSelected ? "#2b6cb0" : "#82ca9d"}
                                                onClick={() => handleFilterValueChange(filter.name, rangeOption, !isSelected)}
                                              />
                                            );
                                          })}
                                        </Bar>
                                      </BarChart>
                                    </ResponsiveContainer>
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
                                        <label key={index} className="filter-value-item">
                                          <input
                                            type="checkbox"
                                            checked={selectedValues.includes(trimmedValue)}
                                            onChange={(e) =>
                                              handleFilterValueChange(filter.name, trimmedValue, e.target.checked)
                                            }
                                            className="w-4 h-4"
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
          <div className="right-panel">
            {rightPanelLoading && (
              <div className="loading-overlay1">
                <div className="loading-content">
                  <p className="loading-message">{loadingMessage || "Loading dashboard..."}</p>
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
