"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowClockwise, Trash } from "@/components/hero-icons";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { AdminRequest, FileRecord, DuplicateGroup } from "@/app/admin/lib/admin-types";

export function FileManagerTab({ adminRequest }: { adminRequest: AdminRequest }) {
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [unusedFiles, setUnusedFiles] = useState<FileRecord[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([]);
  const [fileTab, setFileTab] = useState<"all" | "unused" | "duplicates">("all");

  const loadFiles = useCallback(async () => {
    try {
      const resAll = await adminRequest<{ files: FileRecord[] }>("/admin/files");
      const resUnused = await adminRequest<{ unused_files: FileRecord[] }>("/admin/files/unused");
      const resDup = await adminRequest<{ duplicates: DuplicateGroup[] }>("/admin/files/duplicates");
      setFiles(resAll.files);
      setUnusedFiles(resUnused.unused_files);
      setDuplicates(resDup.duplicates);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  useEffect(() => {
    const initialize = async () => {
      await loadFiles();
    };
    void initialize();
  }, [loadFiles]);

  const deleteFile = async (path: string) => {
    const run = async () => {
      try {
        await adminRequest(`/admin/files/${path}`, "DELETE");
        toast.success("File deleted successfully");
        loadFiles();
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning("Delete this system file?", {
      description: `"${path}" will be permanently removed from the server.`,
      action: { label: "Delete", onClick: run },
      cancel: "Cancel",
    });
  };

  const deleteUnusedBulk = async () => {
    const run = async () => {
      try {
        for (const f of unusedFiles) {
          await adminRequest(`/admin/files/${f.relative_path}`, "DELETE");
        }
        toast.success("Unused files cleaned successfully");
        loadFiles();
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning("Clean unused files?", {
      description: `All ${unusedFiles.length} unused files will be permanently deleted.`,
      action: { label: "Delete All", onClick: run },
      cancel: "Cancel",
    });
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="space-y-5 animate-enter">
      <div className="flex justify-between items-center">
        <div>
          <span className="inline-flex items-center gap-[7px] text-[10.5px] font-extrabold tracking-[0.15em] uppercase text-primary border border-primary-border bg-primary-soft rounded-full py-[5px] px-3">Storage</span>
          <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">File & Storage Audit</h2>
          <p className="text-xs text-muted-foreground mt-1">Audit uploaded images, contract PDFs, clear duplicates, and remove orphan files</p>
        </div>
        <Button variant="outline" size="sm" className="rounded-[10px] gap-2 cursor-pointer bg-surface" onClick={loadFiles}>
          <ArrowClockwise className="h-3.5 w-3.5" />
          Scan Files
        </Button>
      </div>

      {/* Internal Subtabs */}
      <div className="flex gap-2">
        <button onClick={() => setFileTab("all")} className={`px-4 py-2 rounded-[10px] text-xs font-semibold cursor-pointer ${fileTab === "all" ? "bg-primary/[0.09] text-primary font-bold" : "text-muted-foreground hover:bg-muted"}`}>
          All Files ({files.length})
        </button>
        <button onClick={() => setFileTab("unused")} className={`px-4 py-2 rounded-[10px] text-xs font-semibold cursor-pointer ${fileTab === "unused" ? "bg-[hsl(var(--destructive)/0.08)] text-[hsl(var(--destructive))] font-bold" : "text-muted-foreground hover:bg-muted"}`}>
          Unused Orphans ({unusedFiles.length})
        </button>
        <button onClick={() => setFileTab("duplicates")} className={`px-4 py-2 rounded-[10px] text-xs font-semibold cursor-pointer ${fileTab === "duplicates" ? "bg-[hsl(var(--warning)/0.1)] text-[hsl(var(--warning))] font-bold" : "text-muted-foreground hover:bg-muted"}`}>
          Duplicates ({duplicates.length})
        </button>
      </div>

      {/* Lists */}
      <Card className="rounded-[14px] border-border shadow-sm p-5 bg-surface">
        {fileTab === "all" && (
          <div className="space-y-3">
            {files.length === 0 ? (
              <p className="text-muted-foreground text-xs text-center py-10">No files registered on disk</p>
            ) : (
              files.map(f => (
                <div key={f.relative_path} className="p-3 border border-border rounded-[14px] bg-muted/20 flex items-center justify-between text-xs gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-foreground truncate">{f.filename}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{f.relative_path} • {formatSize(f.size_bytes)}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-[hsl(var(--destructive))] rounded-[10px] cursor-pointer hover:bg-[hsl(var(--destructive)/0.08)]" aria-label="Delete file" onClick={() => deleteFile(f.relative_path)}>
                      <Trash className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {fileTab === "unused" && (
          <div className="space-y-4">
            {unusedFiles.length > 0 && (
              <div className="flex justify-between items-center bg-[hsl(var(--destructive)/0.05)] border border-[hsl(var(--destructive)/0.15)] p-3 rounded-[14px]">
                <span className="text-xs font-semibold text-[hsl(var(--destructive))]">Clean up space by removing {unusedFiles.length} database-orphan files</span>
                <Button size="sm" variant="destructive" className="rounded-[10px] border-none cursor-pointer" onClick={deleteUnusedBulk}>
                  Delete All Orphans
                </Button>
              </div>
            )}
            
            <div className="space-y-3">
              {unusedFiles.length === 0 ? (
                <p className="text-muted-foreground text-xs text-center py-10">No orphan files detected</p>
              ) : (
                unusedFiles.map(f => (
                  <div key={f.relative_path} className="p-3 border border-[hsl(var(--border))] rounded-[14px] bg-[hsl(var(--destructive)/0.04)] flex items-center justify-between text-xs gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-[hsl(var(--destructive))] truncate">{f.filename}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{f.relative_path} • {formatSize(f.size_bytes)}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-[hsl(var(--destructive))] rounded-[10px] cursor-pointer hover:bg-[hsl(var(--destructive)/0.08)]" aria-label="Delete file" onClick={() => deleteFile(f.relative_path)}>
                      <Trash className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {fileTab === "duplicates" && (
          <div className="space-y-4">
            {duplicates.length === 0 ? (
              <p className="text-muted-foreground text-xs text-center py-10">No duplicate file checksums identified</p>
            ) : (
              duplicates.map((group, index) => (
                <div key={index} className="p-3 border border-[hsl(var(--warning)/0.25)] bg-[hsl(var(--warning)/0.1)] rounded-[14px] space-y-2">
                  <h4 className="text-xs font-bold text-[hsl(var(--warning))] uppercase tracking-wide">Checksum hash: {group.hash}</h4>
                  <div className="space-y-2">
                    {group.files.map((f: FileRecord) => (
                      <div key={f.relative_path} className="flex justify-between items-center text-xs pl-3 border-l-2 border-border">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{f.filename}</p>
                          <p className="text-xs text-muted-foreground truncate">{f.relative_path} • {formatSize(f.size_bytes)}</p>
                        </div>
                        <Button variant="ghost" size="icon" className="h-9 w-9 text-[hsl(var(--destructive))] rounded-[10px] cursor-pointer hover:bg-[hsl(var(--destructive)/0.08)]" aria-label="Delete file" onClick={() => deleteFile(f.relative_path)}>
                          <Trash className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
