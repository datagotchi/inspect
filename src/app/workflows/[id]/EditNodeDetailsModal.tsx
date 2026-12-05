"use client";

import React, { useState, useEffect } from "react";
import {
  getNodeMetadata,
  saveNodeMetadata,
  updateWorkflowNode,
} from "@/workflows/WorkflowsAPI";
import { NodeType, WorkflowNode, WorkflowNodeMetadataItem } from "@/types";
import { MetadataFieldsEditor } from "./MetadataFieldsEditor";

interface EditNodeDetailsModalProps {
  node: WorkflowNode;
  nodeTypes?: NodeType[];
  token?: string;
  onClose: () => void;
  onSaved: () => void;
}

export function EditNodeDetailsModal({
  node,
  nodeTypes = [],
  token,
  onClose,
  onSaved,
}: EditNodeDetailsModalProps) {
  const [metadata, setMetadata] = useState<WorkflowNodeMetadataItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [nodeLabel, setNodeLabel] = useState<string>(node.label || "");
  const [nodeTypeId, setNodeTypeId] = useState<number | undefined>(node.type);

  useEffect(() => {
    setNodeLabel(node.label || "");
    setNodeTypeId(node.type);
  }, [node]);

  useEffect(() => {
    if (!node.id) return;
    setLoading(true);
    getNodeMetadata(node.workflow_id!, node.id, token)
      .then((data) => setMetadata(data || []))
      .catch((err) => console.error("Failed to load metadata:", err))
      .finally(() => setLoading(false));
  }, [node.id, node.workflow_id, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (node.id) {
        const updates: Partial<WorkflowNode> = {};

        if (nodeLabel.trim() !== (node.label || "")) {
          updates.label = nodeLabel.trim();
        }

        if (nodeTypeId !== node.type) {
          updates.type = nodeTypeId;
        }

        if (Object.keys(updates).length > 0) {
          await updateWorkflowNode(node.workflow_id!, node.id, updates, token);
        }

        // Save key-value metadata
        await saveNodeMetadata(node.workflow_id!, node.id, metadata, token);
      }
      onSaved();
      onClose();
    } catch (err) {
      console.error("Failed to save node details:", err);
      alert("Failed to save node details.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={modalBackdropStyle}>
      <div style={modalContentStyle}>
        <div style={{ marginBottom: "16px" }}>
          <h3 style={{ fontSize: "18px", fontWeight: "700", color: "#0f172a" }}>
            Edit Node: {node.label || `Node #${node.id}`}
          </h3>
          <p style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
            Update node title, type, and key-value metadata.
          </p>
        </div>

        {loading ? (
          <div
            style={{ padding: "20px", textAlign: "center", color: "#64748b" }}
          >
            Loading node details...
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="flex flex-col gap-1 mb-4">
              <label className="text-xs font-semibold text-slate-700">
                Node Title / Label
              </label>
              <input
                type="text"
                value={nodeLabel}
                onChange={(e) => setNodeLabel(e.target.value)}
                placeholder="Enter node title"
                className="px-3 py-1.5 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
              />
            </div>

            <div className="flex flex-col gap-1 mb-4">
              <label className="text-xs font-semibold text-slate-700">
                Node Type
              </label>
              <select
                value={nodeTypeId ?? ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setNodeTypeId(val === "" ? undefined : Number(val));
                }}
                className="px-3 py-1.5 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 bg-white"
              >
                <option value="">No type (untyped / blank)</option>
                {nodeTypes.map((t) => (
                  <option key={t.id ?? t.name} value={t.id}>
                    {t.icon} {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-4">
              <label className="text-xs font-semibold text-slate-700 block mb-2">
                Custom Metadata Fields
              </label>
              <MetadataFieldsEditor items={metadata} onChange={setMetadata} />
            </div>

            <div style={modalActionsRightStyle}>
              <button type="button" onClick={onClose} style={cancelButtonStyle}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                style={submitButtonStyle(saving)}
              >
                {saving ? "Saving..." : "Save Details"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const modalBackdropStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  backgroundColor: "rgba(15, 23, 42, 0.5)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 50,
};

const modalContentStyle: React.CSSProperties = {
  backgroundColor: "#ffffff",
  borderRadius: "12px",
  padding: "24px",
  width: "100%",
  maxWidth: "520px",
  maxHeight: "80vh",
  overflowY: "auto",
  boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)",
};

const modalActionsRightStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "8px",
  marginTop: "16px",
  paddingTop: "16px",
  borderTop: "1px solid #e2e8f0",
};

const cancelButtonStyle: React.CSSProperties = {
  padding: "8px 16px",
  borderRadius: "6px",
  border: "1px solid #cbd5e1",
  backgroundColor: "#ffffff",
  color: "#475569",
  fontSize: "14px",
  fontWeight: "600",
  cursor: "pointer",
};

const submitButtonStyle = (saving: boolean): React.CSSProperties => ({
  padding: "8px 16px",
  borderRadius: "6px",
  border: "none",
  backgroundColor: "#2563eb",
  color: "#ffffff",
  fontSize: "14px",
  fontWeight: "600",
  cursor: saving ? "not-allowed" : "pointer",
  opacity: saving ? 0.7 : 1,
});
