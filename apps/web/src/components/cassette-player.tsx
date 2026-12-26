import { Button } from "@nocoo/basalt";
import { Slider } from "@nocoo/basalt/components/slider";
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from "@nocoo/basalt/icons";

import type { AudioPlayerVM } from "@/lib/audio-player-vm";

interface CassettePlayerProps {
	title?: string | undefined;
	isPlaying: boolean;
	vm: AudioPlayerVM;
	volume: number;
	isMuted: boolean;
	onTogglePlay: () => void;
	onSkipBack: () => void;
	onSkipForward: () => void;
	onSpeedCycle: () => void;
	onProgressSeek: (pct: number) => void;
	onVolumeChange: (volume: number) => void;
	onToggleMute: () => void;
	unavailable?: boolean;
}

const COVER_URL = "https://s.zhe.to/dcd0e6e42358/20260222/4e6c5790-1868-4224-bacb-3ba795ecd1fb.jpg";

export function CassettePlayer({
	title,
	isPlaying,
	vm,
	volume,
	isMuted,
	onTogglePlay,
	onSkipBack,
	onSkipForward,
	onSpeedCycle,
	onProgressSeek,
	onVolumeChange,
	onToggleMute,
	unavailable = false,
}: CassettePlayerProps) {
	return (
		<div className="flex flex-col gap-3 h-full select-none">
			{/* ── Cover art panel — grows to fill available column height but
           capped at 200px so it aligns with the right-hand card without
           stretching indefinitely on tall recording detail pages.
           Full-width, center-cropped: the image is stretched to fill
           and cropped as needed (never letterboxed). ── */}
			<div className="relative w-full flex-1 min-h-0 max-h-50 rounded-basalt-md overflow-hidden border border-basalt-border">
				{/* Background image */}
				<img
					src={COVER_URL}
					alt=""
					className="w-full h-full object-cover object-center"
					draggable={false}
				/>

				{/* Title overlay — bottom-aligned with ink-bleed gradient backdrop */}
				{title && (
					<div className="absolute inset-x-0 bottom-0 flex items-end">
						{/* Ink-bleed gradient: transparent top → dense black bottom, height follows text */}
						<div className="w-full px-4 pb-3 pt-10 bg-gradient-to-t from-black/80 via-black/50 to-transparent">
							<p className="text-sm font-semibold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)] line-clamp-2 leading-snug">
								{title}
							</p>
						</div>
					</div>
				)}
			</div>

			{/* ── Transport controls ── */}
			<div
				className={`rounded-basalt-md bg-basalt-secondary/80 border border-basalt-border p-3 space-y-3 ${
					unavailable ? "opacity-60" : ""
				}`}
			>
				{/* Progress slider */}
				<Slider
					min={0}
					max={100}
					step={0.5}
					value={[vm.progress]}
					disabled={unavailable}
					onValueChange={([pct]) => {
						if (pct !== undefined) onProgressSeek(pct);
					}}
					aria-label="Audio progress"
				/>

				{/* Controls row */}
				<div className="flex items-center gap-2">
					<span className="min-w-10 text-xs tabular-nums text-basalt-muted-foreground font-mono">
						{vm.currentTimeDisplay}
					</span>

					<div className="flex flex-1 items-center justify-center gap-1">
						<Button
							variant="ghost"
							size="icon-sm"
							onClick={onSkipBack}
							disabled={unavailable}
							aria-label="Skip back 10 seconds"
						>
							<SkipBack className="h-4 w-4" strokeWidth={1.5} />
						</Button>

						<Button
							size="icon"
							disabled={unavailable}
							onClick={onTogglePlay}
							aria-label={unavailable ? "Audio unavailable" : isPlaying ? "Pause" : "Play"}
						>
							{isPlaying ? (
								<Pause className="h-4 w-4" strokeWidth={2} />
							) : (
								<Play className="h-4 w-4" strokeWidth={2} />
							)}
						</Button>

						<Button
							variant="ghost"
							size="icon-sm"
							onClick={onSkipForward}
							disabled={unavailable}
							aria-label="Skip forward 10 seconds"
						>
							<SkipForward className="h-4 w-4" strokeWidth={1.5} />
						</Button>
					</div>

					<div className="flex items-center gap-2">
						<Button
							variant="secondary"
							size="sm"
							className="min-w-12 tabular-nums font-mono"
							onClick={onSpeedCycle}
							disabled={unavailable}
							aria-label={`Playback speed ${vm.speedDisplay}`}
						>
							{vm.speedDisplay}
						</Button>

						<Button
							variant="ghost"
							size="icon-sm"
							disabled={unavailable}
							onClick={onToggleMute}
							aria-label={isMuted ? "Unmute" : "Mute"}
						>
							{isMuted || volume === 0 ? (
								<VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
							) : (
								<Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
							)}
						</Button>

						<Slider
							min={0}
							max={1}
							step={0.05}
							value={[isMuted ? 0 : volume]}
							disabled={unavailable}
							onValueChange={([v]) => {
								if (v !== undefined) onVolumeChange(v);
							}}
							className="w-16"
							aria-label="Volume"
						/>

						<span className="min-w-10 text-right text-xs tabular-nums text-basalt-muted-foreground font-mono">
							{vm.durationDisplay}
						</span>
					</div>
				</div>
			</div>
		</div>
	);
}
