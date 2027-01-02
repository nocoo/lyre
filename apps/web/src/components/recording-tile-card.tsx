import { Badge, Checkbox } from "@nocoo/basalt";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { TagBadge } from "@nocoo/basalt/components/tag-badge";
import {
	AlertCircle,
	Clock,
	FileAudio,
	FolderOpen,
	HardDrive,
	Mic,
	Sparkles,
} from "@nocoo/basalt/icons";
import { useId } from "react";
import { Link } from "react-router";

import type { RecordingCardVM } from "@/lib/recordings-list-vm";
import { cn } from "@/lib/utils";

interface RecordingTileCardProps {
	recording: RecordingCardVM;
	selectable?: boolean;
	selected?: boolean;
	onToggleSelect?: (id: string) => void;
}

/** Grid/tile view card — compact layout with key info */
export function RecordingTileCard({
	recording,
	selectable = false,
	selected = false,
	onToggleSelect,
}: RecordingTileCardProps) {
	const checkboxId = useId();
	const isFailed = recording.statusRaw === "failed";

	// Body without the checkbox — reused by both selectable and non-selectable modes.
	const body = (
		<>
			{/* Header: icon + status */}
			<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
				<div
					className={cn(
						"flex h-9 w-9 shrink-0 items-center justify-center rounded-basalt-md",
						isFailed ? "bg-basalt-danger-tint" : "bg-basalt-secondary",
					)}
				>
					{isFailed ? (
						<AlertCircle className="h-4 w-4 text-basalt-danger" strokeWidth={1.5} />
					) : (
						<Mic className="h-4 w-4 text-basalt-muted-foreground" strokeWidth={1.5} />
					)}
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Badge tone={recording.status.tone}>{recording.status.label}</Badge>
					{recording.format !== "—" && (
						<Badge variant="outline">
							<FileAudio className="h-3 w-3" strokeWidth={1.5} />
							{recording.format}
						</Badge>
					)}
				</div>
			</div>

			{/* Title */}
			<h3 className="text-sm font-medium text-basalt-foreground truncate mb-1 transition-colors group-hover:text-basalt-link">
				{recording.title}
			</h3>

			{/* Folder */}
			{recording.folder && (
				<span className="flex items-center gap-1 text-xs text-basalt-muted-foreground mb-1">
					<FolderOpen className="h-3 w-3" strokeWidth={1.5} />
					{recording.folder.name}
				</span>
			)}

			{/* AI summary (2 lines) */}
			{recording.aiSummary && (
				<div className="flex items-start gap-2 mb-2">
					<Sparkles
						className="h-3 w-3 shrink-0 text-basalt-muted-foreground mt-1"
						strokeWidth={1.5}
					/>
					<p className="text-xs text-basalt-muted-foreground line-clamp-2">{recording.aiSummary}</p>
				</div>
			)}

			{/* Spacer to push footer to bottom */}
			<div className="flex-1" />

			{/* Metadata badges */}
			<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-basalt-muted-foreground">
				<span className="flex items-center gap-1 tabular-nums">
					<Clock className="h-3 w-3" strokeWidth={1.5} />
					{recording.duration}
				</span>
				<span className="flex items-center gap-1">
					<HardDrive className="h-3 w-3" strokeWidth={1.5} />
					{recording.fileSize}
				</span>
				<span className="ml-auto shrink-0">{recording.createdAtRelative}</span>
			</div>

			{/* Tags */}
			{recording.colorTags.length > 0 && (
				<div className="mt-2 flex flex-wrap gap-1">
					{recording.colorTags.map((tag) => (
						<TagBadge key={tag.id} name={tag.name} colorKey={tag.name} size="sm" />
					))}
				</div>
			)}
		</>
	);

	// Selectable mode keeps Checkbox as the sole interactive control and uses a
	// wrapping <label> so clicking anywhere on the card toggles selection.
	if (selectable) {
		return (
			<LayerCard outlined={selected || isFailed} className="group flex h-full flex-col">
				<div className="flex h-full items-start gap-3">
					<div className="pt-2">
						<Checkbox
							id={checkboxId}
							checked={selected}
							onCheckedChange={() => onToggleSelect?.(recording.id)}
							aria-label={`Select ${recording.title}`}
						/>
					</div>
					<label
						htmlFor={checkboxId}
						className="flex h-full min-w-0 flex-1 cursor-pointer flex-col text-left"
					>
						{body}
					</label>
				</div>
			</LayerCard>
		);
	}

	return (
		<Link to={`/recordings/${recording.id}`} className="group block h-full">
			<LayerCard outlined={isFailed} className="flex h-full flex-col">
				{body}
			</LayerCard>
		</Link>
	);
}
