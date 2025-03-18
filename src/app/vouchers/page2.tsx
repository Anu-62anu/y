"use client";

import { useState, useEffect } from "react";
import Iframe from "../components/Iframe";

const lookerBaseUrl =
  "https://lookerdev.northwell.edu/embed/dashboards/xW5kIU9MSFOOkpdOt5Wj65";

const allColumns = [
  "Item ID",
  "Item Descr",
  "Vendor ID",
  "Vendor Name",
  "Category",
  "Item Family",
  "Mfg ID",
  "Item Group",
  "Price Effective Date",
  "Item Status",
];

export default function VouchersPage() {
  const [selectedColumns, setSelectedColumns] = useState<string[]>(allColumns);
  const [columnOrder, setColumnOrder] = useState<string[]>(allColumns);
  const [lookerUrl, setLookerUrl] = useState(lookerBaseUrl);

  // Function to update Looker URL
  const updateLookerUrl = () => {
    const queryParams = columnOrder
      .filter((col) => selectedColumns.includes(col)) // Only selected columns
      .map((col) => `${encodeURIComponent(col)}=`) // Looker format (column=)
      .join("&");

    const updatedUrl = `${lookerBaseUrl}?${queryParams}`;
    setLookerUrl(updatedUrl);
    console.log("Updated Looker URL:", updatedUrl); // Debugging
  };

  // Update Looker URL whenever selectedColumns or columnOrder changes
  useEffect(() => {
    updateLookerUrl();
  }, [selectedColumns, columnOrder]);

  // Toggle column selection (Show/Hide)
  const toggleColumn = (column: string) => {
    setSelectedColumns((prev) =>
      prev.includes(column) ? prev.filter((col) => col !== column) : [...prev, column]
    );
  };

  // Drag and Drop for Reordering Columns
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.dataTransfer.setData("index", index.toString());
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetIndex: number) => {
    e.preventDefault();
    const draggedIndex = parseInt(e.dataTransfer.getData("index"), 10);

    setColumnOrder((prev) => {
      const updatedOrder = [...prev];
      const [movedColumn] = updatedOrder.splice(draggedIndex, 1);
      updatedOrder.splice(targetIndex, 0, movedColumn);
      return updatedOrder;
    });
  };

  return (
    <div className="flex p-4 space-x-4">
      {/* Column Controls */}
      <div className="w-1/4 bg-white p-4 rounded-lg shadow">
        <h2 className="text-lg font-bold">Column Controls</h2>

        {/* Select Columns */}
        <div>
          <h3 className="font-semibold">Select Columns</h3>
          <div className="border p-2">
            {allColumns.map((column) => (
              <label key={column} className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={selectedColumns.includes(column)}
                  onChange={() => toggleColumn(column)}
                />
                <span>{column}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Reorder Columns */}
        <div>
          <h3 className="font-semibold mt-4">Reorder Columns</h3>
          <div className="border p-2">
            {columnOrder.map((column, index) => (
              <div
                key={column}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, index)}
                className="p-2 border rounded cursor-move bg-gray-100 my-1"
              >
                {column}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Looker Embedded Dashboard */}
      <div className="w-3/4 bg-white p-4 rounded-lg shadow">
        <h2 className="text-lg font-bold">Looker Dashboard</h2>
        <Iframe src={lookerUrl} title="Looker Dashboard" />
      </div>
    </div>
  );
}
