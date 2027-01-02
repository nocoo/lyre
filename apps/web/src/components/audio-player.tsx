import { Button } from "@nocoo/basalt";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { Slider } from "@nocoo/basalt/components/slider";
import { Pause, Play, SkipBack, SkipForward } from "@nocoo/basalt/icons";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

import { CassettePlayer } from "@/components/cassette-player";
import {
	cyclePlaybackSpeed,
	type PlaybackSpeed,
	progressToTime,
	toAudioPlayerVM,
} from "@/lib/audio-player-vm";

export interface AudioPlayerHandle {
	seekTo: (timeInSeconds: number) => void;
}

interface AudioPlayerProps {
	/** URL of the audio file. When omitted the cassette UI still renders. */
	src?: string;
	/** Title displayed above the player */
	title?: string;
	/** Fallback duration in seconds when the audio file is not loaded */
	durationSeconds?: number;
	/** Called on each time update with current time in seconds */
	onTimeUpdate?: (currentTime: number) => void;
	/** "standalone" wraps in a card; "embedded" renders borderless for nesting */
	variant?: "standalone" | "embedded";
}

export const AudioPlayer = forwardRef<AudioPlayerHandle, AudioPlayerProps>(function AudioPlayer(
	{ src, title, durationSeconds, onTimeUpdate, variant = "standalone" },
	ref,
) {
	const audioRef = useRef<HTMLAudioElement>(null);
	const rafRef = useRef<number | null>(null);

	const [isPlaying, setIsPlaying] = useState(false);
	const [currentTime, setCurrentTime] = useState(0);
	const [duration, setDuration] = useState(durationSeconds ?? 0);
	const [speed, setSpeed] = useState<PlaybackSpeed>(1);
	const [volume, setVolume] = useState(1);
	const [isMuted, setIsMuted] = useState(false);

	const vm = toAudioPlayerVM(currentTime, duration, speed);

	useEffect(() => {
		if (durationSeconds != null && durationSeconds > 0 && !src) {
			setDuration(durationSeconds);
		}
	}, [durationSeconds, src]);

	// Apply queued seek/rate/volume only when the audio element mounts with a src.
	useEffect(() => {
		const audio = audioRef.current;
		if (!src || !audio) return;
		audio.currentTime = currentTime;
		audio.playbackRate = speed;
		audio.volume = volume;
		audio.muted = isMuted;
		// eslint-disable-next-line react-hooks/exhaustive-deps -- src mount is the only intended trigger
	}, [src]);

	// Expose seekTo via ref
	useImperativeHandle(ref, () => ({
		seekTo: (time: number) => {
			if (audioRef.current) {
				audioRef.current.currentTime = time;
			}
			setCurrentTime(time);
			onTimeUpdate?.(time);
		},
	}));

	// Smooth progress animation via requestAnimationFrame
	useEffect(() => {
		if (!isPlaying) {
			if (rafRef.current !== null) {
				cancelAnimationFrame(rafRef.current);
				rafRef.current = null;
			}
			return;
		}

		const tick = () => {
			if (audioRef.current) {
				const time = audioRef.current.currentTime;
				setCurrentTime(time);
				onTimeUpdate?.(time);
			}
			rafRef.current = requestAnimationFrame(tick);
		};

		rafRef.current = requestAnimationFrame(tick);

		return () => {
			if (rafRef.current !== null) {
				cancelAnimationFrame(rafRef.current);
				rafRef.current = null;
			}
		};
	}, [isPlaying, onTimeUpdate]);

	// Audio event handlers
	const handleLoadedMetadata = useCallback(() => {
		if (audioRef.current) {
			setDuration(audioRef.current.duration);
		}
	}, []);

	const handleEnded = useCallback(() => {
		setIsPlaying(false);
		// Final sync to ensure we're at the end
		if (audioRef.current) {
			setCurrentTime(audioRef.current.currentTime);
		}
	}, []);

	// Playback controls
	const togglePlay = useCallback(() => {
		if (!audioRef.current || !src) return;
		if (isPlaying) {
			audioRef.current.pause();
		} else {
			void audioRef.current.play();
		}
		setIsPlaying(!isPlaying);
	}, [isPlaying, src]);

	const skipBack = useCallback(() => {
		if (!src) return;
		const next = Math.max(0, (audioRef.current?.currentTime ?? currentTime) - 10);
		if (audioRef.current) {
			audioRef.current.currentTime = next;
		}
		setCurrentTime(next);
		onTimeUpdate?.(next);
	}, [src, currentTime, onTimeUpdate]);

	const skipForward = useCallback(() => {
		if (!src) return;
		const next = Math.min(duration, (audioRef.current?.currentTime ?? currentTime) + 10);
		if (audioRef.current) {
			audioRef.current.currentTime = next;
		}
		setCurrentTime(next);
		onTimeUpdate?.(next);
	}, [src, currentTime, duration, onTimeUpdate]);

	const handleSpeedCycle = useCallback(() => {
		const nextSpeed = cyclePlaybackSpeed(speed);
		setSpeed(nextSpeed);
		if (audioRef.current) {
			audioRef.current.playbackRate = nextSpeed;
		}
	}, [speed]);

	// Seek via progress slider (0..100 percentage)
	const handleProgressSeek = useCallback(
		(pct: number) => {
			if (!src) return;
			const newTime = progressToTime(pct, duration);
			if (audioRef.current) {
				audioRef.current.currentTime = newTime;
			}
			setCurrentTime(newTime);
			onTimeUpdate?.(newTime);
		},
		[src, duration, onTimeUpdate],
	);

	// Volume controls
	const handleVolumeChange = useCallback((v: number) => {
		setVolume(v);
		setIsMuted(v === 0);
		if (audioRef.current) {
			audioRef.current.volume = v;
			audioRef.current.muted = v === 0;
		}
	}, []);

	const handleToggleMute = useCallback(() => {
		const next = !isMuted;
		setIsMuted(next);
		if (audioRef.current) {
			audioRef.current.muted = next;
		}
	}, [isMuted]);

	// Sync playback rate when speed changes
	useEffect(() => {
		if (audioRef.current) {
			audioRef.current.playbackRate = speed;
		}
	}, [speed]);

	const isEmbedded = variant === "embedded";

	const content = (
		<>
			{src ? (
				/* biome-ignore lint/a11y/useMediaCaption: user-uploaded recordings have no separate caption track; transcripts are rendered via <TranscriptViewer> */
				<audio
					ref={audioRef}
					src={src}
					preload="metadata"
					onLoadedMetadata={handleLoadedMetadata}
					onEnded={handleEnded}
				/>
			) : null}

			{/* ── Embedded: cassette-style player ── */}
			{isEmbedded ? (
				<CassettePlayer
					title={title}
					isPlaying={isPlaying}
					vm={vm}
					volume={volume}
					isMuted={isMuted}
					onTogglePlay={togglePlay}
					onSkipBack={skipBack}
					onSkipForward={skipForward}
					onSpeedCycle={handleSpeedCycle}
					onProgressSeek={handleProgressSeek}
					onVolumeChange={handleVolumeChange}
					onToggleMute={handleToggleMute}
					unavailable={!src}
				/>
			) : (
				/* ── Standalone: original compact layout ── */
				<>
					{title && (
						<p className="mb-3 text-sm font-medium text-basalt-foreground truncate">{title}</p>
					)}
					<div className="mb-3">
						<Slider
							min={0}
							max={100}
							step={0.5}
							value={[vm.progress]}
							disabled={!src}
							onValueChange={([pct]) => {
								if (pct !== undefined) handleProgressSeek(pct);
							}}
							aria-label="Audio progress"
						/>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<span className="min-w-10 text-xs tabular-nums text-basalt-muted-foreground">
							{vm.currentTimeDisplay}
						</span>
						<div className="flex flex-1 items-center justify-center gap-1">
							<Button
								variant="ghost"
								size="icon-sm"
								onClick={skipBack}
								disabled={!src}
								aria-label="Skip back 10 seconds"
							>
								<SkipBack className="h-4 w-4" strokeWidth={1.5} />
							</Button>
							<Button
								variant="ghost"
								size="icon"
								onClick={togglePlay}
								disabled={!src}
								aria-label={!src ? "Audio unavailable" : isPlaying ? "Pause" : "Play"}
							>
								{isPlaying ? (
									<Pause className="h-5 w-5" strokeWidth={1.5} />
								) : (
									<Play className="h-5 w-5" strokeWidth={1.5} />
								)}
							</Button>
							<Button
								variant="ghost"
								size="icon-sm"
								onClick={skipForward}
								disabled={!src}
								aria-label="Skip forward 10 seconds"
							>
								<SkipForward className="h-4 w-4" strokeWidth={1.5} />
							</Button>
						</div>
						<div className="flex items-center gap-2">
							<Button
								variant="secondary"
								size="sm"
								className="min-w-12 tabular-nums"
								onClick={handleSpeedCycle}
								disabled={!src}
								aria-label={`Playback speed ${vm.speedDisplay}`}
							>
								{vm.speedDisplay}
							</Button>
							<span className="min-w-10 text-right text-xs tabular-nums text-basalt-muted-foreground">
								{vm.durationDisplay}
							</span>
						</div>
					</div>
				</>
			)}
		</>
	);

	if (isEmbedded) {
		return <div className="min-h-0 flex-1">{content}</div>;
	}
	return <LayerCard>{content}</LayerCard>;
});
