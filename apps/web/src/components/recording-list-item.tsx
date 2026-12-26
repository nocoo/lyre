import { Badge, Checkbox } from "@nocoo/basalt";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { TagBadge } from "@nocoo/basalt/components/tag-badge";
import {
	AlertCircle,
	Calendar,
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

interface RecordingListItemProps {
	recording: RecordingCardVM;
	selectable?: boolean;
	selected?: boolean;
	onToggleSelect?: (id: string) => void;
}

/** List view row — rich metadata badges, 2-line AI summary, colorful tags */
export function RecordingListItem({
	recording,
	selectable = false,
	selected = false,
	onToggleSelect,
}: RecordingListItemProps) {
	const checkboxId = useId();
	const isFailed = recording.statusRaw === "failed";

	const body = (
		<>
			<div
				className={cn(
					"flex h-10 w-10 shrink-0 items-center justify-center rounded-basalt-md",
					isFailed ? "bg-basalt-danger-tint" : "bg-basalt-secondary",
				)}
			>
				{isFailed ? (
					<AlertCircle className="h-5 w-5 text-basalt-danger" strokeWidth={1.5} />
				) : (
					<Mic className="h-5 w-5 text-basalt-muted-foreground" strokeWidth={1.5} />
				)}
			</div>
			<div className="flex-1 min-w-0">
				<h3 className="text-sm font-medium text-basalt-foreground truncate transition-colors group-hover:text-basalt-link">
					{recording.title}
				</h3>
				<div className="mt-1 flex items-center gap-2">
					<Badge tone={recording.status.tone} className="shrink-0">
						{recording.status.label}
					</Badge>
					{recording.format !== "—" && (
						<Badge variant="outline" className="shrink-0">
							<FileAudio className="h-3 w-3" strokeWidth={1.5} />
							{recording.format}
						</Badge>
					)}
				</div>

				{/* Row 2: folder + metadata badges */}
				<div className="mt-2 flex items-center gap-3 text-xs text-basalt-muted-foreground flex-wrap">
					{recording.folder && (
						<span className="flex items-center gap-1">
							<FolderOpen className="h-3 w-3" strokeWidth={1.5} />
							{recording.folder.name}
						</span>
					)}
					<span className="flex items-center gap-1 tabular-nums">
						<Clock className="h-3 w-3" strokeWidth={1.5} />
						{recording.duration}
					</span>
					<span className="flex items-center gap-1">
						<HardDrive className="h-3 w-3" strokeWidth={1.5} />
						{recording.fileSize}
					</span>
					{recording.recordedAt && (
						<span className="flex items-center gap-1">
							<Calendar className="h-3 w-3" strokeWidth={1.5} />
							{recording.recordedAt}
						</span>
					)}
					<span className="ml-auto shrink-0">{recording.createdAtRelative}</span>
				</div>

				{/* Row 3: AI summary (2 lines max) */}
				{recording.aiSummary && (
					<div className="mt-2 flex items-start gap-2">
						<Sparkles
							className="h-3 w-3 shrink-0 text-basalt-muted-foreground mt-1"
							strokeWidth={1.5}
						/>
						<p className="text-xs text-basalt-muted-foreground line-clamp-2">
							{recording.aiSummary}
						</p>
					</div>
				)}

				{/* Row 4: colorful tags */}
				{recording.colorTags.length > 0 && (
					<div className="mt-2 flex flex-wrap gap-1">
						{recording.colorTags.map((tag) => (
							<TagBadge key={tag.id} name={tag.name} colorKey={tag.name} size="sm" />
						))}
					</div>
				)}
			</div>
		</>
	);

	// In selectable mode the Checkbox is the sole interactive control and a
	// wrapping <label> makes the full row clickable without nesting buttons.
	if (selectable) {
		return (
			<LayerCard outlined={selected || isFailed} className="group flex items-start gap-3">
				<div className="flex items-center pt-3">
					<Checkbox
						id={checkboxId}
						checked={selected}
						onCheckedChange={() => onToggleSelect?.(recording.id)}
						aria-label={`Select ${recording.title}`}
					/>
				</div>
				<label
					htmlFor={checkboxId}
					className="flex flex-1 min-w-0 items-start gap-3 text-left cursor-pointer"
				>
					{body}
				</label>
			</LayerCard>
		);
	}

	return (
		<Link to={`/recordings/${recording.id}`} className="group block">
			<LayerCard outlined={isFailed} className="flex items-start gap-3">
				{body}
			</LayerCard>
		</Link>
	);
}
