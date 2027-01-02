import type {
	PaginatedResponse,
	RecordingListItem as RecordingListItemType,
	RecordingStatus,
	Tag,
} from "@lyre/api/contracts/recordings";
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
} from "@nocoo/basalt";
import { Empty } from "@nocoo/basalt/components/empty";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import { SegmentControl } from "@nocoo/basalt/components/segment-control";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import { TagBadge } from "@nocoo/basalt/components/tag-badge";
import { ToggleGroup, ToggleGroupItem } from "@nocoo/basalt/components/toggle-group";
import {
	ArrowUpDown,
	CheckSquare,
	LayoutGrid,
	List,
	Loader2,
	Mic,
	Settings2,
	SlidersHorizontal,
	Square,
	Trash2,
	X,
} from "@nocoo/basalt/icons";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { useSetBreadcrumbs } from "@/components/layout";
import { RecordingListItem } from "@/components/recording-list-item";
import { RecordingTileCard } from "@/components/recording-tile-card";
import { UploadDialog } from "@/components/upload-dialog";
import { useJobEvents } from "@/hooks/use-job-events";
import {
	BULK_FILTER_PRESETS,
	bulkFilterRecordings,
	type SortDirection,
	type SortField,
	toRecordingsListVM,
} from "@/lib/recordings-list-vm";
import { cn } from "@/lib/utils";

// ── Constants ──

type ViewMode = "list" | "tile";

const STATUS_OPTIONS: { value: RecordingStatus | "all"; label: string }[] = [
	{ value: "all", label: "All" },
	{ value: "uploaded", label: "Uploaded" },
	{ value: "transcribing", label: "Transcribing" },
	{ value: "completed", label: "Completed" },
	{ value: "failed", label: "Failed" },
];

const SORT_OPTIONS: { value: SortField; label: string }[] = [
	{ value: "createdAt", label: "Date" },
	{ value: "title", label: "Title" },
	{ value: "duration", label: "Duration" },
	{ value: "fileSize", label: "Size" },
];

const PAGE_SIZE = 20;

export default function RecordingsPage() {
	return (
		<Suspense>
			<RecordingsPageInner />
		</Suspense>
	);
}

