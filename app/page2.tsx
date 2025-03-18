"use client";

import { useState } from "react";

export default function Home() {
  const [search, setSearch] = useState("");

  return (

    <div className="min-h-screen bg-gray-100 p-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-blue-700">Northwell</h1>
        <input
          type="text"
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
        />
      </div>

      {/* 4-Section Grid */}
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200">
          <h2 className="text-lg font-semibold">Section 1</h2>
          <p>Data from Looker API...</p>
        </div>
        <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200">
          <h2 className="text-lg font-semibold">Section 2</h2>
          <p>Data from Looker API...</p>
        </div>
        <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200">
          <h2 className="text-lg font-semibold">Section 3</h2>
          <p>Data from Looker API...</p>
        </div>
        <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200">
          <h2 className="text-lg font-semibold">Section 4</h2>
          <p>Data from Looker API...</p>
        </div>
      </div>
    </div>
  );
}
