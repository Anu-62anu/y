"use client";

import { useState } from "react";
import Link from "next/link";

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
        {/* Item Section */}
        <Link href={{ pathname: "/pages/dashboard", query: { dashboard: "item" } }}>
          <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200 cursor-pointer hover:shadow-lg transition">
            <h2 className="text-lg font-semibold">Item</h2>
            <p>View Item Dashboard</p>
          </div>
        </Link>

        {/* Voucher Section */}
        <Link href={{ pathname: "/pages/dashboard", query: { dashboard: "vouchers" } }}>
          <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200 cursor-pointer hover:shadow-lg transition">
            <h2 className="text-lg font-semibold">Voucher</h2>
            <p>View Voucher Dashboard</p>
          </div>
        </Link>

        {/* Purchase Order */}
        <Link href={{ pathname: "/pages/dashboard", query: { dashboard: "purchase_order" } }}>
          <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200 cursor-pointer hover:shadow-lg transition">
            <h2 className="text-lg font-semibold">Purchase Order</h2>
            <p>View Purchase Order Dashboard</p>
          </div>
        </Link>

        {/* Placeholder Sections 4 */}
        <Link href={{ pathname: "/pages/dashboard", query: { dashboard: "open_po" } }}>
          <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200 cursor-pointer hover:shadow-lg transition">
            <h2 className="text-lg font-semibold">Open PO</h2>
            <p>Open PO Dashboard</p>
          </div>
        </Link>

        <Link href={{ pathname: "/pages/dashboard", query: { dashboard: "match_exceptions" } }}>
          <div className="p-4 bg-white shadow-md rounded-lg border border-gray-200 cursor-pointer hover:shadow-lg transition">
            <h2 className="text-lg font-semibold">Match Exceptions</h2>
            <p>View Match Exceptions Dashboard</p>
          </div>
        </Link>
      </div>
    </div>
  );
}