/**
 * OSS storage management component.
 *
 * Displays a full audit of OSS objects grouped by user, with orphan detection
 * and batch cleanup capabilities.
 */

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	Badge,
	Button,
	Checkbox,
	toast,
} from "@nocoo/basalt";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@nocoo/basalt/components/collapsible";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import { StatCard } from "@nocoo/basalt/components/stat-card";
import {
	AlertTriangle,
	CheckCircle,
	ChevronDown,
	ChevronRight,
	File,
	FileAudio,
	FileText,
	FolderOpen,
	Loader2,
	RefreshCw,
	Trash2,
	User,
} from "@nocoo/basalt/icons";
import { Fragment, useCallback, useEffect, useState } from "react";

import { StatCardSkeleton } from "@/components/stat-card-skeleton";
import { cn } from "@/lib/utils";

// ── Types (matching API response) ──

interface FileInfo {
	key: string;
	size: number;
	lastModified: string;
	hasDbRecord: boolean;
}

interface TaskFolder {
	id: string;
	files: FileInfo[];
	totalSize: number;
	hasDbRecord: boolean;
}

interface BucketSection {
	folders: TaskFolder[];
	totalSize: number;
	totalFiles: number;
	orphanFolders: number;
	orphanSize: number;
}

interface UserBucket {
	userId: string;
	userName: string | null;
	userEmail: string | null;
	uploads: BucketSection;
	results: BucketSection;
}

interface OssScanResult {
	users: UserBucket[];
	unlinkedResults: TaskFolder[];
	summary: {
		totalSize: number;
		totalFiles: number;
		totalOrphanFiles: number;
		totalOrphanSize: number;
	};
}

// ── Helpers ──

function formatBytes(bytes: number): string {
	if (bytes === 0) return "0 B";
	const k = 1024;
	const sizes = ["B", "KB", "MB", "GB"];
	const i = Math.floor(Math.log(bytes) / Math.log(k));
	return `${(bytes / k ** i).toFixed(i > 0 ? 1 : 0)} ${sizes[i]}`;
}

function getFileIcon(key: string) {
	const ext = key.split(".").pop()?.toLowerCase() ?? "";
	if (["wav", "mp3", "m4a", "ogg", "flac", "aac", "webm"].includes(ext)) {
		return <FileAudio className="h-3.5 w-3.5 text-basalt-info" strokeWidth={1.5} />;
	}
	if (["json", "txt", "md"].includes(ext)) {
		return <FileText className="h-3.5 w-3.5 text-basalt-warning" strokeWidth={1.5} />;
	}
	return <File className="h-3.5 w-3.5 text-basalt-muted-foreground" strokeWidth={1.5} />;
}

function getFileName(key: string): string {
	return key.split("/").pop() ?? key;
}

// ── Folder row (expandable) ──