function RecordingsPageInner() {
	// ── Breadcrumbs ──
	useSetBreadcrumbs([{ label: "Recordings" }]);

	// ── State ──
	const [searchParams] = useSearchParams();
	const [statusFilter, setStatusFilter] = useState<RecordingStatus | "all">("all");
	const [sortField, setSortField] = useState<SortField>("createdAt");
	const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
	const [page, setPage] = useState(1);
	const [showFilters, setShowFilters] = useState(false);
	const [showUpload, setShowUpload] = useState(false);
	const [viewMode, setViewMode] = useState<ViewMode>("list");

	// Manage mode state
	const [manageMode, setManageMode] = useState(false);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [deleting, setDeleting] = useState(false);

	// Folder filter comes from URL query param (managed by sidebar)
	const folderParam = searchParams.get("folder"); // null = all, "unfiled" = unfiled, string = folder id

	// Data
	const [recordings, setRecordings] = useState<PaginatedResponse<RecordingListItemType>>({
		items: [],
		total: 0,
		page: 1,
		pageSize: PAGE_SIZE,
		totalPages: 0,
	});
	const [tags, setTags] = useState<Tag[]>([]);
	const [loading, setLoading] = useState(true);

	// ── Fetch tags once ──
	useEffect(() => {
		const fetchTags = async () => {
			const res = await fetch("/api/tags");
			if (res.ok) {
				const data = (await res.json()) as { items: Tag[] };
				setTags(data.items);
			}
		};
		void fetchTags();
	}, []);

	// ── Fetch recordings ──
	const fetchRecordings = useCallback(async () => {
		setLoading(true);
		try {
			const params = new URLSearchParams();
			if (statusFilter !== "all") params.set("status", statusFilter);
			if (folderParam !== null) params.set("folderId", folderParam);
			params.set("sortBy", sortField);
			params.set("sortDir", sortDirection);
			params.set("page", page.toString());
			params.set("pageSize", PAGE_SIZE.toString());

			const res = await fetch(`/api/recordings?${params.toString()}`);
			if (res.ok) {
				const data = (await res.json()) as PaginatedResponse<RecordingListItemType>;
				setRecordings(data);
			}
		} finally {
			setLoading(false);
		}
	}, [statusFilter, folderParam, sortField, sortDirection, page]);

	useEffect(() => {
		void fetchRecordings();
	}, [fetchRecordings]);

	// Refresh the list when any job reaches a terminal state via SSE
	useJobEvents({
		onEvent: useCallback(
			(event) => {
				if (event.status === "SUCCEEDED" || event.status === "FAILED") {
					void fetchRecordings();
				}
			},
			[fetchRecordings],
		),
	});

	const listVM = toRecordingsListVM(recordings);

	// ── Manage mode handlers ──
	const enterManageMode = () => {
		setManageMode(true);
		setSelectedIds(new Set());
	};

	const exitManageMode = () => {
		setManageMode(false);
		setSelectedIds(new Set());
	};

	const toggleSelect = useCallback((id: string) => {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}, []);

	const selectAll = () => {
		setSelectedIds(new Set(listVM.cards.map((c) => c.id)));
	};

	const deselectAll = () => {
		setSelectedIds(new Set());
	};

	const applyPresetFilter = (presetId: string) => {
		const preset = BULK_FILTER_PRESETS.find((p) => p.id === presetId);
		if (!preset) return;

		// Build filterable cards from the raw recording data
		const filterableCards = recordings.items.map((item) => ({
			id: item.id,
			createdAtMs: item.createdAt,
			durationRaw: item.duration,
			fileSizeRaw: item.fileSize,
		}));

		const matchedIds = bulkFilterRecordings(filterableCards, preset.criteria);
		setSelectedIds((prev) => {
			const next = new Set(prev);
			for (const id of matchedIds) {
				next.add(id);
			}
			return next;
		});
	};

	const handleBatchDelete = async () => {
		if (selectedIds.size === 0) return;
		setDeleting(true);
		try {
			const res = await fetch("/api/recordings/batch", {
				method: "DELETE",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ ids: Array.from(selectedIds) }),
			});
			if (res.ok) {
				setSelectedIds(new Set());
				setShowDeleteDialog(false);
				void fetchRecordings();
			}
		} finally {
			setDeleting(false);
		}
	};

	// ── Other handlers ──
	const handleSortToggle = (field: SortField) => {
		if (sortField === field) {
			setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
		} else {
			setSortField(field);
			setSortDirection("desc");
		}
		setPage(1);
	};

	const handleUploadComplete = useCallback(() => {
		void fetchRecordings();
	}, [fetchRecordings]);

	// Selected recording titles for confirmation dialog
	const selectedItems = listVM.cards
		.filter((c) => selectedIds.has(c.id))
		.map((c) => ({ id: c.id, title: c.title }));

	return (
		<>
			<div className={cn("space-y-4", listVM.isEmpty && !loading && "flex min-h-full flex-col")}>
				<PageHeader
					title="Recordings"
					actions={
						<>
							<ToggleGroup
								type="single"
								appearance="surface"
								value={viewMode}
								onValueChange={(value) => {
									if (value === "list" || value === "tile") setViewMode(value);
								}}
								aria-label="View mode"
							>
								<ToggleGroupItem value="list" aria-label="List view">
									<List className="h-4 w-4" strokeWidth={1.5} />
								</ToggleGroupItem>
								<ToggleGroupItem value="tile" aria-label="Grid view">
									<LayoutGrid className="h-4 w-4" strokeWidth={1.5} />
								</ToggleGroupItem>
							</ToggleGroup>
							<Button
								variant={showFilters ? "secondary" : "ghost"}
								size="sm"
								aria-pressed={showFilters}
								onClick={() => setShowFilters((v) => !v)}
							>
								<SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
								Filters
								{statusFilter !== "all" && <Badge variant="solid">1</Badge>}
							</Button>
							{manageMode ? (
								<Button variant="secondary" size="sm" onClick={exitManageMode}>
									<X className="h-4 w-4" strokeWidth={1.5} />
									Done
								</Button>
							) : (
								<Button
									variant="ghost"
									size="sm"
									onClick={enterManageMode}
									disabled={listVM.isEmpty}
								>
									<Settings2 className="h-4 w-4" strokeWidth={1.5} />
									Manage
								</Button>
							)}
							{!manageMode && (
								<Button size="sm" onClick={() => setShowUpload(true)}>
									<Mic className="h-4 w-4" strokeWidth={1.5} />
									Upload
								</Button>
							)}
						</>
					}
				/>

				{/* Manage mode toolbar */}
				{manageMode && (
					<LayerCard padding="sm" outlined className="space-y-3">
						{/* Selection controls */}
						<div className="flex items-center gap-2 flex-wrap">
							<Button
								variant="outline"
								size="sm"
								onClick={selectedIds.size === listVM.cards.length ? deselectAll : selectAll}
							>
								{selectedIds.size === listVM.cards.length ? (
									<Square className="h-3.5 w-3.5" strokeWidth={1.5} />
								) : (
									<CheckSquare className="h-3.5 w-3.5" strokeWidth={1.5} />
								)}
								{selectedIds.size === listVM.cards.length ? "Deselect all" : "Select all"}
							</Button>

							<div className="h-4 w-px bg-basalt-border" />

							{/* Preset filters */}
							<span className="text-xs text-basalt-muted-foreground">Quick select:</span>
							{BULK_FILTER_PRESETS.map((preset) => (
								<Button
									key={preset.id}
									variant="outline"
									size="sm"
									title={preset.description}
									onClick={() => applyPresetFilter(preset.id)}
								>
									{preset.label}
								</Button>
							))}
						</div>

						{/* Selection count + delete action */}
						<div className="flex flex-wrap items-center justify-between gap-2">
							<p className="text-xs text-basalt-muted-foreground">
								{selectedIds.size === 0
									? "Click recordings to select them, or use quick-select presets above"
									: `${selectedIds.size} recording${selectedIds.size !== 1 ? "s" : ""} selected`}
							</p>
							<Button
								variant="destructive"
								size="sm"
								disabled={selectedIds.size === 0}
								onClick={() => setShowDeleteDialog(true)}
							>
								<Trash2 className="h-4 w-4" strokeWidth={1.5} />
								Delete selected
							</Button>
						</div>
					</LayerCard>
				)}

				{/* Filters panel */}
				{showFilters && (
					<LayerCard padding="sm" outlined className="space-y-3">
						{/* Status filter */}
						<SegmentControl
							legend="Status"
							value={statusFilter}
							onValueChange={(value) => {
								setStatusFilter(value as RecordingStatus | "all");
								setPage(1);
							}}
							options={STATUS_OPTIONS}
						/>

						{/* Sort */}
						<div>
							<p className="mb-2 text-xs font-medium text-basalt-muted-foreground">Sort by</p>
							{/* biome-ignore lint/a11y/useSemanticElements: fieldset carries default form styles that fight the compact chip layout; role="group" is semantically equivalent */}
							<div className="flex flex-wrap gap-2" role="group" aria-label="Sort options">
								{SORT_OPTIONS.map((opt) => (
									<Button
										key={opt.value}
										variant={sortField === opt.value ? "secondary" : "ghost"}
										size="sm"
										aria-pressed={sortField === opt.value}
										aria-label={
											sortField === opt.value
												? `Sort by ${opt.label}, ${sortDirection === "asc" ? "ascending" : "descending"}`
												: `Sort by ${opt.label}`
										}
										onClick={() => handleSortToggle(opt.value)}
									>
										{opt.label}
										{sortField === opt.value && (
											<ArrowUpDown className="h-3 w-3" strokeWidth={1.5} />
										)}
										{sortField === opt.value && (sortDirection === "asc" ? " ↑" : " ↓")}
									</Button>
								))}
							</div>
						</div>

						{/* Tag filter */}
						{tags.length > 0 && (
							<div>
								<p className="mb-2 text-xs font-medium text-basalt-muted-foreground">Tags</p>
								<div className="flex flex-wrap gap-2">
									{tags.map((tag) => (
										<TagBadge key={tag.id} name={tag.name} colorKey={tag.name} size="sm" />
									))}
								</div>
							</div>
						)}
					</LayerCard>
				)}

				{/* Results summary */}
				<div className="flex items-center justify-between">
					<p className="text-xs text-basalt-muted-foreground">
						{loading
							? "Loading..."
							: `${listVM.total} recording${listVM.total !== 1 ? "s" : ""}${statusFilter !== "all" ? ` · ${statusFilter}` : ""}${folderParam ? ` · ${folderParam === "unfiled" ? "Unfiled" : folderParam}` : ""}`}
					</p>
				</div>

				{/* Recording list/grid */}
				{loading && listVM.isEmpty ? (
					viewMode === "list" ? (
						<div className="space-y-2">
							{Array.from({ length: 5 }, (_, i) => `list-skeleton-${i}`).map((key) => (
								<LayerCard key={key} className="flex items-start gap-3">
									<Skeleton variant="block" width={40} height={40} className="shrink-0" />
									<div className="min-w-0 flex-1 space-y-2">
										<Skeleton width="60%" height={16} />
										<Skeleton width={96} height={12} />
										<div className="flex flex-wrap gap-3">
											<Skeleton width={64} height={12} />
											<Skeleton width={56} height={12} />
											<Skeleton width={80} height={12} />
										</div>
									</div>
								</LayerCard>
							))}
						</div>
					) : (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
							{Array.from({ length: 6 }, (_, i) => `tile-skeleton-${i}`).map((key) => (
								<LayerCard key={key} className="flex h-44 min-w-0 flex-col">
									<div className="flex items-center justify-between mb-3">
										<Skeleton variant="block" width={36} height={36} />
										<Skeleton width={64} height={20} className="rounded-basalt-full" />
									</div>
									<Skeleton width="75%" height={16} className="mb-2" />
									<Skeleton height={12} className="mb-1" />
									<Skeleton width="66%" height={12} />
									<div className="flex-1" />
									<div className="flex gap-3 mt-2">
										<Skeleton width={56} height={12} />
										<Skeleton width={56} height={12} />
									</div>
								</LayerCard>
							))}
						</div>
					)
				) : listVM.isEmpty && !loading ? (
					<Empty
						title="No recordings found"
						description={
							statusFilter !== "all" || folderParam !== null
								? "Try adjusting your filters"
								: "Upload your first recording to get started"
						}
						icon={<Mic className="h-8 w-8" strokeWidth={1.5} />}
						className="flex-1"
					/>
				) : viewMode === "list" ? (
					<div className="space-y-2">
						{listVM.cards.map((card, i) => (
							<div
								key={card.id}
								className="animate-fade-up"
								style={{ animationDelay: `${i * 50}ms` }}
							>
								<RecordingListItem
									recording={card}
									selectable={manageMode}
									selected={selectedIds.has(card.id)}
									onToggleSelect={toggleSelect}
								/>
							</div>
						))}
					</div>
				) : (
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
						{listVM.cards.map((card, i) => (
							<div
								key={card.id}
								className="min-w-0 animate-fade-up"
								style={{ animationDelay: `${i * 50}ms` }}
							>
								<RecordingTileCard
									recording={card}
									selectable={manageMode}
									selected={selectedIds.has(card.id)}
									onToggleSelect={toggleSelect}
								/>
							</div>
						))}
					</div>
				)}

				{/* Pagination */}
				{listVM.totalPages > 1 && (
					<div className="flex flex-wrap items-center justify-center gap-2 pt-2">
						<Button
							variant="outline"
							size="sm"
							disabled={!listVM.hasPreviousPage}
							onClick={() => setPage((p) => p - 1)}
						>
							Previous
						</Button>
						<span className="text-xs text-basalt-muted-foreground">
							Page {listVM.page} of {listVM.totalPages}
						</span>
						<Button
							variant="outline"
							size="sm"
							disabled={!listVM.hasNextPage}
							onClick={() => setPage((p) => p + 1)}
						>
							Next
						</Button>
					</div>
				)}
			</div>

			{/* Upload dialog */}
			<UploadDialog
				open={showUpload}
				onOpenChange={setShowUpload}
				onUploadComplete={handleUploadComplete}
				folderId={folderParam && folderParam !== "unfiled" ? folderParam : null}
			/>

			{/* Delete confirmation dialog */}
			<AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							Delete {selectedIds.size} recording{selectedIds.size !== 1 ? "s" : ""}?
						</AlertDialogTitle>
						<AlertDialogDescription>
							This action cannot be undone. The following recording
							{selectedIds.size !== 1 ? "s" : ""} and all associated transcriptions will be
							permanently deleted:
						</AlertDialogDescription>
					</AlertDialogHeader>
					<LayerCard.Well className="max-h-40 overflow-y-auto">
						<ul className="space-y-1">
							{selectedItems.map((item) => (
								<li key={item.id} className="text-sm text-basalt-foreground truncate">
									{item.title}
								</li>
							))}
						</ul>
					</LayerCard.Well>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
						<AlertDialogAction onClick={handleBatchDelete} disabled={deleting}>
							{deleting ? (
								<>
									<Loader2 className="h-4 w-4 animate-spin" />
									Deleting...
								</>
							) : (
								"Delete"
							)}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
