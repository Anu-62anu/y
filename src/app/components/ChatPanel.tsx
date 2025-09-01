"use client";
import { useEffect, useRef } from "react";
import "./styling.css";

const EditIcon = ({ onClick }: { onClick: () => void }) => (
  <span className="edit-icon" onClick={onClick}>
    ✎
  </span>
);

const DeleteIcon = ({ onClick }: { onClick: () => void }) => (
  <span className="delete-icon" onClick={onClick}>
    ✕
  </span>
);

export interface ChatMessage {
  role: string;
  content: string;
  editable?: boolean;
  index?: number;
}

interface ChatPanelProps {
  chatInput: string;
  setChatInput: (input: string) => void;
  chatHistory: ChatMessage[];
  setChatHistory: (history: ChatMessage[]) => void;
  chatMode: "fresh" | "cumulative";
  setChatMode: (mode: "fresh" | "cumulative") => void;
  onChatSubmit: (e: React.FormEvent) => void;
  onEditChat: (index: number) => void;
  onDeleteChat: (index: number) => void;
  onEraseAll: () => void;
  chatInputRef: React.RefObject<HTMLInputElement | null>;
  editIndex: number | null;
}

export default function ChatPanel({
  chatInput,
  setChatInput,
  chatHistory,
  setChatHistory,
  chatMode,
  setChatMode,
  onChatSubmit,
  onEditChat,
  onDeleteChat,
  onEraseAll,
  chatInputRef,
  editIndex,
}: ChatPanelProps) {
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
          onClick={onEraseAll}
          className="button button-danger button-small ml-2"
        >
          Erase All
        </button>
      </div>

      <form onSubmit={onChatSubmit} className="chat-form">
        <input
          ref={chatInputRef}
          type="text"
          placeholder="e.g. Show result when invoice date is ..."
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          className="chat-input"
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
                  <EditIcon onClick={() => onEditChat(idx)} />
                  <DeleteIcon onClick={() => onDeleteChat(idx)} />
                </>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
