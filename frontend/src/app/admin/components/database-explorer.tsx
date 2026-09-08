"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowClockwise, Database, MagnifyingGlass, Play, Plus, Trash } from "@/components/hero-icons";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type {
  AdminRequest,
  TableInfo,
  Schema,
  SchemaColumn,
  BackupFile,
  TablesResponse,
} from "@/app/admin/lib/admin-types";

export function DatabaseExplorer({ adminRequest }: { adminRequest: AdminRequest }) {
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [schema, setSchema] = useState<Schema | null>(null);
  const [records, setRecords] = useState<Array<Record<string, unknown>>>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [page, setPage] = useState(1);
  
  // Database metadata
  const [dbSize, setDbSize] = useState<number>(0);
  const [dbPath, setDbPath] = useState<string>("");
  const [tableSearch, setTableSearch] = useState("");

  const filteredTablesList = useMemo(() => {
    return tables.filter(t => t.name.toLowerCase().includes(tableSearch.toLowerCase()));
  }, [tables, tableSearch]);

  // Backups states
  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [backupLoading, setBackupLoading] = useState(false);

  const loadTables = useCallback(async () => {
    try {
      const res = await adminRequest<TablesResponse>("/admin/db/tables");
      setTables(res.tables);
      if (res.database_size_bytes !== undefined) setDbSize(res.database_size_bytes);
      if (res.db_path) setDbPath(res.db_path);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  const loadBackups = useCallback(async () => {
    try {
      const res = await adminRequest<{ backups: BackupFile[] }>("/admin/db/backups");
      setBackups(res.backups);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  useEffect(() => {
    const initialize = async () => {
      await loadTables();
      await loadBackups();
    };
    void initialize();
  }, [loadTables, loadBackups]);

  const selectExplorerTable = async (tName: string) => {
    setSelectedTable(tName);
    setPage(1);
    try {
      const resSchema = await adminRequest<Schema>(`/admin/db/table/${tName}/schema`);
      setSchema(resSchema);
      fetchTableRecords(tName, 1);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const fetchTableRecords = async (tName: string, activePage: number) => {
    try {
      const resRecords = await adminRequest<{ records: Array<Record<string, unknown>>, total_rows: number }>(`/admin/db/table/${tName}/records?page=${activePage}&limit=15`);
      setRecords(resRecords.records);
      setTotalRows(resRecords.total_rows);
      setPage(activePage);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteRow = async (id: string | number) => {
    const run = async () => {
      try {
        await adminRequest(`/admin/db/table/${selectedTable}/record/${id}`, "DELETE");
        toast.success("Record deleted successfully");
        fetchTableRecords(selectedTable!, page);
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning("Delete this record?", {
      description: "This action cannot be undone.",
      action: { label: "Delete", onClick: run },
      cancel: "Cancel",
    });
  };

  const truncateTable = async () => {
    const run = async () => {
      try {
        await adminRequest(`/admin/db/table/${selectedTable}/empty`, "POST");
        toast.success("Table truncated successfully");
        fetchTableRecords(selectedTable!, 1);
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning(`Truncate "${selectedTable}"?`, {
      description: "This will delete ALL records inside the table. This action is irreversible!",
      action: { label: "Truncate", onClick: run },
      cancel: "Cancel",
    });
  };

  const createBackup = async () => {
    setBackupLoading(true);
    try {
      await adminRequest("/admin/db/backup", "POST");
      toast.success("Database backup file successfully created");
      loadBackups();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBackupLoading(false);
    }
  };

  const restoreBackup = async (filename: string) => {
    const run = async () => {
      try {
        await adminRequest("/admin/db/restore", "POST", { filename });
        toast.success("Database state successfully restored. Please refresh page.");
        loadTables();
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning("Restore database state?", {
      description: `Restore from "${filename}"? All current records will be overwritten!`,
      action: { label: "Restore", onClick: run },
      cancel: "Cancel",
    });
  };

  const deleteBackup = async (filename: string) => {
    const run = async () => {
      try {
        await adminRequest(`/admin/db/backup/${filename}`, "DELETE");
        toast.success("Backup file deleted");
        loadBackups();
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning("Delete backup file?", {
      description: `"${filename}" cannot be restored after deletion.`,
      action: { label: "Delete", onClick: run },
      cancel: "Cancel",
    });
  };

  return (
    <div className="space-y-5 animate-enter">
      <div className="flex justify-between items-center">
        <div>
          <span className="inline-flex items-center gap-[7px] text-[10.5px] font-extrabold tracking-[0.15em] uppercase text-primary border border-primary-border bg-primary-soft rounded-full py-[5px] px-3">Data layer</span>
          <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">Database Introspector</h2>
          <p className="text-xs text-muted-foreground mt-1">Direct read/write access to SQLite workspace tables & backup utilities</p>
        </div>
      </div>

      {/* DB Stats banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-surface border border-border p-4 rounded-[14px] shadow-xs text-xs font-semibold text-muted-foreground">
        <div>
          <span className="text-muted-foreground font-bold block uppercase text-xs mb-1">Database File Size</span>
          <span className="text-foreground text-sm font-bold">{(dbSize / 1024).toFixed(1)} KB</span>
        </div>
        <div>
          <span className="text-muted-foreground font-bold block uppercase text-xs mb-1">Total Tables</span>
          <span className="text-foreground text-sm font-bold">{tables.length}</span>
        </div>
        <div className="sm:col-span-1 min-w-0">
          <span className="text-muted-foreground font-bold block uppercase text-xs mb-1">Disk File Path</span>
          <span className="text-foreground font-bold truncate block" title={dbPath}>{dbPath || "Loading path..."}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        
        {/* Left Side: Tables List & Backups */}
        <div className="space-y-5 xl:col-span-1">
          <Card className="rounded-[14px] border-border shadow-sm p-6 bg-surface space-y-3">
            <div className="flex justify-between items-center px-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Tables</h3>
            </div>
            
            <div className="relative">
              <MagnifyingGlass className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Filter tables..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="pl-8 rounded-[10px] border-border text-xs h-9 bg-surface"
              />
            </div>
            
            <div className="space-y-1 max-h-96 overflow-y-auto pr-1">
              {filteredTablesList.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No matching tables</p>
              ) : (
                filteredTablesList.map(t => (
                  <button
                    key={t.name}
                    onClick={() => selectExplorerTable(t.name)}
                    className={`w-full text-left px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-all cursor-pointer flex justify-between items-center gap-2 ${
                      selectedTable === t.name ? "bg-primary/[0.09] text-primary font-bold" : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="truncate block font-bold">{t.name}</span>
                      <span className="text-xs text-muted-foreground block font-semibold mt-0.5">{t.storage_kb} KB est.</span>
                    </div>
                    <Badge variant="secondary" className="text-xs scale-90 bg-muted font-bold shrink-0">{t.row_count}</Badge>
                  </button>
                ))
              )}
            </div>
          </Card>

          {/* Database Backup Tool */}
          <Card className="rounded-[14px] border-border shadow-sm p-6 bg-surface">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">Backups</h3>
              <Button size="icon" variant="outline" aria-label="Create database backup" className="h-9 w-9 rounded-[10px] cursor-pointer bg-surface" onClick={createBackup} disabled={backupLoading}>
                <Plus className="h-4 w-4 text-primary" />
              </Button>
            </div>
            
            <div className="space-y-2">
              {backups.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No backups archived yet</p>
              ) : (
                backups.map(b => (
                  <div key={b.filename} className="p-2.5 rounded-[14px] border border-border bg-card flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate text-xs" title={b.filename}>{b.filename}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{(b.size_bytes / 1024).toFixed(1)} KB</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-9 w-9 text-primary rounded-[10px] cursor-pointer" aria-label="Restore backup" onClick={() => restoreBackup(b.filename)} title="Restore">
                        <Play className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-9 w-9 text-[hsl(var(--destructive))] rounded-[10px] cursor-pointer" aria-label="Delete backup" onClick={() => deleteBackup(b.filename)} title="Delete">
                        <Trash className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Right Side: Data Browser Grid */}
        <div className="xl:col-span-3">
          {selectedTable ? (
            <Card className="rounded-[14px] border-border shadow-sm p-6 bg-surface space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3 border-b border-border pb-4">
                <div>
                  <h3 className="text-lg font-bold text-foreground leading-none capitalize">{selectedTable} Record Viewer</h3>
                  <p className="text-xs text-muted-foreground mt-1">Total items in table: <span className="font-bold text-muted-foreground">{totalRows}</span></p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="rounded-[10px] bg-surface cursor-pointer" onClick={() => fetchTableRecords(selectedTable, page)}>
                    <ArrowClockwise className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                  <Button variant="destructive" size="sm" className="rounded-[10px] cursor-pointer border-none" onClick={truncateTable}>
                    <Trash className="h-3.5 w-3.5 mr-1" />
                    Truncate Table
                  </Button>
                </div>
              </div>

              {/* Data Table */}
              <div className="overflow-x-auto border border-border rounded-[14px] bg-muted/20">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted border-b border-border text-muted-foreground font-semibold uppercase tracking-wider text-xs">
                    <tr>
                      {schema?.columns.map((c: SchemaColumn) => (
                        <th key={c.name} className="px-4 py-3">{c.name}</th>
                      ))}
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[hsl(var(--border))] text-muted-foreground bg-surface">
                    {records.length === 0 ? (
                      <tr>
                        <td colSpan={(schema?.columns.length || 0) + 1} className="px-4 py-8 text-center text-muted-foreground">
                          Empty database table
                        </td>
                      </tr>
                    ) : (
                      records.map((row, index) => {
                        const rowId = (row.id as string | number) || (row.product_id as string | number) || (row.user_id as string | number) || index;
                        return (
                          <tr key={index} className="hover:bg-muted/50">
                            {schema?.columns.map((c: SchemaColumn) => (
                              <td key={c.name} className="px-4 py-3 max-w-[200px] truncate" title={String(row[c.name] ?? "")}>
                                {String(row[c.name] ?? "")}
                              </td>
                            ))}
                            <td className="px-4 py-3 text-right shrink-0">
                              <Button variant="ghost" size="icon" className="h-9 w-9 text-[hsl(var(--destructive))] rounded-[10px] cursor-pointer" aria-label="Delete row" onClick={() => deleteRow(rowId)}>
                                <Trash className="h-3 w-3" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalRows > 15 && (
                <div className="flex justify-between items-center pt-2">
                  <span className="text-xs text-muted-foreground font-medium">Page {page} of {Math.ceil(totalRows / 15)}</span>
                  <div className="flex gap-1.5">
                    <Button variant="outline" size="sm" className="rounded-[10px] bg-surface cursor-pointer" onClick={() => fetchTableRecords(selectedTable, page - 1)} disabled={page <= 1}>
                      Previous
                    </Button>
                    <Button variant="outline" size="sm" className="rounded-[10px] bg-surface cursor-pointer" onClick={() => fetchTableRecords(selectedTable, page + 1)} disabled={page >= Math.ceil(totalRows / 15)}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ) : (
            <Card className="rounded-[14px] border-border shadow-sm p-8 bg-surface text-center text-muted-foreground py-32">
              <Database className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <h3 className="font-bold text-foreground text-sm">Select a table</h3>
              <p className="text-xs text-muted-foreground mt-1">Pick a database entity to view schema and browse rows</p>
            </Card>
          )}
        </div>

      </div>
    </div>
  );
}