function FolderRow({
	folder,
	selected,
	onToggleSelect,
}: {
	folder: TaskFolder;
	selected: boolean;
	onToggleSelect: () => void;
}) {
	const [expanded, setExpanded] = useState(false);
	const isOrphan = !folder.hasDbRecord;

	return (
		<div
			className={cn(
				"border-b border-basalt-border last:border-b-0",
				isOrphan && "bg-basalt-warning-tint/40",
			)}
		>
			<div className="flex items-center gap-2 px-3 py-2 hover:bg-basalt-hover transition-colors">
				{isOrphan && (
					<Checkbox
						checked={selected}
						onCheckedChange={onToggleSelect}
						aria-label={`Select orphan folder ${folder.id}`}
					/>
				)}
				{!isOrphan && <span className="w-4" />}

				<Button
					variant="ghost"
					size="icon-sm"
					onClick={() => setExpanded(!expanded)}
					aria-label={expanded ? `Collapse folder ${folder.id}` : `Expand folder ${folder.id}`}
					aria-expanded={expanded}
				>
					{expanded ? (
						<ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
					) : (
						<ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
					)}
				</Button>

				<FolderOpen
					className="h-3.5 w-3.5 text-basalt-muted-foreground shrink-0"
					strokeWidth={1.5}
				/>

				<span className="min-w-0 flex-1 truncate font-mono text-sm text-basalt-foreground">
					{folder.id}
				</span>

				<span className="text-xs text-basalt-muted-foreground shrink-0">
					{folder.files.length} {folder.files.length === 1 ? "file" : "files"}
				</span>

				<span className="text-xs font-mono text-basalt-muted-foreground shrink-0 w-16 text-right">
					{formatBytes(folder.totalSize)}
				</span>

				{isOrphan ? (
					<Badge tone="warning" className="shrink-0">
						orphan
					</Badge>
				) : (
					<Badge tone="success" className="shrink-0">
						linked
					</Badge>
				)}
			</div>

			{expanded && (
				<div className="pl-14 pr-3 pb-2 space-y-1">
					{folder.files.map((file) => (
						<div key={file.key} className="flex items-center gap-2 py-1 text-xs">
							{getFileIcon(file.key)}
							<span className="min-w-0 flex-1 truncate text-basalt-muted-foreground">
								{getFileName(file.key)}
							</span>
							<span className="text-basalt-muted-foreground font-mono shrink-0">
								{formatBytes(file.size)}
							</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

// ── User section ──

function UserSection({
	user,
	selectedKeys,
	onToggleFolder,
}: {
	user: UserBucket;
	selectedKeys: Set<string>;
	onToggleFolder: (folderKeys: string[]) => void;
}) {
	const [expanded, setExpanded] = useState(false);
	const totalSize = user.uploads.totalSize + user.results.totalSize;
	const totalFiles = user.uploads.totalFiles + user.results.totalFiles;
	const totalOrphans = user.uploads.orphanFolders + user.results.orphanFolders;

	return (
		<LayerCard padding="none" outlined>
			<Collapsible open={expanded} onOpenChange={setExpanded}>
				<LayerCard.Header asChild>
					<CollapsibleTrigger className="hover:bg-basalt-hover transition-colors">
						<div className="flex flex-1 min-w-0 flex-wrap items-center gap-3">
							<User className="h-4 w-4 text-basalt-muted-foreground shrink-0" strokeWidth={1.5} />

							<div className="flex-1 text-left min-w-0">
								<span className="text-sm font-medium text-basalt-foreground">
									{user.userName ?? user.userId}
								</span>
								{user.userEmail && (
									<span className="text-xs text-basalt-muted-foreground ml-2 break-all">
										{user.userEmail}
									</span>
								)}
							</div>

							<div className="flex flex-wrap items-center gap-3 shrink-0">
								<span className="text-xs text-basalt-muted-foreground">{totalFiles} files</span>
								<span className="text-sm font-mono font-medium">{formatBytes(totalSize)}</span>
								{totalOrphans > 0 && (
									<Badge tone="warning">
										{totalOrphans} orphan{totalOrphans > 1 ? "s" : ""}
									</Badge>
								)}
							</div>
						</div>
					</CollapsibleTrigger>
				</LayerCard.Header>

				<CollapsibleContent unstyled>
					{/* Uploads section */}
					{user.uploads.folders.length > 0 && (
						<div>
							<div className="px-4 py-2 bg-basalt-secondary/30">
								<div className="flex flex-wrap items-center gap-2">
									<span className="text-xs font-medium text-basalt-muted-foreground uppercase tracking-wider">
										Uploads
									</span>
									<span className="text-xs text-basalt-muted-foreground">
										{user.uploads.totalFiles} files &middot; {formatBytes(user.uploads.totalSize)}
									</span>
									{user.uploads.orphanFolders > 0 && (
										<span className="text-xs text-basalt-warning">
											({user.uploads.orphanFolders} orphan, {formatBytes(user.uploads.orphanSize)})
										</span>
									)}
								</div>
							</div>
							{user.uploads.folders.map((folder) => {
								const folderFileKeys = folder.files.map((f) => f.key);
								const allSelected = folderFileKeys.every((k) => selectedKeys.has(k));
								return (
									<FolderRow
										key={folder.id}
										folder={folder}
										selected={allSelected}
										onToggleSelect={() => onToggleFolder(folderFileKeys)}
									/>
								);
							})}
						</div>
					)}

					{/* Results section */}
					{user.results.folders.length > 0 && (
						<div>
							<div className="px-4 py-2 bg-basalt-secondary/30">
								<div className="flex flex-wrap items-center gap-2">
									<span className="text-xs font-medium text-basalt-muted-foreground uppercase tracking-wider">
										Results
									</span>
									<span className="text-xs text-basalt-muted-foreground">
										{user.results.totalFiles} files &middot; {formatBytes(user.results.totalSize)}
									</span>
									{user.results.orphanFolders > 0 && (
										<span className="text-xs text-basalt-warning">
											({user.results.orphanFolders} orphan, {formatBytes(user.results.orphanSize)})
										</span>
									)}
								</div>
							</div>
							{user.results.folders.map((folder) => {
								const folderFileKeys = folder.files.map((f) => f.key);
								const allSelected = folderFileKeys.every((k) => selectedKeys.has(k));
								return (
									<FolderRow
										key={folder.id}
										folder={folder}
										selected={allSelected}
										onToggleSelect={() => onToggleFolder(folderFileKeys)}
									/>
								);
							})}
						</div>
					)}

					{user.uploads.folders.length === 0 && user.results.folders.length === 0 && (
						<p className="px-4 py-3 text-xs text-basalt-muted-foreground">No files found.</p>
					)}
				</CollapsibleContent>
			</Collapsible>
		</LayerCard>
	);
}

// ── Main component ──

export function OssStorageSection() {
	const [data, setData] = useState<OssScanResult | null>(null);
	const [loading, setLoading] = useState(false);
	const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
	const [cleaning, setCleaning] = useState(false);
	const [showConfirm, setShowConfirm] = useState(false);

	const scan = useCallback(async () => {
		setLoading(true);
		setSelectedKeys(new Set());
		try {
			const res = await fetch("/api/settings/oss/scan", { method: "POST" });
			if (!res.ok) throw new Error("Failed to scan OSS");
			const result = (await res.json()) as OssScanResult;
			setData(result);
		} catch (err) {
			toast.danger("Failed to scan OSS storage");
			console.error(err);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		scan();
	}, [scan]);

	const toggleFolder = useCallback((keys: string[]) => {
		setSelectedKeys((prev) => {
			const next = new Set(prev);
			const allSelected = keys.every((k) => next.has(k));
			if (allSelected) {
				for (const k of keys) next.delete(k);
			} else {
				for (const k of keys) next.add(k);
			}
			return next;
		});
	}, []);

	const selectAllOrphans = useCallback(() => {
		if (!data) return;
		const orphanKeys: string[] = [];
		for (const user of data.users) {
			for (const folder of user.uploads.folders) {
				if (!folder.hasDbRecord) {
					orphanKeys.push(...folder.files.map((f) => f.key));
				}
			}
			for (const folder of user.results.folders) {
				if (!folder.hasDbRecord) {
					orphanKeys.push(...folder.files.map((f) => f.key));
				}
			}
		}
		for (const folder of data.unlinkedResults) {
			orphanKeys.push(...folder.files.map((f) => f.key));
		}
		setSelectedKeys(new Set(orphanKeys));
	}, [data]);

	const clearSelection = useCallback(() => {
		setSelectedKeys(new Set());
	}, []);

	const handleCleanup = async () => {
		setShowConfirm(false);
		setCleaning(true);
		try {
			const keys = Array.from(selectedKeys);
			const res = await fetch("/api/settings/oss/cleanup", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ keys }),
			});
			if (!res.ok) throw new Error("Cleanup failed");
			const result = (await res.json()) as {
				deleted: number;
				requested: number;
				confirmed: number;
				skipped: number;
			};
			toast.success(`Deleted ${result.deleted} files (${result.skipped} skipped as non-orphan)`);
			// Re-scan after cleanup
			await scan();
		} catch (err) {
			toast.danger("Failed to clean up orphan files");
			console.error(err);
		} finally {
			setCleaning(false);
		}
	};

	// Calculate selected size
	const selectedSize = (() => {
		if (!data) return 0;
		let size = 0;
		const allFolders = [
			...data.users.flatMap((u) => [...u.uploads.folders, ...u.results.folders]),
			...data.unlinkedResults,
		];
		for (const folder of allFolders) {
			for (const file of folder.files) {
				if (selectedKeys.has(file.key)) size += file.size;
			}
		}
		return size;
	})();

	if (loading && !data) {
		return (
			<div className="space-y-6">
				{/* Summary cards */}
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
					{Array.from({ length: 4 }, (_, i) => `oss-sum-${i}`).map((key) => (
						<StatCardSkeleton key={key} />
					))}
				</div>
				{/* Action bar */}
				<div className="flex flex-wrap items-center justify-between gap-3">
					<Skeleton variant="block" width={96} height={32} />
					<Skeleton width={160} height={16} className="max-w-full" />
				</div>
				{/* User sections */}
				<div className="space-y-2">
					{Array.from({ length: 3 }, (_, i) => `oss-row-${i}`).map((key) => (
						<LayerCard key={key} padding="sm" outlined className="flex items-center gap-3">
							<Skeleton width={16} height={16} className="shrink-0" />
							<Skeleton width={160} height={16} className="min-w-0 flex-1 max-w-40" />
							<div className="flex-1" />
							<Skeleton width={64} height={16} className="shrink-0" />
							<Skeleton width={80} height={16} className="hidden shrink-0 sm:block" />
						</LayerCard>
					))}
				</div>
			</div>
		);
	}

	if (!data) return null;

	const hasOrphans = data.summary.totalOrphanFiles > 0;

	return (
		<div className="space-y-6">
			{/* Summary cards */}
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
				<StatCard
					label="Total Storage"
					value={formatBytes(data.summary.totalSize)}
					subtitle={`${data.summary.totalFiles} files`}
				/>
				<StatCard
					label="Users"
					value={data.users.length.toString()}
					subtitle="across all buckets"
				/>
				<StatCard
					label="Orphan Files"
					value={data.summary.totalOrphanFiles.toString()}
					subtitle={formatBytes(data.summary.totalOrphanSize)}
					icon={
						hasOrphans ? <AlertTriangle strokeWidth={1.5} /> : <CheckCircle strokeWidth={1.5} />
					}
					iconColor={hasOrphans ? "text-basalt-warning" : "text-basalt-success"}
				/>
				<StatCard
					label="Status"
					value={hasOrphans ? "Orphans found" : "All clean"}
					icon={
						hasOrphans ? <AlertTriangle strokeWidth={1.5} /> : <CheckCircle strokeWidth={1.5} />
					}
					iconColor={hasOrphans ? "text-basalt-warning" : "text-basalt-success"}
				/>
			</div>

			{/* Action bar */}
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-2">
					<Button variant="outline" size="sm" onClick={scan} disabled={loading}>
						<RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} strokeWidth={1.5} />
						Rescan
					</Button>

					{hasOrphans && (
						<Fragment>
							<Button variant="outline" size="sm" onClick={selectAllOrphans}>
								<AlertTriangle className="h-3.5 w-3.5 text-basalt-warning" strokeWidth={1.5} />
								Select all orphans
							</Button>

							{selectedKeys.size > 0 && (
								<Button variant="ghost" size="sm" onClick={clearSelection}>
									Clear selection
								</Button>
							)}
						</Fragment>
					)}
				</div>

				{selectedKeys.size > 0 && (
					<div className="flex flex-wrap items-center gap-3">
						<span className="text-xs text-basalt-muted-foreground">
							{selectedKeys.size} files selected ({formatBytes(selectedSize)})
						</span>
						<Button
							variant="destructive"
							size="sm"
							onClick={() => setShowConfirm(true)}
							disabled={cleaning}
						>
							{cleaning ? (
								<Loader2 className="h-3.5 w-3.5 animate-spin" />
							) : (
								<Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
							)}
							Delete selected
						</Button>
					</div>
				)}
			</div>

			{/* User sections */}
			<div className="space-y-3">
				{data.users.map((user) => (
					<UserSection
						key={user.userId}
						user={user}
						selectedKeys={selectedKeys}
						onToggleFolder={toggleFolder}
					/>
				))}

				{/* Unlinked results */}
				{data.unlinkedResults.length > 0 && (
					<LayerCard padding="none" outlined>
						<LayerCard.Header divided>
							<div className="flex items-center gap-3 min-w-0">
								<AlertTriangle className="h-4 w-4 text-basalt-warning shrink-0" strokeWidth={1.5} />
								<div className="min-w-0">
									<span className="text-sm font-medium text-basalt-foreground">
										Unlinked Results
									</span>
									<span className="text-xs text-basalt-muted-foreground ml-2">
										Cannot be attributed to any user
									</span>
								</div>
							</div>
							<Badge tone="warning" className="shrink-0">
								{data.unlinkedResults.length} orphan{data.unlinkedResults.length > 1 ? "s" : ""}
							</Badge>
						</LayerCard.Header>
						<div>
							{data.unlinkedResults.map((folder) => {
								const folderFileKeys = folder.files.map((f) => f.key);
								const allSelected = folderFileKeys.every((k) => selectedKeys.has(k));
								return (
									<FolderRow
										key={folder.id}
										folder={folder}
										selected={allSelected}
										onToggleSelect={() => toggleFolder(folderFileKeys)}
									/>
								);
							})}
						</div>
					</LayerCard>
				)}

				{data.users.length === 0 && data.unlinkedResults.length === 0 && (
					<LayerCard>
						<LayerCard.Empty
							title="OSS storage is empty."
							icon={<CheckCircle className="h-8 w-8 text-basalt-success" strokeWidth={1.5} />}
						/>
					</LayerCard>
				)}
			</div>

			{/* Confirmation dialog */}
			<AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete orphan files?</AlertDialogTitle>
						<AlertDialogDescription>
							This will permanently delete {selectedKeys.size} files ({formatBytes(selectedSize)})
							from OSS. Only files confirmed as orphans (no matching database record) will be
							deleted. This action cannot be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction onClick={handleCleanup}>
							Delete {selectedKeys.size} files
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
